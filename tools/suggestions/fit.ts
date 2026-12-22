/**
 * `npm run suggestions:fit -- <work file> [<work file> ...]`: fits the
 * Suggestions' four knowledge-tracing numbers (TRACING in
 * src/suggestions/rules.ts) to real learners' answers, and says whether the
 * fitted numbers predict better than the app's own.
 *
 * The work files are the ones Settings saves ("Save my work to a file",
 * docs/notes/device-transfer.md). This is the research track in
 * docs/content/PERSONALIZATION_SPEC.md, section 0: run it only on files an
 * organisation has chosen to give, under what it agreed with Thinkerwell.
 * It runs on the computer it's started on, reads the files and prints
 * numbers. It never prints a learner's name, writing or answers, writes no
 * file, and sends nothing anywhere.
 *
 * Below MIN_LEARNERS learners it fits nothing: docs/research/suggestions-evaluation.md,
 * section 3, shows that a fit from a handful of learners predicts worse than
 * the app's starting numbers.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { byTime, type TracingParameters } from '../../src/suggestions/knowledgeTracing.ts';
import { observationsFrom, skillContentFrom, type LessonLike, type QuizLike, type SkillContent } from '../../src/suggestions/observations.ts';
import { TRACING } from '../../src/suggestions/rules.ts';
import type { StartingCheckKeyEntry } from '../../src/suggestions/startingCheckKey.ts';
import type { Learner, LessonProgress, SectionQuizRecord } from '../../src/storage/types.ts';
import { fitTracing, heldOutBrier, heldOutLogLoss, type Sequence } from './model.ts';

/** Fewer learners than this and the fit is refused (see the file comment). */
export const MIN_LEARNERS = 20;

/** The repository: npm scripts run from it. */
const ROOT = process.cwd();
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const jsonFiles = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => `${dir}/${n}`) : []);

/** Every course's check skills, from the English content files, as the app builds them (src/suggestions/allSkills.ts). */
export function skillContentFromFiles(root: string = ROOT): SkillContent {
  const course = (dir: string) => ({
    lessons: jsonFiles(`${dir}/lessons`).map((f) => readJson(f) as LessonLike),
    quizzes: jsonFiles(`${dir}/quizzes`).map((f) => readJson(f) as QuizLike),
  });
  const others = existsSync(`${root}/content/courses`) ? readdirSync(`${root}/content/courses`).sort().map((id) => course(`${root}/content/courses/${id}`)) : [];
  return skillContentFrom([course(`${root}/content`), ...others]);
}

/** The starting check's answer key, from the English file (src/suggestions/startingCheckKey.ts makes the same). */
export function startingCheckKeyFromFiles(root: string = ROOT): StartingCheckKeyEntry[] {
  const path = `${root}/content/start/check.json`;
  if (!existsSync(path)) return [];
  const file = readJson(path) as { questions: Array<{ id: string; skill: StartingCheckKeyEntry['skill']; options: Array<{ correct: boolean }> }> };
  return file.questions.map((q) => ({ id: q.id, skill: q.skill, correctIndex: q.options.findIndex((o) => o.correct) }));
}

interface WorkLearner {
  learner: Learner;
  progress: LessonProgress[];
  quizAttempts: SectionQuizRecord[];
}

/** The learners in a work file (`thinkerwell-work`), looked at only as far as this needs. */
export function learnersIn(text: string): WorkLearner[] {
  const file = JSON.parse(text) as { format?: unknown; learners?: unknown };
  if (file.format !== 'thinkerwell-work' || !Array.isArray(file.learners)) throw new Error('not a Thinkerwell work file');
  return file.learners as WorkLearner[];
}

/**
 * One answer sequence per learner and skill, oldest first: the same answers
 * the app traces (quick checks right the first time, the latest attempt at
 * each section check, the latest starting check). A learner who is in more
 * than one file is counted once, with the files' records joined.
 */
export function sequencesFrom(learners: readonly WorkLearner[], content: SkillContent, key: readonly StartingCheckKeyEntry[]): { byLearner: Map<string, Sequence[]> } {
  const joined = new Map<string, WorkLearner>();
  for (const work of learners) {
    const here = joined.get(work.learner.id);
    if (!here) joined.set(work.learner.id, { learner: work.learner, progress: [...work.progress], quizAttempts: [...work.quizAttempts] });
    else {
      here.progress.push(...work.progress.filter((p) => !here.progress.some((q) => q.lessonId === p.lessonId)));
      here.quizAttempts.push(...work.quizAttempts.filter((p) => !here.quizAttempts.some((q) => q.sectionId === p.sectionId)));
      if (!here.learner.startingCheck && work.learner.startingCheck) here.learner = { ...here.learner, startingCheck: work.learner.startingCheck };
    }
  }
  const byLearner = new Map<string, Sequence[]>();
  for (const [id, work] of joined) {
    const start = work.learner.startingCheck ? { attempt: work.learner.startingCheck.latest, key } : undefined;
    const observations = observationsFrom(work.progress, work.quizAttempts, content, start).sort(byTime);
    const bySkill = new Map<string, boolean[]>();
    for (const o of observations) bySkill.set(o.skill, [...(bySkill.get(o.skill) ?? []), o.correct]);
    const sequences = [...bySkill.values()].filter((s) => s.length > 0);
    if (sequences.length > 0) byLearner.set(id, sequences);
  }
  return { byLearner };
}

export interface FitReport {
  learners: number;
  sequences: number;
  answers: number;
  /** Null when there were too few learners to fit. */
  fitted: TracingParameters | null;
  /** Five-fold cross-validation by learner: held-out log loss and Brier, the app's numbers against the fitted ones. */
  heldOut: { app: { logLoss: number; brier: number }; fitted: { logLoss: number; brier: number } } | null;
}

/** Fits on everyone, and judges the fit by refitting on four fifths of the learners and predicting the other fifth, five times. */
export function fitReport(byLearner: ReadonlyMap<string, Sequence[]>, minLearners = MIN_LEARNERS): FitReport {
  const learners = [...byLearner.keys()].sort();
  const all = learners.flatMap((id) => byLearner.get(id)!);
  const answers = all.reduce((n, s) => n + s.length, 0);
  const base = { learners: learners.length, sequences: all.length, answers };
  if (learners.length < minLearners) return { ...base, fitted: null, heldOut: null };
  const folds = 5;
  const app = { logLoss: 0, brier: 0 };
  const fitted = { logLoss: 0, brier: 0 };
  let tested = 0;
  for (let k = 0; k < folds; k++) {
    const test = learners.filter((_, i) => i % folds === k).flatMap((id) => byLearner.get(id)!);
    const train = learners.filter((_, i) => i % folds !== k).flatMap((id) => byLearner.get(id)!);
    const n = test.reduce((m, s) => m + s.length, 0);
    if (n === 0) continue;
    const f = fitTracing(train, TRACING).parameters;
    app.logLoss += heldOutLogLoss(test, TRACING) * n;
    app.brier += heldOutBrier(test, TRACING) * n;
    fitted.logLoss += heldOutLogLoss(test, f) * n;
    fitted.brier += heldOutBrier(test, f) * n;
    tested += n;
  }
  const mean = (v: { logLoss: number; brier: number }) => ({ logLoss: v.logLoss / tested, brier: v.brier / tested });
  return { ...base, fitted: fitTracing(all, TRACING).parameters, heldOut: { app: mean(app), fitted: mean(fitted) } };
}

function main(paths: string[]): void {
  if (paths.length === 0) {
    console.error('Usage: npm run suggestions:fit -- <work file> [<work file> ...]');
    process.exit(1);
  }
  const learners = paths.flatMap((path) => learnersIn(readFileSync(path, 'utf8')));
  const { byLearner } = sequencesFrom(learners, skillContentFromFiles(), startingCheckKeyFromFiles());
  const report = fitReport(byLearner);
  console.log(`Learners with answers: ${report.learners}. Sequences (learner and skill): ${report.sequences}. Answers: ${report.answers}.`);
  if (!report.fitted || !report.heldOut) {
    console.log(`Too few learners to fit (fewer than ${MIN_LEARNERS}): keep the app's numbers. See docs/research/suggestions-evaluation.md, section 3.`);
    return;
  }
  const f = report.fitted;
  const r = (n: number) => n.toFixed(3);
  console.log(`Fitted: start ${r(f.start)}, learn ${r(f.learn)}, slip ${r(f.slip)}, guess ${r(f.guess)} (the app's: start ${TRACING.start}, learn ${TRACING.learn}, slip ${TRACING.slip}, guess ${r(TRACING.guess)}).`);
  console.log(`Held out (5 folds by learner), lower is better: log loss ${r(report.heldOut.app.logLoss)} with the app's numbers, ${r(report.heldOut.fitted.logLoss)} fitted; Brier ${r(report.heldOut.app.brier)} against ${r(report.heldOut.fitted.brier)}.`);
  console.log(
    report.heldOut.fitted.logLoss < report.heldOut.app.logLoss
      ? 'The fitted numbers predict better. To use them, change TRACING in src/suggestions/rules.ts in a pull request that names this run, then run npm run suggestions:evaluate.'
      : "The fitted numbers don't predict better: keep the app's.",
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main(process.argv.slice(2));
