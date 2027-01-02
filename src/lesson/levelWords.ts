import type { ReadingLevel } from '../content/readingLevels';

/** Each reading level's name in en.json, for the choice in Read, Settings and the print view. */
export const LEVEL_WORDS = {
  standard: 'lessonPlayer.read.levelStandard',
  simpler: 'lessonPlayer.read.levelSimpler',
  advanced: 'lessonPlayer.read.levelAdvanced',
} as const satisfies Record<ReadingLevel, string>;

/** The line above a part of the reading, which says which version it is. */
export const PART_WORDS = {
  standard: 'lessonPlayer.read.partLabel',
  simpler: 'lessonPlayer.read.partSimpler',
  advanced: 'lessonPlayer.read.partAdvanced',
} as const satisfies Record<ReadingLevel, string>;
