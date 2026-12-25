/**
 * Every language Thinkerwell knows about, and which of them learners can
 * choose. Plain data with no imports, so the build (vite.config.ts, for the
 * offline precache) and the translator tools (tools/i18n/) read it too.
 *
 * English, Indonesian and Malay are offered. The others are listed so the build,
 * the translator kit and the checks know about them, but they are not
 * `ready`: nobody can choose them until a native speaker has translated and
 * checked every interface string (docs/TRANSLATING.md). Their message files
 * (src/i18n/messages/<code>.json) don't exist yet; `npm run i18n:import`
 * makes one.
 *
 * For most languages the lessons stay in English on purpose: the course is
 * also English practice. Only the interface (buttons, instructions) and, if
 * a lesson file has them, short glossary meanings are translated. A language
 * marked `content` (Indonesian, for the Jakarta pilot, and Malay, for a
 * partner in Malaysia) is the exception: its
 * lessons, section checks, course text and lesson pictures are translated
 * too (content/<code>/), and learners who choose it learn in it.
 *
 * To add a language, see docs/notes/languages.md.
 */

export type Direction = 'ltr' | 'rtl';

/**
 * Which fonts a language needs. 'latin' is the site's own fonts (Funnel
 * Display, Atkinson Hyperlegible Next), which cover English and Somali.
 * 'arabic' adds Vazirmatn's Arabic-script letters for Dari/Farsi and
 * Arabic (src/i18n/fonts/arabic.css), loaded only while such a language is
 * in use. 'vietnamese' replaces the Latin letters with Be Vietnam Pro
 * (src/i18n/fonts/vietnamese.css), because the site's two fonts lack most of
 * Vietnamese's letters (ơ, ư and every dotted or hooked vowel). 'thai' adds
 * Sarabun's Thai letters to the site's two families (src/i18n/fonts/thai.css),
 * the way 'arabic' does, and 'khmer' Noto Sans Khmer's (khmer.css).
 */
export type FontKey = 'latin' | 'arabic' | 'vietnamese' | 'thai' | 'khmer';

export interface LocaleDefinition {
  /** BCP 47 tag: <html lang>, the message file's name and the Intl locale. */
  code: string;
  /** The language's name in English, for the team and the translator kit. */
  englishName: string;
  /** The language's name in itself, as learners see it in a language picker (from CLDR). */
  endonym: string;
  dir: Direction;
  font: FontKey;
  /** True once every interface string is translated and checked by a native speaker. Only ready languages are offered. */
  ready: boolean;
  /**
   * The lessons, section checks, course text and lesson pictures are
   * translated too (content/<code>/, docs/notes/languages.md), so a learner
   * in this language learns in it rather than in English. The videos stay
   * in English.
   */
  content?: boolean;
  /**
   * The language tag to ask speech tools for when the lesson is in this
   * language: an on-device voice for Listen, recognition for Say it. Only
   * for a language with `content`; every other language's lessons are
   * English (en-US).
   */
  speechLang?: string;
  /**
   * `false`: no recordings of the lessons are made in this language (yet), so
   * Listen reads with a voice on the device, and the audio checker leaves the
   * language alone until recordings exist (tools/audio/check.ts). Left out
   * for a language that has recordings.
   */
  recordings?: false;
  /** A made-up test language (src/i18n/pseudo.ts): never offered to learners. */
  pseudo?: boolean;
  /** The Intl locale for plurals, numbers and dates, when it differs from `code` (pseudo-languages format like English). */
  formatAs?: string;
}

/** The language every lesson file is written in, and the interface's own. */
export const SOURCE_LOCALE = 'en';

/**
 * Real languages. English first; then the languages the plan names for the
 * first pilot. Their endonyms are CLDR's (checked against Intl.DisplayNames
 * in locales.test.ts), not a translation, except where the name people use
 * differs (Indonesian: "Bahasa Indonesia").
 */
export const LOCALES: readonly LocaleDefinition[] = [
  { code: 'en', englishName: 'English', endonym: 'English', dir: 'ltr', font: 'latin', ready: true },
  // Dari, the Persian of Afghanistan. Iranian Farsi would be 'fa', a locale of its own.
  { code: 'fa-AF', englishName: 'Dari', endonym: 'دری', dir: 'rtl', font: 'arabic', ready: false },
  { code: 'ar', englishName: 'Arabic', endonym: 'العربية', dir: 'rtl', font: 'arabic', ready: false },
  { code: 'so', englishName: 'Somali', endonym: 'Soomaali', dir: 'ltr', font: 'latin', ready: false },
  // Bahasa Indonesia, for the Jakarta pilot: the interface and the lessons.
  // Machine-drafted and cross-checked; it waits for native-speaker review
  // (docs/translation/id/) before it reaches learners.
  // Its own name as Indonesians say it: "Bahasa Indonesia" (CLDR has just "Indonesia").
  { code: 'id', englishName: 'Indonesian', endonym: 'Bahasa Indonesia', dir: 'ltr', font: 'latin', ready: true, content: true, speechLang: 'id-ID' },
  // Bahasa Melayu (Malaysian Malay), for a partner in Malaysia: the interface
  // and the lessons. Drafted by AI and cross-checked by back-translation, and
  // offered to everyone while native speakers review it, as Indonesian is
  // (docs/translation/ms/). Malaysians call it "Bahasa Melayu" (CLDR: "Melayu").
  { code: 'ms', englishName: 'Malay', endonym: 'Bahasa Melayu', dir: 'ltr', font: 'latin', ready: true, content: true, speechLang: 'ms-MY' },
  // Tiếng Việt: the interface, all four courses and their section checks.
  // Drafted by AI and cross-checked by AI, and offered to everyone while a
  // native speaker reviews it, as Indonesian and Malay are (11 November 2026:
  // docs/translation/vi/, docs/notes/vietnamese-preview.md). Listen plays
  // recordings of all four courses (VieNeu-TTS v3 Turbo, 18 November 2026:
  // docs/notes/recorded-audio.md, "Vietnamese").
  { code: 'vi', englishName: 'Vietnamese', endonym: 'Tiếng Việt', dir: 'ltr', font: 'vietnamese', ready: true, content: true, speechLang: 'vi-VN' },
  // Thai: drafted by AI and back-checked by a second AI pass (November 2026,
  // Nick's instruction, docs/translation/th/), offered while native-speaker
  // review is in progress, like Vietnamese.
  { code: 'th', englishName: 'Thai', endonym: 'ไทย', dir: 'ltr', font: 'thai', ready: true, content: true, speechLang: 'th-TH' },
  // Khmer: asked for by a partner in Cambodia (24 December 2026, Justin and
  // Nick; docs/translation/km/). Drafted by AI, and offered while
  // native-speaker review is in progress, like Vietnamese and Thai. Our World
  // is recorded; the other courses wait until a Khmer speaker has approved
  // the voice (docs/notes/recorded-audio.md, "Khmer"), then `recordings`
  // goes and they are recorded.
  { code: 'km', englishName: 'Khmer', endonym: 'ខ្មែរ', dir: 'ltr', font: 'khmer', ready: true, content: true, speechLang: 'km-KH', recordings: false },
];

/**
 * Test languages made from en.json when the site is built or tested
 * (src/i18n/pseudo.ts). Never offered to learners and never precached. They
 * open only with ?locale=en-XA in development, or in automated tests
 * (src/i18n/devLocale.ts).
 *  - en-XA: every letter accented, every word about a third longer, and each
 *    message wrapped in ⟦ ⟧, so English left in the code and text cut off at
 *    the end are easy to see.
 *  - ar-XB: right to left, each word turned round with right-to-left marks.
 */
export const PSEUDO_LOCALES: readonly LocaleDefinition[] = [
  { code: 'en-XA', englishName: 'Pseudo-English (longer)', endonym: 'Pseudo-English', dir: 'ltr', font: 'latin', ready: false, pseudo: true, formatAs: 'en' },
  { code: 'ar-XB', englishName: 'Pseudo right to left', endonym: 'Pseudo right to left', dir: 'rtl', font: 'arabic', ready: false, pseudo: true, formatAs: 'en' },
];

/** The languages learners can choose, English first. */
export function readyLocales(locales: readonly LocaleDefinition[] = LOCALES): LocaleDefinition[] {
  return locales.filter((locale) => locale.ready && !locale.pseudo);
}

/** A known language (real or pseudo) by its code, or undefined. Codes compare case-insensitively. */
export function findLocale(code: string | null | undefined, locales: readonly LocaleDefinition[] = [...LOCALES, ...PSEUDO_LOCALES]): LocaleDefinition | undefined {
  if (!code) return undefined;
  const wanted = code.toLowerCase();
  return locales.find((locale) => locale.code.toLowerCase() === wanted);
}

/**
 * The language the lessons are in for this interface language: its own when
 * it has translated content, otherwise English.
 */
export function contentLocale(locale: LocaleDefinition): LocaleDefinition {
  return locale.content ? locale : (findLocale(SOURCE_LOCALE) ?? LOCALES[0]!);
}

/** The Intl locale for a language's plurals, numbers and dates. */
export function formatLocale(locale: LocaleDefinition): string {
  return locale.formatAs ?? locale.code;
}

/**
 * The language to show: the first of `choices` (the learner's, then the
 * device's) that is offered, or English. A saved choice that isn't offered
 * (a language this version doesn't have ready) is skipped, never an error.
 */
export function resolveLocale(
  choices: ReadonlyArray<string | null | undefined>,
  offered: readonly LocaleDefinition[] = readyLocales(),
): LocaleDefinition {
  for (const choice of choices) {
    const match = findLocale(choice, offered);
    if (match) return match;
  }
  return findLocale(SOURCE_LOCALE, offered) ?? LOCALES[0]!;
}

/** A tag that looks like a BCP 47 language code ("so", "fa-AF", "en-XA"), for checking saved choices. */
export const LOCALE_CODE_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8}){0,3}$/;
