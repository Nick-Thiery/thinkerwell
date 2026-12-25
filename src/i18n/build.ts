/**
 * Where the build puts each language's files, and which of them the
 * service worker precaches (vite.config.ts). Pure, with no imports but the
 * language list, so it runs in the build and in tests.
 *
 *   assets/locales/<code>/<hash>.js     a language's messages (src/i18n/messages/<code>.json), and for
 *                                       a language with translated content, its content/<code>/ files
 *   assets/locales/<code>/visuals/...   that language's lesson pictures (content/<code>/visuals/)
 *   assets/pseudo/...                   the pseudo-languages for testing
 *   assets/fonts-arabic/...             Vazirmatn's Arabic letters and their stylesheet
 *   assets/fonts-vietnamese/...         Be Vietnam Pro's letters and their stylesheet
 *
 * Precached: a language's messages once it is `ready`, and the Arabic or
 * Vietnamese font once a ready language needs it. Never the pseudo-languages. So today, with
 * only English ready, the precache holds nothing more than before.
 */
import { LOCALES, readyLocales, type LocaleDefinition } from './locales.ts';

/**
 * Matches a language's message file, its translated content (content/<code>/:
 * course, lessons, section checks and pictures' URLs), a pseudo-language,
 * the pseudo-language code and the fonts' stylesheets in the module graph.
 * A language's videos.json (src/content/localVideos.ts) is one: its own small
 * chunk, `locale-<code>-videos`, so the Credits page can list the approved
 * videos of every language without that language's lessons.
 */
export const LANGUAGE_MODULE =
  /(?:[\\/]src[\\/]i18n[\\/](?:messages[\\/][^\\/]+\.json|pseudo\.ts|fonts[\\/](?:arabic|vietnamese|thai|khmer)\.css)|[\\/]content[\\/][a-z]{2,3}(?:-[A-Za-z0-9]+)*[\\/](?:course\.json|videos\.json|(?:lessons|quizzes)[\\/][^\\/]+\.json|visuals[\\/][^\\/]+\.svg\?url)|tw-pseudo-locale:[^\\/]+)$/;

/** A language's translated content file (content/<code>/...), by its code, or null. */
function contentLanguage(id: string): string | null {
  const match = /\/content\/([a-z]{2,3}(?:-[A-Za-z0-9]+)*)\/(?:course\.json|lessons\/|quizzes\/|visuals\/)/.exec(id);
  return match ? match[1]! : null;
}

/**
 * The chunk a language module goes in (a codeSplitting group name), or
 * null for anything else, English included: en.json stays in the app's
 * own chunk.
 */
export function languageChunkName(moduleId: string): string | null {
  const id = moduleId.replace(/\\/g, '/');
  const messages = /\/src\/i18n\/messages\/([^/]+)\.json$/.exec(id);
  if (messages) return messages[1] === 'en' || messages[1] === 'en.notes' ? null : `locale-${messages[1]}`;
  const videos = /\/content\/([a-z]{2,3}(?:-[A-Za-z0-9]+)*)\/videos\.json$/.exec(id);
  if (videos) return `locale-${videos[1]}-videos`;
  const content = contentLanguage(id);
  if (content) return `locale-${content}`;
  const pseudo = /tw-pseudo-locale:([^/]+)$/.exec(id);
  if (pseudo) return `pseudo-${pseudo[1]}`;
  if (/\/src\/i18n\/pseudo\.ts$/.test(id)) return 'pseudo';
  if (/\/src\/i18n\/fonts\/arabic\.css$/.test(id)) return 'font-arabic';
  if (/\/src\/i18n\/fonts\/vietnamese\.css$/.test(id)) return 'font-vietnamese';
  if (/\/src\/i18n\/fonts\/thai\.css$/.test(id)) return 'font-thai';
  if (/\/src\/i18n\/fonts\/khmer\.css$/.test(id)) return 'font-khmer';
  return null;
}

/** The file name pattern for a chunk (output.chunkFileNames), by its name. */
export function languageChunkFileName(chunkName: string): string {
  if (chunkName.startsWith('locale-') && chunkName.endsWith('-videos')) return `assets/locales/${chunkName.slice('locale-'.length, -'-videos'.length)}/videos-[hash].js`;
  if (chunkName.startsWith('locale-')) return `assets/locales/${chunkName.slice('locale-'.length)}/[hash].js`;
  if (chunkName === 'pseudo' || chunkName.startsWith('pseudo-')) return 'assets/pseudo/[name]-[hash].js';
  if (chunkName === 'font-arabic') return 'assets/fonts-arabic/[name]-[hash].js';
  if (chunkName === 'font-vietnamese') return 'assets/fonts-vietnamese/[name]-[hash].js';
  if (chunkName === 'font-thai') return 'assets/fonts-thai/[name]-[hash].js';
  if (chunkName === 'font-khmer') return 'assets/fonts-khmer/[name]-[hash].js';
  return 'assets/[name]-[hash].js';
}

/**
 * The file name pattern for an asset (output.assetFileNames): the Arabic and
 * Vietnamese fonts' files and stylesheets go with them, and a language's lesson pictures
 * with its messages.
 */
export function languageAssetFileName(asset: { names?: readonly string[]; originalFileNames?: readonly string[] }): string {
  const sources = [...(asset.originalFileNames ?? []), ...(asset.names ?? [])].map((name) => name.replace(/\\/g, '/'));
  // A language's lesson pictures go with its messages, so they are precached only once it is ready.
  const picture = sources.map((name) => /(?:^|\/)content\/([a-z]{2,3}(?:-[A-Za-z0-9]+)*)\/visuals\//.exec(name)).find(Boolean);
  if (picture) return `assets/locales/${picture[1]}/visuals/[name]-[hash][extname]`;
  if (sources.some((name) => /@fontsource\/vazirmatn\/|(?:^|\/)vazirmatn-|(?:^|\/)font-arabic\.css$|\/src\/i18n\/fonts\/arabic\.css$/.test(name))) {
    return 'assets/fonts-arabic/[name]-[hash][extname]';
  }
  if (sources.some((name) => /@fontsource\/be-vietnam-pro\/|(?:^|\/)be-vietnam-pro-|(?:^|\/)font-vietnamese\.css$|\/src\/i18n\/fonts\/vietnamese\.css$/.test(name))) {
    return 'assets/fonts-vietnamese/[name]-[hash][extname]';
  }
  if (sources.some((name) => /@fontsource\/sarabun\/|(?:^|\/)sarabun-|(?:^|\/)font-thai\.css$|\/src\/i18n\/fonts\/thai\.css$/.test(name))) {
    return 'assets/fonts-thai/[name]-[hash][extname]';
  }
  if (sources.some((name) => /@fontsource\/noto-sans-khmer\/|(?:^|\/)noto-sans-khmer-|(?:^|\/)font-khmer\.css$|\/src\/i18n\/fonts\/khmer\.css$/.test(name))) {
    return 'assets/fonts-khmer/[name]-[hash][extname]';
  }
  return 'assets/[name]-[hash][extname]';
}

/**
 * What the service worker leaves out (Workbox globIgnores), given the
 * languages and the message files that exist (their codes).
 */
export function languagePrecacheIgnores(
  messageFileCodes: readonly string[],
  locales: readonly LocaleDefinition[] = LOCALES,
): string[] {
  const ready = readyLocales(locales);
  const readyCodes = new Set(ready.map((locale) => locale.code));
  const notReady = new Set([...messageFileCodes, ...locales.map((locale) => locale.code)].filter((code) => !readyCodes.has(code)));
  return [
    'assets/pseudo/**',
    ...[...notReady].sort().map((code) => `assets/locales/${code}/**`),
    ...(ready.some((locale) => locale.font === 'arabic') ? [] : ['assets/fonts-arabic/**']),
    ...(ready.some((locale) => locale.font === 'vietnamese') ? [] : ['assets/fonts-vietnamese/**']),
    ...(ready.some((locale) => locale.font === 'thai') ? [] : ['assets/fonts-thai/**']),
    ...(ready.some((locale) => locale.font === 'khmer') ? [] : ['assets/fonts-khmer/**']),
  ];
}
