/**
 * Whether learners are offered the Advanced reading level
 * (docs/notes/advanced-reading.md).
 *
 * While ADVANCED_READING_LIVE is false, the live site (Vercel's production
 * deployment) leaves it out completely: the build drops every `advanced` text
 * from the lessons and Settings has no such choice. Everywhere else (a preview
 * deployment, the dev server, tests) it is on, so people can review it.
 *
 * Set it to true only when the readings have been approved by a person and Nick
 * has run db/classes-advanced-reading.sql on the online classes' database.
 */
export const ADVANCED_READING_LIVE = false;

/** For the build (vite.config.ts): `vercelEnv` is Vercel's VERCEL_ENV, missing anywhere else. */
export function advancedIsOffered(vercelEnv: string | undefined, live: boolean = ADVANCED_READING_LIVE): boolean {
  return live || vercelEnv !== 'production';
}

/** A lesson file (English or a translation) without its Advanced texts. Everything else is untouched. */
export function withoutAdvanced<T>(lesson: T): T {
  const read = (lesson as { read?: { sections?: unknown } } | null)?.read;
  if (!read || !Array.isArray(read.sections)) return lesson;
  const sections = (read.sections as Record<string, unknown>[]).map((section) => Object.fromEntries(Object.entries(section).filter(([key]) => key !== 'advanced')));
  return { ...lesson, read: { ...read, sections } };
}

declare const __ADVANCED_READING__: boolean | undefined;

/** In the app: whether this build offers Advanced. True in tests, which have no build. */
export const ADVANCED_OFFERED: boolean = typeof __ADVANCED_READING__ === 'boolean' ? __ADVANCED_READING__ : true;
