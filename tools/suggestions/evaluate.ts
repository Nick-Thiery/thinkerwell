/**
 * `npm run suggestions:evaluate`: how well the Suggestions' learner model
 * does its job, measured on simulated learners whose real state is known,
 * and written to docs/research/suggestions-evaluation.md. Seeded, so the
 * numbers come out the same every time. Simulated learners follow the
 * model's own assumptions (or deliberately break them, in the sensitivity
 * study): it shows the model and its thresholds behave as designed, not
 * that it helps real learners, which only a pilot can show.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estimateSkill, type TracingParameters } from '../../src/suggestions/knowledgeTracing.ts';
import {
  GETTING_THERE_BELOW,
  MIN_ANSWERS,
  READING_LESSONS,
  SIMPLER_AT_MOST,
  SIMPLER_AT_MOST_WITH_WORDS,
  STANDARD_AT_LEAST,
  TRACING,
  WINDOW,
} from '../../src/suggestions/rules.ts';
import type { Observation } from '../../src/suggestions/types.ts';
import { fitTracing, heldOutAuc, heldOutBrier, heldOutLogLoss, seededRandom, simulate, type Sequence } from './model.ts';

const LEARNERS = 4000;
const LENGTH = 12;

interface Counts {
  flagged: number;
  flaggedUnknown: number;
  unknown: number;
  known: number;
  flaggedKnown: number;
  /** Learners who never had the skill during the sequence, and how many of them were flagged by their 6th answer. */
  neverLearned: number;
  caughtBySixth: number;
}

type Rule = (answers: readonly boolean[]) => boolean;

/** The app's rule: "getting there" when the traced chance is under GETTING_THERE_BELOW, with at least MIN_ANSWERS answers in the window. */
function modelRule(p: TracingParameters): Rule {
  return (answers) => {
    const observations: Observation[] = answers.map((correct, order) => ({ skill: 'evidence', correct, source: 'quick-check', lessonId: null, at: '2026-12-01T00:00:00.000Z', order }));
    const estimate = estimateSkill('evidence', observations, p);
    return estimate.band === 'getting-there';
  };
}

/** A plain rule a teacher might use: fewer than half right of the last four answers. */
const halfOfLastFour: Rule = (answers) => answers.length >= MIN_ANSWERS && answers.slice(-4).filter(Boolean).length < 2;
/** The simplest rule: the last answer was wrong. */
const lastWrong: Rule = (answers) => answers.length >= MIN_ANSWERS && !answers[answers.length - 1];

function measure(truth: TracingParameters, rule: Rule, seed: number): Counts {
  const random = seededRandom(seed);
  const counts: Counts = { flagged: 0, flaggedUnknown: 0, unknown: 0, known: 0, flaggedKnown: 0, neverLearned: 0, caughtBySixth: 0 };
  for (let i = 0; i < LEARNERS; i++) {
    const s = simulate(truth, LENGTH, random);
    let first: number | null = null;
    for (let t = MIN_ANSWERS - 1; t < LENGTH; t++) {
      const flag = rule(s.answers.slice(0, t + 1));
      const has = s.known[t]!;
      if (has) counts.known++;
      else counts.unknown++;
      if (flag) {
        counts.flagged++;
        if (has) counts.flaggedKnown++;
        else counts.flaggedUnknown++;
        if (first === null) first = t + 1;
      }
    }
    if (!s.known[LENGTH - 1]) {
      counts.neverLearned++;
      if (first !== null && first <= 6) counts.caughtBySixth++;
    }
  }
  return counts;
}

const pct = (n: number) => `${(100 * n).toFixed(0)}%`;
const precision = (c: Counts) => c.flaggedUnknown / Math.max(c.flagged, 1);
const recall = (c: Counts) => c.flaggedUnknown / Math.max(c.unknown, 1);
const falseAlarm = (c: Counts) => c.flaggedKnown / Math.max(c.known, 1);

function binomialAtMost(k: number, n: number, p: number): number {
  let total = 0;
  for (let i = 0; i <= k; i++) {
    let c = 1;
    for (let j = 0; j < i; j++) c = (c * (n - j)) / (j + 1);
    total += c * p ** i * (1 - p) ** (n - i);
  }
  return total;
}

function report(): string {
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);
  push(
    '# Suggestions: how well the learner model works (simulation study)',
    '',
    `Made by \`npm run suggestions:evaluate\` (\`tools/suggestions/evaluate.ts\`) on ${new Date().toISOString().slice(0, 10)}. Seeded, so the numbers come out the same every time. Don't edit by hand.`,
    '',
    "**What this shows and what it doesn't.** The learners here are simulated: they follow Bayesian knowledge tracing, the model the app uses, with a hidden \"has the skill\" state we can check every answer against. That tests whether the app's code and thresholds pick out the right learners, how fast, and how much they get wrong when real learners don't match the model's assumptions. It doesn't show that suggestions help real learners. That takes a pilot, with what the organisation has agreed to.",
    '',
    `Settings tested: the app's own \`TRACING\` (start ${TRACING.start}, learn ${TRACING.learn}, slip ${TRACING.slip}, guess ${TRACING.guess.toFixed(2)}), the last ${WINDOW} answers counted, at least ${MIN_ANSWERS} answers before any estimate, "getting there" under ${GETTING_THERE_BELOW}. ${LEARNERS.toLocaleString('en')} simulated learners per row, ${LENGTH} answers each on one skill.`,
    '',
    '## 1. Does "Worth another look" pick out the learners who haven\'t got the skill yet?',
    '',
    'Each answer from the fourth on is one moment when the app could suggest another look. **Precision**: of the moments it did, how many were from a learner who really hadn\'t got the skill. **Recall**: of the moments a learner hadn\'t got it, how many it caught. **False alarm**: of the moments a learner had it, how often it suggested a look anyway. Two simple rules a teacher might use are shown for comparison.',
    '',
    '| Rule | Precision | Recall | False alarm | Learners who never got it, suggested by their 6th answer |',
    '|---|---|---|---|---|',
  );
  const rules: Array<[string, Rule]> = [
    ['The app (knowledge tracing)', modelRule(TRACING)],
    ['Fewer than half right of the last 4', halfOfLastFour],
    ['Last answer wrong', lastWrong],
  ];
  for (const [name, rule] of rules) {
    const c = measure(TRACING, rule, 42);
    push(`| ${name} | ${pct(precision(c))} | ${pct(recall(c))} | ${pct(falseAlarm(c))} | ${pct(c.caughtBySixth / Math.max(c.neverLearned, 1))} |`);
  }

  push(
    '',
    '## 2. When real learners don\'t match the assumptions',
    '',
    "Real learners won't follow the app's numbers exactly: questions may be easier to guess, careless slips commoner, learning faster or slower, more or fewer learners may know a skill already. Here the simulated learners follow other numbers while the app keeps its own, to see how its suggestions hold up before it is tuned with real data.",
    '',
    '| Simulated learners | Precision | Recall | False alarm |',
    '|---|---|---|---|',
  );
  const variants: Array<[string, Partial<TracingParameters>]> = [
    ['Same as the app assumes', {}],
    ['Guess more (0.45)', { guess: 0.45 }],
    ['Guess less (0.25)', { guess: 0.25 }],
    ['Slip more (0.2)', { slip: 0.2 }],
    ['Slip less (0.05)', { slip: 0.05 }],
    ['Learn faster (0.25 a question)', { learn: 0.25 }],
    ['Learn slower (0.05 a question)', { learn: 0.05 }],
    ['Fewer know it at first (0.15)', { start: 0.15 }],
    ['More know it at first (0.6)', { start: 0.6 }],
    ['All the harder cases at once', { guess: 0.45, slip: 0.2, learn: 0.05 }],
  ];
  const model = modelRule(TRACING);
  variants.forEach(([name, change], i) => {
    const c = measure({ ...TRACING, ...change }, model, 100 + i);
    push(`| ${name} | ${pct(precision(c))} | ${pct(recall(c))} | ${pct(falseAlarm(c))} |`);
  });

  push(
    '',
    '## 3. Tuning it to real learners: how much data it takes',
    '',
    "The research track (`docs/content/PERSONALIZATION_SPEC.md`, section 0) refits the four numbers to a pilot's own answers, with `npm run suggestions:fit`, on work files an organisation chooses to export. Here, learners follow other numbers than the app's (start 0.25, learn 0.08, slip 0.15, guess 0.28); the fit starts from the app's and has to find them. **Error** is the largest gap between a fitted number and the true one. The other columns judge each set of numbers on 2,000 other learners it never saw: **log loss** and **Brier score** measure how close the predicted chance of a right answer is to what happened (lower is better), and **AUC** how well it ranks right answers above wrong ones (0.5 is chance).",
    '',
    '| Learners (4 skills × 12 answers each) | Error after fitting | Log loss: app / fitted | Brier: app / fitted | AUC: app / fitted |',
    '|---|---|---|---|---|',
  );
  const truth: TracingParameters = { start: 0.25, learn: 0.08, slip: 0.15, guess: 0.28 };
  const testRandom = seededRandom(9001);
  const test: Sequence[] = Array.from({ length: 2000 }, () => simulate(truth, LENGTH, testRandom).answers);
  for (const learners of [4, 20, 50, 100, 300, 1000]) {
    const random = seededRandom(500 + learners);
    const train: Sequence[] = Array.from({ length: learners * 4 }, () => simulate(truth, LENGTH, random).answers);
    const fit = fitTracing(train, TRACING);
    const error = Math.max(...(Object.keys(truth) as Array<keyof TracingParameters>).map((k) => Math.abs(fit.parameters[k] - truth[k])));
    const f = fit.parameters;
    push(
      `| ${learners} | ${error.toFixed(2)} | ${heldOutLogLoss(test, TRACING).toFixed(3)} / ${heldOutLogLoss(test, f).toFixed(3)} | ${heldOutBrier(test, TRACING).toFixed(3)} / ${heldOutBrier(test, f).toFixed(3)} | ${heldOutAuc(test, TRACING).toFixed(3)} / ${heldOutAuc(test, f).toFixed(3)} |`,
    );
  }
  push(
    '',
    `With the true numbers themselves: log loss ${heldOutLogLoss(test, truth).toFixed(3)}, Brier ${heldOutBrier(test, truth).toFixed(3)}, AUC ${heldOutAuc(test, truth).toFixed(3)}: the best any set of numbers can do on these learners.`,
  );

  push(
    '',
    '## 4. The reading-level suggestion',
    '',
    `It looks at the last ${READING_LESSONS} finished lessons read at one level: ${READING_LESSONS * 2} quick-check questions, right the first time or not. At Standard it suggests Simpler at ${SIMPLER_AT_MOST} of ${READING_LESSONS * 2} or fewer, or ${SIMPLER_AT_MOST_WITH_WORDS} or fewer when 3 or more of the learner's words came back "Not yet" in My words. At Simpler it offers Standard at ${STANDARD_AT_LEAST} or more. These are exact chances, from the binomial distribution, for a learner who gets each question right with the chance shown.`,
    '',
    '| Chance of each answer being right | Suggest Simpler | Suggest Simpler, with missed words | Offer Standard (if reading Simpler) |',
    '|---|---|---|---|',
  );
  for (const p of [0.33, 0.4, 0.5, 0.6, 0.7, 0.85, 0.95]) {
    const n = READING_LESSONS * 2;
    push(`| ${p === 0.33 ? '0.33 (guessing)' : p} | ${pct(binomialAtMost(SIMPLER_AT_MOST, n, p))} | ${pct(binomialAtMost(SIMPLER_AT_MOST_WITH_WORDS, n, p))} | ${pct(1 - binomialAtMost(STANDARD_AT_LEAST - 1, n, p))} |`);
  }
  push(
    '',
    '## What to take from it',
    '',
    '- Read the numbers above, not a summary of them: they are made again whenever the code or a threshold changes.',
    "- A suggestion is never more than an offer. A wrong one costs a learner a tap on \"No thanks\", and the same one then waits 3 lessons (`HOLD_LESSONS`). That is why the thresholds lean towards fewer, surer suggestions.",
    '- The parameters are a starting point from the knowledge-tracing literature. Section 3 shows how much real data it takes to tune them, which is why the research track waits for a pilot with an organisation that agrees to it.',
    '',
  );
  return lines.join('\n');
}

const out = fileURLToPath(new URL('../../docs/research/suggestions-evaluation.md', import.meta.url));
writeFileSync(out, report());
console.log(`Wrote ${out}`);
