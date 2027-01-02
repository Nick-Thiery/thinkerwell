/**
 * The reading levels: Standard (the default), Simpler, and, where a lesson
 * has one, Advanced (docs/notes/advanced-reading.md). Pure, with no imports,
 * so the app, the server (api/_lib/) and the tools all use the same list.
 *
 * Advanced is optional. A lesson has it, in a language, only when every part
 * of its reading does; until then the learner sees Standard, called
 * Standard, and their choice is kept for the lessons that have it.
 */
export const READING_LEVELS = ['standard', 'simpler', 'advanced'] as const;
export type ReadingLevel = (typeof READING_LEVELS)[number];

export function isReadingLevel(value: unknown): value is ReadingLevel {
  return (READING_LEVELS as readonly unknown[]).includes(value);
}

/** One part of a reading, as far as this file needs it (src/content/schema.ts, ReadSection). */
type Part = { heading: string; advanced?: string | undefined };

/** Whether a reading (a lesson's `read.sections`, in the language on screen) has its Advanced text, in every part. */
export function hasAdvanced(sections: readonly Part[]): boolean {
  return sections.length > 0 && sections.every((section) => !!section.advanced);
}

/** The levels to offer for a reading: Standard and Simpler, and Advanced only where it has one. */
export function levelsOf(sections: readonly Part[]): ReadingLevel[] {
  return READING_LEVELS.filter((level) => level !== 'advanced' || hasAdvanced(sections));
}

/** The level to show for the one that was chosen: the same, or Standard where the reading has no Advanced text. */
export function levelShown(sections: readonly Part[], chosen: ReadingLevel): ReadingLevel {
  return chosen === 'advanced' && !hasAdvanced(sections) ? 'standard' : chosen;
}
