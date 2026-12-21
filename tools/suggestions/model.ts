/**
 * Research tools for the Suggestions' learner model (src/suggestions/,
 * docs/content/PERSONALIZATION_SPEC.md, section 0, "Research track"): a
 * simulator of learners that follow Bayesian knowledge tracing with known
 * parameters, the expectation–maximisation (Baum–Welch) fit of those
 * parameters from answer sequences, and the measures used to judge a fit.
 *
 * Nothing here runs in the browser or touches the network. The app's own
 * tracing step (src/suggestions/knowledgeTracing.ts) is the one used for
 * predictions, so what is measured is what learners get.
 */
import { traceStep, type TracingParameters } from '../../src/suggestions/knowledgeTracing.ts';

/** One learner's answers on one skill, oldest first (true: right the first time). */
export type Sequence = readonly boolean[];

/** A small, seeded random number generator (mulberry32), so every report can be made again exactly. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A simulated learner's answers and whether they actually had the skill at each answer. */
export interface SimulatedSequence {
  answers: boolean[];
  /** The hidden truth: had the skill when giving answer i. */
  known: boolean[];
}

/**
 * Answers from a learner who follows the knowledge-tracing model exactly:
 * they start knowing the skill with chance `start`, may learn it after each
 * answer with chance `learn`, then answer right with chance 1 − slip if they
 * know it and `guess` if they don't.
 */
export function simulate(p: TracingParameters, length: number, random: () => number): SimulatedSequence {
  const answers: boolean[] = [];
  const known: boolean[] = [];
  let has = random() < p.start;
  for (let i = 0; i < length; i++) {
    known.push(has);
    answers.push(random() < (has ? 1 - p.slip : p.guess));
    if (!has && random() < p.learn) has = true;
  }
  return { answers, known };
}

/** The chance of a right answer at each step, before seeing it: what the model predicts. */
export function predictions(sequence: Sequence, p: TracingParameters): number[] {
  const out: number[] = [];
  let known = p.start;
  for (const correct of sequence) {
    out.push(known * (1 - p.slip) + (1 - known) * p.guess);
    known = traceStep(known, correct, p);
  }
  return out;
}

/** Log-likelihood of the sequences under the parameters (higher is a better fit). */
export function logLikelihood(sequences: readonly Sequence[], p: TracingParameters): number {
  let total = 0;
  for (const sequence of sequences) {
    const predicted = predictions(sequence, p);
    sequence.forEach((correct, i) => {
      const q = Math.min(Math.max(predicted[i]!, 1e-9), 1 - 1e-9);
      total += Math.log(correct ? q : 1 - q);
    });
  }
  return total;
}

/** Area under the ROC curve of predictions against what happened (0.5 is chance, 1 is perfect). */
export function auc(predicted: readonly number[], actual: readonly boolean[]): number {
  const pairs = predicted.map((score, i) => ({ score, actual: actual[i]! })).sort((a, b) => a.score - b.score);
  const positives = pairs.filter((pair) => pair.actual).length;
  const negatives = pairs.length - positives;
  if (positives === 0 || negatives === 0) return Number.NaN;
  // Mann–Whitney: the average rank of the positives, ties sharing their rank.
  let rankSum = 0;
  for (let i = 0; i < pairs.length; ) {
    let j = i;
    while (j < pairs.length && pairs[j]!.score === pairs[i]!.score) j++;
    const rank = (i + 1 + j) / 2;
    for (let k = i; k < j; k++) if (pairs[k]!.actual) rankSum += rank;
    i = j;
  }
  return (rankSum - (positives * (positives + 1)) / 2) / (positives * negatives);
}

/** How far the fit may move each parameter: the usual limits that keep knowledge tracing identifiable. */
export const FIT_LIMITS: Readonly<Record<keyof TracingParameters, readonly [number, number]>> = {
  start: [0.01, 0.99],
  learn: [0.001, 0.5],
  slip: [0.01, 0.3],
  guess: [0.01, 0.5],
};

const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(Math.max(value, low), high);

export interface FitResult {
  parameters: TracingParameters;
  logLikelihood: number;
  iterations: number;
}

/**
 * Fits the four parameters to the sequences by expectation–maximisation
 * (Baum–Welch for the two-state model: hasn't got it, has it; learning goes
 * one way only), from `initial`, until the log-likelihood stops improving.
 * One set of parameters for all the sequences given.
 */
export function fitTracing(sequences: readonly Sequence[], initial: TracingParameters, maxIterations = 200, tolerance = 1e-6): FitResult {
  let p = { ...initial };
  let previous = logLikelihood(sequences, p);
  let iterations = 0;
  for (; iterations < maxIterations; iterations++) {
    let startKnown = 0;
    let learnedFrom = 0;
    let unknownBeforeLast = 0;
    let knownTotal = 0;
    let knownWrong = 0;
    let unknownTotal = 0;
    let unknownRight = 0;
    let counted = 0;
    for (const sequence of sequences) {
      const n = sequence.length;
      if (n === 0) continue;
      counted++;
      const emit = (state: 0 | 1, correct: boolean) => (state === 1 ? (correct ? 1 - p.slip : p.slip) : correct ? p.guess : 1 - p.guess);
      // Scaled forward pass: alpha[t][state].
      const alpha: Array<[number, number]> = [];
      const scale: number[] = [];
      let a0 = (1 - p.start) * emit(0, sequence[0]!);
      let a1 = p.start * emit(1, sequence[0]!);
      let s = a0 + a1;
      alpha.push([a0 / s, a1 / s]);
      scale.push(s);
      for (let t = 1; t < n; t++) {
        const [u, k] = alpha[t - 1]!;
        a0 = u * (1 - p.learn) * emit(0, sequence[t]!);
        a1 = (u * p.learn + k) * emit(1, sequence[t]!);
        s = a0 + a1;
        alpha.push([a0 / s, a1 / s]);
        scale.push(s);
      }
      // Scaled backward pass: beta[t][state].
      const beta: Array<[number, number]> = new Array(n);
      beta[n - 1] = [1, 1];
      for (let t = n - 2; t >= 0; t--) {
        const [b0, b1] = beta[t + 1]!;
        const e0 = emit(0, sequence[t + 1]!);
        const e1 = emit(1, sequence[t + 1]!);
        beta[t] = [((1 - p.learn) * e0 * b0 + p.learn * e1 * b1) / scale[t + 1]!, (e1 * b1) / scale[t + 1]!];
      }
      for (let t = 0; t < n; t++) {
        const g0 = alpha[t]![0] * beta[t]![0];
        const g1 = alpha[t]![1] * beta[t]![1];
        const g = g0 + g1;
        const unknown = g0 / g;
        const known = g1 / g;
        if (t === 0) startKnown += known;
        unknownTotal += unknown;
        knownTotal += known;
        if (sequence[t]) unknownRight += unknown;
        else knownWrong += known;
        if (t < n - 1) {
          // Expected unknown -> known between t and t + 1.
          const xi = (alpha[t]![0] * p.learn * emit(1, sequence[t + 1]!) * beta[t + 1]![1]) / scale[t + 1]!;
          learnedFrom += xi;
          unknownBeforeLast += unknown;
        }
      }
    }
    if (counted === 0) break;
    p = {
      start: clamp(startKnown / counted, FIT_LIMITS.start),
      learn: clamp(unknownBeforeLast > 0 ? learnedFrom / unknownBeforeLast : p.learn, FIT_LIMITS.learn),
      slip: clamp(knownTotal > 0 ? knownWrong / knownTotal : p.slip, FIT_LIMITS.slip),
      guess: clamp(unknownTotal > 0 ? unknownRight / unknownTotal : p.guess, FIT_LIMITS.guess),
    };
    const current = logLikelihood(sequences, p);
    if (Math.abs(current - previous) < tolerance) {
      previous = current;
      iterations++;
      break;
    }
    previous = current;
  }
  return { parameters: p, logLikelihood: previous, iterations };
}

/** Held-out area under the curve: predict every answer of `test` from its own earlier answers. */
export function heldOutAuc(test: readonly Sequence[], p: TracingParameters): number {
  const predicted: number[] = [];
  const actual: boolean[] = [];
  for (const sequence of test) {
    predicted.push(...predictions(sequence, p));
    actual.push(...sequence);
  }
  return auc(predicted, actual);
}

/** Average log loss on held-out answers (lower is better): how well the predicted chances match what happened. */
export function heldOutLogLoss(test: readonly Sequence[], p: TracingParameters): number {
  let answers = 0;
  for (const sequence of test) answers += sequence.length;
  return -logLikelihood(test, p) / Math.max(answers, 1);
}

/** Brier score on held-out answers (lower is better): the mean squared gap between predicted chance and the answer. */
export function heldOutBrier(test: readonly Sequence[], p: TracingParameters): number {
  let total = 0;
  let answers = 0;
  for (const sequence of test) {
    predictions(sequence, p).forEach((q, i) => {
      total += (q - (sequence[i] ? 1 : 0)) ** 2;
      answers++;
    });
  }
  return total / Math.max(answers, 1);
}

