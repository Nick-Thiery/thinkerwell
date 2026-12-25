/**
 * What an online class shares besides progress (docs/notes/online-classes.md,
 * "What a class shares"; December 2026, Nick's brief): scores, answers and
 * writing, each switched on for one class by its teacher or organisation, and
 * each sent only for a learner who said yes to it. Everything is off until
 * then. Recordings are never in this list: they never leave the device.
 *
 * Shared by the app and the server, so both check the same shapes.
 */
export const SHARE_KINDS = ['scores', 'answers', 'writing'] as const;
export type ShareKind = (typeof SHARE_KINDS)[number];

/** The most one text may be, in characters; longer writing is cut on the device. */
export const MAX_SHARED_TEXT = 10_000;
/** The most writing one learner's device sends, in characters: the newest lessons first. */
export const MAX_SHARED_WRITING = 250_000;
export const MAX_SHARED_ITEMS = 900;
const MAX_ENTRIES = 60;

export type SharedData =
  | { kind: 'scores'; scope: 'section'; id: string; data: { latest: number; total: number; best: number; bestTotal: number } }
  | { kind: 'scores'; scope: 'lesson'; id: string; data: { right: number; total: number } }
  /** The option chosen for each question of the latest try, by question id. */
  | { kind: 'answers'; scope: 'section'; id: string; data: { chosen: Record<string, number> } }
  /** The option chosen in each quick-check question, by its place in the lesson. */
  | { kind: 'answers'; scope: 'lesson'; id: string; data: { chosen: Record<string, number> } }
  /** Write, Reflect (by prompt) and any quick-check question answered in words (by its place). */
  | { kind: 'writing'; scope: 'lesson'; id: string; data: { text: string; reflections: Record<string, string>; thoughts: Record<string, string> } };

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const ENTRY = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/** A list of kinds, checked: only known ones, once each, in the usual order. Null if it isn't such a list. */
export function checkShareKinds(value: unknown): ShareKind[] | null {
  if (!Array.isArray(value) || value.length > SHARE_KINDS.length || value.some((kind) => !SHARE_KINDS.includes(kind as ShareKind))) return null;
  return SHARE_KINDS.filter((kind) => value.includes(kind));
}

export function isShareKind(value: unknown): value is ShareKind {
  return SHARE_KINDS.includes(value as ShareKind);
}

const isCount = (value: unknown, max = 1000): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= max;

function hasOnly(value: object, keys: readonly string[]): boolean {
  return Object.keys(value).every((key) => keys.includes(key));
}

function numbers(value: unknown): Record<string, number> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_ENTRIES || entries.some(([key, item]) => !ENTRY.test(key) || !isCount(item, 20))) return null;
  return Object.fromEntries(entries);
}

function texts(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.length > MAX_ENTRIES || entries.some(([key, item]) => !ENTRY.test(key) || typeof item !== 'string' || item.length > MAX_SHARED_TEXT)) return null;
  return Object.fromEntries(entries.map(([key, item]) => [key, storable(item as string)]));
}

/** Postgres can't keep a NUL character in jsonb. */
function storable(text: string): string {
  return text.replaceAll('\u0000', '');
}

/** One shared item as a device sent it, checked field by field; null if anything is wrong. */
export function checkSharedData(value: unknown): SharedData | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (!hasOnly(v, ['kind', 'scope', 'id', 'data']) || typeof v.id !== 'string' || !SLUG.test(v.id) || !v.data || typeof v.data !== 'object') return null;
  const d = v.data as Record<string, unknown>;
  const id = v.id;
  if (v.kind === 'scores' && v.scope === 'section') {
    const { latest, total, best, bestTotal } = d;
    if (!hasOnly(d, ['latest', 'total', 'best', 'bestTotal']) || !isCount(latest) || !isCount(total) || !isCount(best) || !isCount(bestTotal)) return null;
    return { kind: 'scores', scope: 'section', id, data: { latest, total, best, bestTotal } };
  }
  if (v.kind === 'scores' && v.scope === 'lesson') {
    const { right, total } = d;
    return hasOnly(d, ['right', 'total']) && isCount(right) && isCount(total) ? { kind: 'scores', scope: 'lesson', id, data: { right, total } } : null;
  }
  if (v.kind === 'answers' && (v.scope === 'section' || v.scope === 'lesson')) {
    const chosen = numbers(d.chosen);
    return hasOnly(d, ['chosen']) && chosen ? { kind: 'answers', scope: v.scope, id, data: { chosen } } : null;
  }
  if (v.kind === 'writing' && v.scope === 'lesson') {
    const reflections = texts(d.reflections);
    const thoughts = texts(d.thoughts);
    if (!hasOnly(d, ['text', 'reflections', 'thoughts']) || typeof d.text !== 'string' || d.text.length > MAX_SHARED_TEXT || !reflections || !thoughts) return null;
    return { kind: 'writing', scope: 'lesson', id, data: { text: storable(d.text), reflections, thoughts } };
  }
  return null;
}

/** A learner's shared items, checked; null if one is wrong or comes twice. */
export function checkSharedList(value: unknown): SharedData[] | null {
  if (!Array.isArray(value) || value.length > MAX_SHARED_ITEMS) return null;
  const list: SharedData[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    const checked = checkSharedData(item);
    if (!checked) return null;
    const key = `${checked.kind}/${checked.scope}/${checked.id}`;
    if (seen.has(key)) return null;
    seen.add(key);
    list.push(checked);
  }
  return list;
}

/** What a learner's place in a class says about sharing (storage's ClassLink). */
export interface SharingState {
  /** What the class asks for now, as the server last said. */
  shares?: ShareKind[];
  /** What the learner said yes to. */
  agreed?: ShareKind[];
  /** What the learner was asked and said "Not now" to. */
  declined?: ShareKind[];
  ended?: 'removed';
}

/** What is sent now: what the class asks for and the learner said yes to. */
export function sharedNow(link: SharingState | null | undefined): ShareKind[] {
  if (!link || link.ended) return [];
  return SHARE_KINDS.filter((kind) => link.shares?.includes(kind) && link.agreed?.includes(kind));
}

/** What the class asks for that the learner hasn't answered yet. */
export function stillToAsk(link: SharingState | null | undefined): ShareKind[] {
  if (!link || link.ended) return [];
  return SHARE_KINDS.filter((kind) => link.shares?.includes(kind) && !link.agreed?.includes(kind) && !link.declined?.includes(kind));
}
