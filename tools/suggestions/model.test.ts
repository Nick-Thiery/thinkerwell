// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TRACING } from '../../src/suggestions/rules';
import { auc, fitTracing, heldOutAuc, logLikelihood, seededRandom, simulate } from './model';

describe('the research tools for the learner model', () => {
  it('simulates learners who follow the model: more right answers once the skill is learned', () => {
    const random = seededRandom(1);
    let knownRight = 0;
    let knownAll = 0;
    let unknownRight = 0;
    let unknownAll = 0;
    for (let i = 0; i < 2000; i++) {
      const s = simulate(TRACING, 10, random);
      s.answers.forEach((right, t) => {
        if (s.known[t]) {
          knownAll++;
          if (right) knownRight++;
        } else {
          unknownAll++;
          if (right) unknownRight++;
        }
      });
    }
    expect(knownRight / knownAll).toBeCloseTo(1 - TRACING.slip, 1);
    expect(unknownRight / unknownAll).toBeCloseTo(TRACING.guess, 1);
  });

  it('works out the area under the curve, ties included', () => {
    expect(auc([0.1, 0.2, 0.8, 0.9], [false, false, true, true])).toBe(1);
    expect(auc([0.5, 0.5, 0.5, 0.5], [false, true, false, true])).toBe(0.5);
    expect(auc([0.9, 0.8, 0.2, 0.1], [false, false, true, true])).toBe(0);
  });

  it('recovers the parameters that made the answers, and fits better than a wrong guess at them', () => {
    const truth = { start: 0.25, learn: 0.1, slip: 0.12, guess: 0.28 };
    const random = seededRandom(7);
    const sequences = Array.from({ length: 1500 }, () => simulate(truth, 12, random).answers);
    const fit = fitTracing(sequences, TRACING);
    expect(fit.parameters.start).toBeCloseTo(truth.start, 1);
    expect(fit.parameters.learn).toBeCloseTo(truth.learn, 1);
    expect(fit.parameters.slip).toBeCloseTo(truth.slip, 1);
    expect(fit.parameters.guess).toBeCloseTo(truth.guess, 1);
    expect(fit.logLikelihood).toBeGreaterThan(logLikelihood(sequences, TRACING));
  });

  it('predicts answers it has not seen better than chance', () => {
    const random = seededRandom(11);
    const test = Array.from({ length: 300 }, () => simulate(TRACING, 10, random).answers);
    expect(heldOutAuc(test, TRACING)).toBeGreaterThan(0.6);
  });
});
