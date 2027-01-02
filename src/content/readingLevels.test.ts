import { describe, expect, it } from 'vitest';
import { visibleSectionText } from '../speech/sentences';
import { READING_LEVELS, hasAdvanced, isReadingLevel, levelShown, levelsOf } from './readingLevels';

/** Three texts that can't be mistaken for each other. */
const full = { heading: 'H', text: 'The standard text.', simpler: 'The simpler text.', advanced: 'The advanced text.' };
const without = { heading: 'H', text: 'The standard text.', simpler: 'The simpler text.' };

describe('reading levels', () => {
  it('offer Advanced only where every part has it', () => {
    expect(levelsOf([full, full])).toEqual(['standard', 'simpler', 'advanced']);
    expect(levelsOf([full, without])).toEqual(['standard', 'simpler']);
    expect(levelsOf([without])).toEqual(['standard', 'simpler']);
  });

  it('are Standard, Simpler and Advanced, and nothing else', () => {
    expect(READING_LEVELS).toEqual(['standard', 'simpler', 'advanced']);
    for (const level of READING_LEVELS) expect(isReadingLevel(level)).toBe(true);
    for (const other of ['Advanced', 'hard', '', null, undefined, 3]) expect(isReadingLevel(other)).toBe(false);
  });

  it('count a lesson as having Advanced only when every part has it', () => {
    expect(hasAdvanced([full, full])).toBe(true);
    expect(hasAdvanced([full, without])).toBe(false);
    expect(hasAdvanced([without, without])).toBe(false);
    expect(hasAdvanced([])).toBe(false);
  });

  it('show the level asked for, or Standard where the lesson has no Advanced', () => {
    for (const level of READING_LEVELS) expect(levelShown([full, full], level)).toBe(level);
    expect(levelShown([without, without], 'advanced')).toBe('standard');
    expect(levelShown([full, without], 'advanced')).toBe('standard');
    expect(levelShown([without, without], 'simpler')).toBe('simpler');
  });
});

describe('visibleSectionText', () => {
  it('gives each level its own text', () => {
    expect(READING_LEVELS.map((level) => visibleSectionText(full, level))).toEqual(['The standard text.', 'The simpler text.', 'The advanced text.']);
  });

  it('never gives the Standard text in place of an Advanced one that is not there', () => {
    expect(() => visibleSectionText(without, 'advanced')).toThrow(/Advanced/);
  });
});
