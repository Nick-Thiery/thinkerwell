import { describe, expect, it } from 'vitest';
import { startingCheckFileSchema, type StartingCheckFile } from '../content/schema';
import { observationsFrom } from './observations';
import { START_SIMPLER_AT_MOST } from './rules';
import { startingCheckIn, startingCheckRight, startingReadingLevel } from './startingCheck';
import { STARTING_CHECK_KEY } from './startingCheckKey';

const files = import.meta.glob<StartingCheckFile>(['../../content/start/check.json', '../../content/*/start/check.json'], { eager: true, import: 'default' });
const english = files['../../content/start/check.json']!;
const translated = Object.entries(files).filter(([path]) => path !== '../../content/start/check.json');

describe('the starting check content', () => {
  it.each(Object.keys(files))('%s fits its schema: 8 questions, 2 per skill, one right option each', (path) => {
    expect(() => startingCheckFileSchema.parse(files[path])).not.toThrow();
  });

  it('is translated into Indonesian, Malay, Vietnamese, Thai and Khmer', () => {
    expect(translated.map(([path]) => path.split('/')[3]).sort()).toEqual(['id', 'km', 'ms', 'th', 'vi']);
  });

  it.each(translated)('%s keeps the English ids, skills, right options and example shapes', (_path, file) => {
    file.questions.forEach((q, i) => {
      const en = english.questions[i]!;
      expect(q.id).toBe(en.id);
      expect(q.skill).toBe(en.skill);
      expect(q.options.map((o) => o.correct)).toEqual(en.options.map((o) => o.correct));
      expect(q.stimulus.type).toBe(en.stimulus.type);
      if (q.stimulus.type === 'items' && en.stimulus.type === 'items') expect(q.stimulus.items).toHaveLength(en.stimulus.items.length);
    });
  });

  it('gives the questions in the language on screen, or English marked as English', () => {
    expect(startingCheckIn('id')).toMatchObject({ english: false });
    expect(startingCheckIn('id').questions[0]!.question).not.toBe(english.questions[0]!.question);
    expect(startingCheckIn('en')).toEqual({ questions: english.questions, english: false });
    expect(startingCheckIn('ar')).toEqual({ questions: english.questions, english: true });
  });

  it('has an answer key that matches the English file', () => {
    expect(STARTING_CHECK_KEY).toEqual(english.questions.map((q) => ({ id: q.id, skill: q.skill, correctIndex: q.options.findIndex((o) => o.correct) })));
  });
});

describe('after a starting check', () => {
  const at = '2026-12-21T03:00:00.000Z';
  const right = Object.fromEntries(STARTING_CHECK_KEY.map((q) => [q.id, q.correctIndex]));
  const wrong = Object.fromEntries(STARTING_CHECK_KEY.map((q) => [q.id, (q.correctIndex + 1) % 3]));

  it(`suggests Simpler reading at ${START_SIMPLER_AT_MOST} of 8 or fewer, and nothing above`, () => {
    expect(startingReadingLevel({ answers: wrong, finishedAt: at })).toBe('simpler');
    const some = { ...wrong, ...Object.fromEntries(Object.entries(right).slice(0, START_SIMPLER_AT_MOST)) };
    expect(startingCheckRight({ answers: some, finishedAt: at })).toBe(START_SIMPLER_AT_MOST);
    expect(startingReadingLevel({ answers: some, finishedAt: at })).toBe('simpler');
    const more = { ...wrong, ...Object.fromEntries(Object.entries(right).slice(0, START_SIMPLER_AT_MOST + 1)) };
    expect(startingReadingLevel({ answers: more, finishedAt: at })).toBeNull();
  });

  it('counts a question left out as not right', () => {
    expect(startingCheckRight({ answers: {}, finishedAt: at })).toBe(0);
  });

  it('feeds its answers to the skills, about no lesson, skipping questions left out', () => {
    const answers = { ...right };
    delete answers['start-08'];
    const observations = observationsFrom([], [], { lessonChecks: new Map(), sectionChecks: new Map() }, { attempt: { answers, finishedAt: at }, key: STARTING_CHECK_KEY });
    expect(observations).toHaveLength(7);
    expect(observations.every((o) => o.source === 'starting-check' && o.correct && o.lessonId === null && o.at === at)).toBe(true);
  });
});
