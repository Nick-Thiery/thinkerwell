import { brotliCompressSync, constants } from 'node:zlib';
import { expect, test, type APIRequestContext } from '@playwright/test';

// Tagged @own-size: sizes don't depend on the window, so these run once, in
// the laptop project.
//
// What the production build makes every device download
// (docs/notes/slow-internet.md). The budgets sit a little above the sizes
// measured when they were set, so a change that adds a lot fails here and
// has to say why (and raise the budget) rather than slip in. Sizes are
// Brotli, as Vercel sends text files; fonts and images count as they are.

/**
 * The whole course, downloaded once by the service worker: 469.1 kB when set
 * at 480 kB (514.0 kB before). Raised to 490 kB when the language groundwork
 * and the pilot-day tools were merged in: 480.5 kB with them, 11.4 kB more
 * for the language code, three new Educators pages and their words, and the
 * "hasn't downloaded yet" page (docs/notes/slow-internet.md, "Merged").
 * Raised to 620 kB when Bahasa Indonesia became ready: 609.2 kB with it. A
 * ready language is in every device's offline copy, and Indonesian brings
 * its lessons, section checks and pictures as well as its messages (about
 * 124 kB), so the Jakarta pilot's learners have the whole course in
 * Indonesian offline. English first visits don't change
 * (docs/notes/languages.md, "Bahasa Indonesia").
 * Raised to 630 kB with the sources check and the partner kit: 624.8 kB with
 * them, for each lesson's Sources, the About credits, three new pages (For
 * organisations, the consent form, code cards) and their words in both
 * languages (docs/notes/partner-kit.md).
 * Raised to 635 kB with the consent form's study parts and the information
 * sheet: 630.4 kB with them (626.2 kB before), all of it their words and
 * code: the English messages 1.3 kB, the Indonesian 1.2 kB, the pages' code
 * 1.1 kB and their styles 0.5 kB (docs/notes/slow-internet.md, "Later budget changes").
 * Raised to 645 kB with the Listen voice choice and the About page's mission
 * card: 635.4 kB with both (630.4 kB before), for the voice ranking, the
 * "Listen voice" part of Settings, the setup checklist's voice step and their
 * words in both languages (docs/notes/listen-voices.md), and the About
 * changes merged alongside. It leaves room for one more small feature.
 * It was 636.1 kB with search engines and LinkedIn. Listen's recordings
 * took 6.4 kB more (642.5 kB): the player and
 * the download manager (a chunk of their own, 2.8 kB, and Settings' and the
 * Read stage's parts) and their words in both languages. The recordings
 * themselves (about 45 MB) are never precached: each is kept once it has
 * played, or when a teacher downloads them (docs/notes/recorded-audio.md).
 * The course model and Digital World's hidden preview took 1.4 kB more
 * (643.8 kB, within the budget): the shared lesson pages' course plumbing,
 * the routes and the small list of courses. Digital World itself (its lessons, activities,
 * words and styles, 56.5 kB) is in assets/preview/, never precached
 * (the test below; docs/notes/digital-world-preview.md).
 * Raised to 655 kB with Thinkerwell's own videos on About, For educators,
 * For organisations and the setup checklist: 649.4 kB with them (643.8 kB
 * before), all of it the player and the three videos' words in both
 * languages, in the chunk those pages share, so "Read instead" works
 * offline. The video files themselves (17 MB) are never precached and
 * download only on a tap (docs/notes/site-videos.md). It leaves room for
 * one more small feature.
 * Raised to 795 kB for Bahasa Melayu, a third language translated in full: 790.5 kB with it (649.8 kB before). Every ready
 * language is in every device's offline copy, as Indonesian is: its messages, 24 lessons, 4 checks and course text in
 * one chunk (`assets/locales/ms/`, 428 kB, about 85 kB Brotli) and its 24 pictures (about 46 kB). See docs/notes/slow-internet.md.
 * Raised to 800 kB for the pilot day guide for staff: 795.5 kB with it (791.3 kB before), all of it the page's code and its
 * 38 messages in three languages (English, Indonesian, Malay), in the Educators pages' chunk, plus an Educators page row.
 * See docs/notes/slow-internet.md.
 * Raised to 806 kB with pilot measurement (off by default) on top of the guide: about 800 kB with both. The collector (a chunk
 * of its own, 4.2 kB Brotli, loaded only once a device is set to share results), the Settings card, the small tracking
 * calls in the lesson pages and the card's words in all three ready languages, which must be in the offline copy so an
 * educator can switch it on offline. Nothing of it reaches a first visit but a 1 kB stub (docs/notes/pilot-measurement.md,
 * docs/notes/slow-internet.md "Later budget changes").
 * Raised to 808 kB for local-language Watch videos: 807.0 kB with them. The two languages' videos chunks and their loader,
 * the Credits list, the part of a longer video and its publisher's link in the Watch step, teacher guide and print view,
 * and three messages in four languages (docs/notes/local-language-videos.md). Approving videos will grow it again.
 * Raised to 812 kB for About's "How our lessons work": 810.3 kB with it (+3.3 kB: the card, its research list and
 * its words in English, Indonesian and Malay, which the offline copy must have).
 * Raised to 823 kB for the before-and-after check (/educators/pilot-check): 821.1 kB with it (+10.8 kB: its 16 questions,
 * writing task and statements in English, Indonesian and Malay, 6.7 kB as three chunks loaded only with the page; the
 * page's code and its words in three languages, 3.7 kB in the Educators chunk; its styles, 0.4 kB). The offline copy
 * keeps it so a centre can print the sheets without the internet (docs/notes/pilot-check.md).
 * Raised to 830 kB on 8 November 2026: 829.2 kB with lessons that may teach through the reading alone (the Read stage,
 * print view, teacher guide and session plan handle a missing warm-up, quick check, planning boxes and self-check, in
 * the shared lesson and teacher chunks; docs/notes/slow-internet.md).
 * Raised to 832 kB on 9 November 2026: 830.9 kB with every course open on every device (the course choice on Home and
 * on each course's map, the build-time course list, one honest line per course in place of the draft banner) and the
 * Settings card for saving the other courses offline (its code and its words in three languages). The courses'
 * own files (9.6 MB) are still in assets/preview/ and never precached; they are kept at run time (src/offline/courseCache.ts).
 * Raised to 837 kB later the same day: 836.1 kB with the educator copy for four courses (For organisations, the
 * Educators page, the session guide, the consent form and information sheet, the setup checklist) and the paper
 * session record and feedback sheet (a page in the Educators chunk and its words), all in English, Indonesian and Malay.
 * Raised to 872 kB on 10 November 2026: 870.8 kB with Justin's course layout brief (+34.7 kB). 29.6 kB of it is data the
 * build makes from the courses' own files so the Teacher guides and Credits pages can list all 91 lessons offline without
 * downloading a course: every lesson's sources in three languages and every picture's credit (a chunk of 26.1 kB Brotli,
 * loaded only by Credits) and the outline of the three other courses (3.5 kB, loaded by the guides and the learner Home).
 * The rest is the pages' code and words in three languages (docs/notes/slow-internet.md).
 *
 * Raised to 873 kB on 11 November 2026, by 1 kB, for no new content: main measured 871.97 kB, 28 bytes under 872 kB, and the
 * Vietnamese branch 872.10 kB. A file-by-file comparison shows no file added and none of Vietnamese's in the list; 14 chunks
 * differ by -14 to +64 bytes each, which is the hashes in chunk names changing and Brotli compressing them differently.
 *
 * Raised to 1,275 kB on 11 November 2026 (+401 kB, 873.0 to 1,274 kB) because Vietnamese is offered (ready: true), and an
 * offered language is kept for offline use like Indonesian and Malay: its messages, lessons and section checks (a 99 kB chunk),
 * its 23 translated lesson pictures (45 kB), the three other courses' titles and credits in the build records (9 kB) and
 * Be Vietnam Pro, 15 font files (237 kB, woff2 which can't be compressed further). The language itself costs what Indonesian
 * and Malay each cost (about 140 kB); the font is the rest. None of it reaches a first visit (the test below). The way to
 * take it off every other device is to cache Vietnamese at run time when it is first chosen: not done, it needs worker code
 * (docs/notes/slow-internet.md, "Vietnamese").
 *
 * Raised to 1,495 kB on 20 November 2026 (+216 kB, to 1,490.0 kB) because Thai is offered (ready: true): its messages,
 * lessons and section checks (a 99 kB chunk), its 24 translated lesson pictures (50 kB), Sarabun's Thai letters (6 font
 * files, 51 kB, loaded only while Thai is shown) and the courses' Thai titles and credits in the build records (16 kB).
 * None of it reaches a first visit (docs/notes/slow-internet.md, "Thai on").
 *
 * Raised to 1,510 kB in December 2026 (measured 1,506.1 kB) for World Geography: People and Places. Its lessons,
 * pictures and words are never precached; what grew is the build-time outline and credits records the Teacher guides,
 * Credits and the learner Home read offline (now 9.1 kB and 52.3 kB with Brotli: its 18 lessons' titles and sources in
 * five languages and 25 picture credits), and For organisations' copy for a fifth course in five languages
 * (docs/notes/slow-internet.md, "World Geography").
 */
// World History adds 40 titles and their source credits in five languages to the offline
// guides and Credits page. The measured precache is about 1,531 kB. Course text, images
// and recordings still load separately when selected.
// Raised to 1,548 kB on 21 December 2026 for Suggestions (src/suggestions/, docs/notes/slow-internet.md,
// "Suggestions"): the cards and the learner model in lazily loaded chunks, the other courses' check skills in the
// build-time outline, and the Suggestions' words in five languages (a lazily loaded group). Nothing of it reaches
// a first visit.
// Raised to 1,584 kB on 22 December 2026 for "Give me a hint" (measured 1,580.5 kB, 1,568.6 kB before): two short
// hints for each of Exploring Our World's 48 quick-check questions, in five languages. Lesson text has to be in the
// offline copy (docs/notes/slow-internet.md, "Give me a hint").
// Raised to 1,872 kB on 24 December 2026 because Khmer is offered (ready: true; measured 1,868.3 kB, 1,580.5 kB
// before): its messages, lessons and section checks (a 105 kB chunk), Noto Sans Khmer in four weights (96 kB), its 24
// lesson pictures (50 kB), and the other courses' Khmer titles, credits and words in the shared records (about 35 kB).
// None of it reaches a first visit (docs/notes/slow-internet.md, "Khmer on").
// Raised to 1,880 kB on 25 December 2026 for East Asian History (measured 1,876.7 kB): its 55 lessons' titles and
// sources, 11 section checks' skills and its interface words, in six languages, for the guides, Credits and Home.
// It first measured 1,894.8 kB; the credits records then stopped repeating every title and source address in
// each language, which took off 18 kB (docs/notes/slow-internet.md, "East Asian History").
// Raised to 1,884 kB on 25 December 2026 (measured 1,880.0 kB) for the written versions of three more site videos in
// six languages, which "Read instead" shows offline; the videos and their stills are never precached.
// World History adds 20 more lessons and four review units. The offline catalog and source lists
// include the new entries in six languages (about 1,891 kB total). The course media remain on demand.
// World Geography adds 42 titles and source records in six languages to the offline index.
// The activities and 84 new figures stay in the optional course download.
// Raised to 1,932 kB on 2 January 2027 (measured 1,927.3 kB, 1,911.7 kB before) for the English Advanced readings of
// Exploring Our World's other 23 lessons, in the English lessons' own chunk. Only previews and tests have them: the
// live site's build leaves them out until they are approved (docs/notes/slow-internet.md, "Advanced readings").
const PRECACHE_BUDGET = 1_932_000;
/**
 * Every file a first visit to the home page fetches, before and after the first screen: 204.5 kB when set (315.0 kB before),
 * 210.5 kB after the language and pilot-day merges, 212.7 kB with the header's language switch and the one language
 * setting (every page, from the first, can change the language; about 2 kB), 216.3 kB with the sources check and
 * the partner kit (their English messages load with the rest of en.json, and the footer is on every page),
 * 218.8 kB with the consent form's study parts and the information sheet (216.9 kB before): their English words,
 * 1.3 kB, are in en.json, which is in the app's first chunk with every interface word, and their styles, 0.5 kB,
 * are in the one stylesheet every page shares. No page code reaches the first visit. 220.0 kB after the Listen voice
 * choice, and 220.5 kB with search engines and LinkedIn (docs/notes/seo.md): the home page's own title, canonical
 * link and structured data in index.html, the pages' search titles in en.json (their descriptions are left out of
 * the browser's copy, stripBuildOnlyMessages) and the footer's LinkedIn link; raised to 221 kB.
 * Raised to 222 kB with Listen's recordings: 221.2 kB with them (220.5 kB before, measured on the same machine),
 * all of it their words (35 messages: Settings' "Lesson audio", the recorded sample, the Read step's notes, the setup
 * checklist's pointer and the Credits page's voices) in en.json, and a few bytes of styles. The player, the download
 * manager and the recordings themselves load with the lesson and Settings pages, or on a tap, never on a first visit
 * (docs/notes/recorded-audio.md, docs/notes/slow-internet.md "Later budget changes").
 * 221.6 kB with the course model and Digital World's hidden preview (221.0 kB before): the device setting that turns a
 * preview on and the few lines that look for it. No Digital World words or code reach a first visit (the test below;
 * docs/notes/slow-internet.md "Later budget changes").
 * Raised to 224.5 kB with the square favicon: 224.0 kB with it (221.6 kB before). Google Search shows only square
 * favicons, and the mascot picture the tab used is 422 x 423, so the tab icon is now a file of its own,
 * icons/favicon-96.png (2.3 kB, a 256-colour PNG, which can't be compressed further). Before, the browser reused the
 * mascot picture the first screen loads anyway (docs/notes/seo.md "The favicon").
 * 224.3 kB with Thinkerwell's own videos (224.0 kB before): their words are the first message group to load with
 * the pages that show them instead of with en.json (src/i18n/lazyGroups.ts), so the transcripts never reach a first
 * visit; what did is the poster's styles and a few bytes of the shared VideoCard (docs/notes/site-videos.md).
 * Raised to 224.7 kB with the Vietnamese preview: 224.6 kB with it (224.5 kB before). The hidden language's row in the
 * language list and its three short strings in app code (the quick-check verdicts and the Listen sample); none of its
 * words, lessons or font reach a first visit (the test below; docs/notes/vietnamese-preview.md).
 * Raised to 225 kB with Bahasa Melayu: 224.9 kB with it (224.6 kB before). Its row in the language list, its quick-check
 * verdicts and Listen sample in app code, and the eight English messages it added to en.json (Settings' Malay voice
 * and download sizes, the Credits line); none of its words, lessons or pictures reach a first visit (docs/notes/languages.md).
 * Raised to 225.5 kB with the layout polish: 225.1 kB with it (224.9 kB before). Only styles in the one stylesheet:
 * the page column's two wide-screen steps, the home cards filling the window, and the bigger course section list
 * and lesson step list (docs/notes/slow-internet.md).
 * Raised to 227 kB with the simpler interface: 227.2 kB with it against 226.3 kB before, both measured on the same
 * machine (CI measures less: main passed at 225.5 kB there). The new-learner form's folded options and "Save my work"
 * on Home, the header's labelled Menu in lessons and the course list's status words are first-page code, and the
 * lessons' new styles are in the one stylesheet; the English words shrank (docs/notes/slow-internet.md).
 * Raised to 228 kB with the pilot polish: 227.02 kB with it against 226.8 kB before, on the same machine. The
 * phone fixes' styles (the lesson step row, the section headers, the Educators address) are in the one stylesheet,
 * and en.json (in the first chunk) gained the teacher guide's note on translated lessons' steps; no page code.
 * Raised to 229 kB on 9 November 2026: 228.4 kB with the course choice on Home (its code, its styles, the three courses'
 * names in the build-time catalog and the label), which Justin's brief of 9 November asked for; nothing of a course's
 * code, lessons or pictures is in a first visit. Raised to 230 kB later the same day: 229.0 kB once en.json (in the
 * first chunk) carried the educator and organisation copy for four courses.
 * Raised to 232.5 kB on 10 November 2026: 231.6 kB with the new learner Home (the progress over all courses, the one
 * "where to go next" card, the course rows) and the overview every course now shares. The course data itself is not in it.
 * Raised to 233.5 kB in December 2026: 232.9 kB once en.json (in the first chunk) carried the World Geography handoff's
 * wording for where to start (the catalogue line and paragraph, a description and badge for each course, Exploring Our
 * World's course-page paragraph) and a fifth course's name in the build-time catalog. No course code or lesson is in it.
 */
// Raised to 234,000 on 21 December 2026 (measured 233.5 kB, +0.7 kB on main's 232.8 kB) for Suggestions:
// the storage code every page shares gained the merge rules for answers to suggestions and "My words" (0.2 kB),
// the site's one stylesheet the cards' rules (0.1 kB), and the first page's list of what each lazy page loads
// names the Suggestions' small chunks (0.3 kB). Their words and code are lazily loaded (docs/notes/slow-internet.md).
// The seventh course adds its catalogue entry and navigation metadata. Measured
// 234.0 kB (234,001 bytes) on Node 22, once merged with Khmer. See "East Asian History" in docs/notes/slow-internet.md.
const FIRST_VISIT_HOME_BUDGET = 234_500;

const TEXT = /\.(html|js|css|svg|json|webmanifest)$/;

/** A file's size as a browser downloads it from Vercel. */
async function sentSize(request: APIRequestContext, url: string): Promise<{ size: number; body: Buffer }> {
  const response = await request.get(url);
  expect(response.status(), url).toBe(200);
  const body = await response.body();
  const pathname = new URL(url, 'http://x').pathname;
  const size = TEXT.test(pathname) || pathname === '/'
    ? brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length
    : body.length;
  return { size, body };
}

/** Every URL in the service worker's precache list. */
async function precacheList(request: APIRequestContext): Promise<string[]> {
  const sw = await (await request.get('/sw.js')).text();
  const urls = [...sw.matchAll(/"?url"?:"([^"]+)"/g)].map((match) => `/${match[1]!}`);
  expect(urls.length).toBeGreaterThan(20);
  return urls;
}

test('the whole course the service worker downloads stays within its budget', { tag: '@own-size' }, async ({ request }) => {
  let total = 0;
  for (const url of await precacheList(request)) total += (await sentSize(request, url)).size;
  expect(total, `precache is ${(total / 1000).toFixed(1)} kB`).toBeLessThanOrEqual(PRECACHE_BUDGET);
});

test('a first visit to the home page stays within its budget, and loads no lesson', { tag: '@own-size' }, async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const urls = new Set<string>();
  page.on('request', (r) => {
    if (new URL(r.url()).origin === origin) urls.add(new URL(r.url()).pathname);
  });
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText("Who's learning today?");
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');

  let total = 0;
  for (const url of urls) total += (await sentSize(request, url)).size;
  expect(total, `first visit is ${(total / 1000).toFixed(1)} kB`).toBeLessThanOrEqual(FIRST_VISIT_HOME_BUDGET);
  // The lessons (the content chunk) and the lazily loaded pages load with the pages that show them.
  expect([...urls].filter((url) => /\/(content|lessonPages|teacherPages|morePages)-[\w-]+\.js$/.test(url))).toEqual([]);
});

test('the production build has no source maps and no dev-only pages', { tag: '@own-size' }, async ({ page, request }) => {
  const urls = await precacheList(request);
  expect(urls.filter((url) => url.endsWith('.map'))).toEqual([]);
  for (const url of urls.filter((u) => u.endsWith('.js') || u.endsWith('.css'))) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    expect(text, url).not.toMatch(/sourceMappingURL/);
    // src/dev (the component gallery and the docs/screens viewer) exists only in `npm run dev`.
    expect(text, url).not.toMatch(/docs\/screens|\.dc\.html/);
    // Vercel answers a missing file with a 404, `vite preview` with the page: either way, not a map.
    expect(await (await request.get(`${url}.map`)).text(), `${url}.map`).not.toMatch(/"mappings"/);
  }
  await page.goto('/dev/components');
  await expect(page.locator('h1')).toHaveText("This page isn't here");
});

// Digital World, Southeast Asian History and Art, Architecture and Society are preview courses
// (docs/notes/digital-world-preview.md): their lessons, activities, pictures,
// words and styles, and the kit they share, are built into assets/preview/,
// which the service worker never precaches, and load only on a device that
// opened the course. These words and names appear nowhere else. (Lesson ids and titles are not markers: the build-time catalog and
// outline list them, so Home, the teacher guides and Credits work without loading a course.)
const DIGITAL_WORLD = [
  'Try the leaf model',
  'Plan your AI helper',
  'tw-dw-',
  'tw-pc-',
];
// Southeast Asian History, the second preview course: the same rule.
const SOUTHEAST_ASIA = ['Start with the rivers and seas of Southeast Asia', 'SAT01-photo'];
// Art, Architecture and Society, the third: the same rule.
const ART_ARCHITECTURE = ['Art, Architecture and Society is new. An art historian', 'AAS-01-A'];
// World Geography: People and Places, the fourth: the same rule.
const WORLD_GEOGRAPHY = ['A geography teacher still needs to check its facts', 'WG-01-A'];
// Distinctive reading passages must remain in the on-demand course files.
const EAST_ASIAN_HISTORY = ['people grew small grains called millet near the Yellow River', 'At some early sites in northern Japan'];

// Vietnamese is offered since 11 November 2026 (ready: true, docs/notes/languages.md), like Indonesian and Malay: its
// messages, lessons and pictures are built into assets/locales/vi/ and its font into assets/fonts-vietnamese/, and
// they are precached for a device that uses it, but an English visit does not fetch them. (Its few words in app code,
// like the quick-check verdicts and the Listen sample, are not markers here.)
const VIETNAMESE = ['Khám phá thế giới của chúng ta', 'Hai phút về lý do chúng mình', 'Ví dụ hư cấu', 'be-vietnam-pro'];  // (the Credits line naming the font is in en.json)

test('no Vietnamese content or font reaches a first visit in English, and it is precached for those who use it', { tag: '@own-size' }, async ({ page, request, baseURL }) => {
  const urls = await precacheList(request);
  expect(urls.some((url) => url.includes('/locales/vi/'))).toBe(true);
  expect(urls.some((url) => url.includes('/fonts-vietnamese/'))).toBe(true);
  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const firstVisit = new Set<string>();
  page.on('request', (r) => {
    if (new URL(r.url()).origin === origin) firstVisit.add(new URL(r.url()).pathname);
  });
  for (const path of ['/', '/course']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect([...firstVisit].filter((url) => url.includes('/locales/vi/') || url.includes('/fonts-vietnamese/'))).toEqual([]);
  // Nor does any code or words of a first visit hold a Vietnamese title (the Educators pages' chunk does, for the guides).
  for (const url of [...firstVisit].filter((u) => TEXT.test(u))) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    for (const marker of VIETNAMESE) expect(text.includes(marker), `${url} has "${marker}"`).toBe(false);
  }
});

test('no preview course content or code is precached or reaches a first visit', { tag: '@own-size' }, async ({ page, request, baseURL }) => {
  const urls = await precacheList(request);
  expect(urls.filter((url) => url.includes('/preview/'))).toEqual([]);
  for (const url of urls.filter((u) => TEXT.test(u))) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    for (const marker of [...DIGITAL_WORLD, ...SOUTHEAST_ASIA, ...ART_ARCHITECTURE, ...WORLD_GEOGRAPHY, ...EAST_ASIAN_HISTORY]) expect(text.includes(marker), `${url} has "${marker}"`).toBe(false);
  }

  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const firstVisit = new Set<string>();
  page.on('request', (r) => {
    if (new URL(r.url()).origin === origin) firstVisit.add(new URL(r.url()).pathname);
  });
  for (const path of ['/', '/course']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect([...firstVisit].filter((url) => url.includes('/preview/'))).toEqual([]);
  for (const url of [...firstVisit].filter((u) => TEXT.test(u) || u === '/')) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    for (const marker of [...DIGITAL_WORLD, ...SOUTHEAST_ASIA, ...ART_ARCHITECTURE, ...WORLD_GEOGRAPHY, ...EAST_ASIAN_HISTORY]) expect(text.includes(marker), `${url} has "${marker}"`).toBe(false);
  }

  // The words are real: with the preview on, they arrive from assets/preview/.
  const previewFiles: string[] = [];
  page.on('response', (r) => {
    if (r.url().includes('/assets/preview/')) previewFiles.push(r.url());
  });
  await page.goto('/course/digital-world');
  await expect(page.locator('h1')).toHaveText('Digital World');
  await page.waitForLoadState('networkidle');
  let previewText = '';
  for (const url of previewFiles) previewText += (await sentSize(request, url)).body.toString('utf8');
  for (const marker of DIGITAL_WORLD) expect(previewText, marker).toContain(marker);
});

// Pilot measurement (docs/notes/pilot-measurement.md) is paused for everyone (e2e/measurement.spec.ts): the collector, the queue and the sender
// are one chunk that loads only on a device set to share results, so a first visit (and a lesson, with sharing
// off) never downloads it, and nothing in what it does download knows the endpoint.
test('the pilot measurement collector is not in a first visit, nor in a lesson with sharing off', { tag: '@own-size' }, async ({ page, request, baseURL }) => {
  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const visited = new Set<string>();
  page.on('request', (r) => {
    if (new URL(r.url()).origin === origin) visited.add(new URL(r.url()).pathname);
  });
  for (const path of ['/', '/course', '/lesson/towns-near-rivers/read']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect([...visited].filter((url) => /measurementCollector|\/api\//.test(url))).toEqual([]);
  for (const url of [...visited].filter((u) => TEXT.test(u) || u === '/')) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    expect(text.includes('/api/events'), `${url} knows the endpoint`).toBe(false);
  }

  // Nor in the offline copy: collection is paused for everyone and its switch in Settings is gone, so it never runs.
  const urls = await precacheList(request);
  expect(urls.filter((url) => /measurementCollector-/.test(url))).toEqual([]);
});

// Local-language videos (docs/notes/local-language-videos.md): a language's own videos file is a small chunk of its own
// in the language's folder, precached with the language and never part of a first visit. The test-only videos that
// e2e-dev/local-videos.spec.ts serves from the dev server (Indonesian, with ids and names that appear nowhere else) must
// not exist in a production build, and nothing that is not approved is shipped.
const TEST_ONLY_VIDEOS = ['tw_test_vid', 'tw_test_nop', 'Penguji Uji', 'Video uji lokal', 'Saluran Uji Lokal'];

test('local-language videos are their own precached chunk, outside a first visit, with no test video and nothing unapproved', { tag: '@own-size' }, async ({ page, request, baseURL }) => {
  const urls = await precacheList(request);
  for (const code of ['id', 'ms']) expect(urls.filter((url) => new RegExp(`/assets/locales/${code}/videos-[\\w-]+\\.js$`).test(url)), code).toHaveLength(1);
  for (const url of urls.filter((u) => TEXT.test(u))) {
    const text = (await sentSize(request, url)).body.toString('utf8');
    for (const marker of TEST_ONLY_VIDEOS) expect(text.includes(marker), `${url} has "${marker}"`).toBe(false);
    // Only approved entries are ever built in.
    if (/\/locales\/\w+\/videos-/.test(url)) expect(text, url).not.toMatch(/approved:\s*(!1|false)/);
  }

  const origin = new URL(baseURL ?? 'http://localhost').origin;
  const firstVisit = new Set<string>();
  page.on('request', (r) => {
    if (new URL(r.url()).origin === origin) firstVisit.add(new URL(r.url()).pathname);
  });
  for (const path of ['/', '/course', '/lesson/towns-near-rivers/watch']) {
    await page.goto(path);
    await expect(page.locator('h1')).toBeVisible();
    await page.waitForLoadState('networkidle');
  }
  expect([...firstVisit].filter((url) => /\/videos-[\w-]+\.js$/.test(url))).toEqual([]);
});
