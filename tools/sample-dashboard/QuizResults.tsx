/** SAMPLE ONLY: quiz answers and scores for an organisation that turns them on. Made-up answers to real questions. */
import type { ClassDetail, ViewLearner } from '../../classes/protocol';
import { Icon } from '../../components/ds/Icon';
import data from './quizSample.json';

interface Option {
  text: string;
  correct: boolean;
}
interface Question {
  id: string;
  question: string;
  options: Option[];
}
const SECTION = data.section as { id: string; title: string; questions: Question[] };
const LESSONS = data.lessons as { id: string; number: number; title: string; questions: Question[] }[];
const HARD: Record<string, number> = { 'history-02': 0.42, 'history-03': 0.4, 'history-05': 0.3, 'history-09': 0.22 };

function rand(seed: string): number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const right = (q: Question) => q.options.findIndex((o) => o.correct);
function choose(learner: ViewLearner, q: Question, attempt: number): number {
  const p = 0.93 - (HARD[q.id] ?? 0.08) - (learner.number % 3) * 0.05 + (attempt - 1) * 0.16;
  if (rand(`${learner.id}|${q.id}`) < p) return right(q);
  const others = q.options.map((_, i) => i).filter((i) => !q.options[i]!.correct);
  return others[Math.floor(rand(`${q.id}|${learner.id}|${attempt}`) * others.length)] ?? 0;
}
interface Result {
  q: Question;
  chose: number;
  ok: boolean;
}
export function sectionTries(learner: ViewLearner): Result[][] {
  const tries = learner.checks.find((c) => c.sectionId === SECTION.id)?.attempts ?? 0;
  return Array.from({ length: tries }, (_, i) =>
    SECTION.questions.map((q) => {
      const chose = choose(learner, q, i + 1);
      return { q, chose, ok: q.options[chose]!.correct };
    }),
  );
}
const score = (r: Result[]) => r.filter((x) => x.ok).length;

/** The switch. Off to start with, on the organisation's page and on each class. */
export function QuizSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <section className={`tw-cv-section tw-cv-quiz-switch${on ? ' is-on' : ''}`} aria-labelledby="tw-cv-quiz-title">
      <div className="tw-cv-quiz-head">
        <h2 id="tw-cv-quiz-title" className="h2">
          Quiz answers and scores
        </h2>
        <span className="tw-cv-quiz-tag">Preview: not on the live site yet</span>
      </div>
      <p>You choose. Turn this on to see how each learner answered the quizzes, so teachers know what to go over again. Turn it off at any time.</p>
      <label className="tw-cv-quiz-toggle">
        <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.currentTarget.checked)} />
        <span className="tw-cv-quiz-track" aria-hidden="true" />
        <span>Show quiz answers and scores</span>
        <strong aria-hidden="true">{on ? 'On' : 'Off'}</strong>
      </label>
      <p className="small" role="status">
        {on
          ? 'On: open a class to see its answers and scores. Learners are told that their teachers can see them. Writing and recordings are never shown.'
          : 'Off: you see which lessons and steps each learner finished, and nothing about their answers.'}
      </p>
    </section>
  );
}

/** The questions most of the class missed: what to go over again. */
export function QuizClassSummary({ detail }: { detail: ClassDetail }) {
  const taken = detail.learners.map((l) => sectionTries(l).at(-1)).filter((r): r is Result[] => Boolean(r));
  if (taken.length === 0) return <p className="tw-cv-empty">No one in this class has tried a section check yet. Their quick checks are under each learner&apos;s name.</p>;
  const rows = SECTION.questions
    .map((q, i) => ({ q, ok: taken.filter((r) => r[i]!.ok).length }))
    .sort((a, b) => a.ok - b.ok)
    .slice(0, 3)
    .filter((r) => r.ok < taken.length);
  return (
    <section className="tw-cv-section" aria-labelledby="tw-cv-again">
      <h2 id="tw-cv-again" className="h2">
        What to go over again
      </h2>
      <p>
        {SECTION.title}: {taken.length} learners have tried it. These questions were the hardest, by each learner&apos;s latest try.
      </p>
      <ul className="tw-cv-quiz-hard" role="list">
        {rows.map(({ q, ok }) => (
          <li key={q.id}>
            <span>{q.question}</span>
            <strong>
              {ok} of {taken.length} right
            </strong>
            <span className="tw-cv-bar" aria-hidden="true">
              <span style={{ inlineSize: `${(ok / taken.length) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function List({ results }: { results: Result[] }) {
  return (
    <ul className="tw-cv-quiz-answers" role="list">
      {results.map(({ q, chose, ok }) => (
        <li key={q.id} className={ok ? 'is-right' : 'is-wrong'}>
          <span className="tw-cv-quiz-mark">
            <Icon name={ok ? 'Check' : 'RotateCcw'} size={18} />
            {ok ? 'Right' : 'Not quite'}
          </span>
          <span className="tw-cv-quiz-q">{q.question}</span>
          <span>Answered: {q.options[chose]!.text}</span>
          {ok ? null : <span>Right answer: {q.options[right(q)]!.text}</span>}
        </li>
      ))}
    </ul>
  );
}
/** What to go over again first; the right answers folded away. */
function Answers({ results }: { results: Result[] }) {
  const again = results.filter((r) => !r.ok);
  const fine = results.filter((r) => r.ok);
  return (
    <>
      {again.length > 0 ? <List results={again} /> : null}
      {fine.length > 0 ? (
        <details className="tw-cv-details">
          <summary>
            <span>{fine.length === 1 ? '1 right answer' : `${fine.length} right answers`}</span>
          </summary>
          <List results={fine} />
        </details>
      ) : null}
    </>
  );
}

/** One learner's scores, with every answer folded away underneath. */
export function LearnerQuiz({ learner }: { learner: ViewLearner }) {
  const tries = sectionTries(learner);
  const latest = tries.at(-1);
  const done = new Set(learner.progress.filter((p) => p.completedAt).map((p) => p.lessonId));
  const lessons = LESSONS.filter((l) => done.has(l.id)).map((l) => ({
    ...l,
    results: l.questions.map((q) => {
      const chose = choose(learner, q, 1);
      return { q, chose, ok: q.options[chose]!.correct };
    }),
  }));
  const total = lessons.reduce((n, l) => n + l.results.length, 0);
  const ok = lessons.reduce((n, l) => n + score(l.results), 0);
  return (
    <div className="tw-cv-quiz">
      <ul className="tw-cv-quiz-scores" role="list">
        <li>
          <span>Quick checks, first try</span>
          <strong>
            {ok} of {total}
          </strong>
        </li>
        <li>
          <span>Section check</span>
          <strong>{latest ? tries.map((r) => `${score(r)} of ${r.length}`).join(', then ') : 'Not tried yet'}</strong>
        </li>
      </ul>
      <details className="tw-cv-details">
        <summary>
          <span>
            <span translate="no">{learner.name}</span>&apos;s quiz answers
          </span>
        </summary>
        {latest ? (
          <div>
            <p className="tw-cv-course-title">
              {SECTION.title}
              {tries.length > 1 ? ' (latest try)' : ''}
            </p>
            <Answers results={latest} />
          </div>
        ) : null}
        {lessons.map((l) => (
          <div key={l.id}>
            <p className="tw-cv-course-title">
              Lesson {l.number}: {l.title}
            </p>
            <Answers results={l.results} />
          </div>
        ))}
      </details>
    </div>
  );
}
