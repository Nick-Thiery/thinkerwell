# Languages: the groundwork

Branch `language-groundwork`. Built in September 2026.

The site is ready for a translation to be dropped in, but none is: English is the only language learners can choose, and **learners see no change**. We don't know the pilot learners' home languages yet. The plan names Dari/Farsi and Arabic (right to left, Arabic script) and Somali (Latin script). Machine translation must never reach learners, so this branch has no Dari, Arabic or Somali text: only the languages' own names, which come from CLDR (the Unicode data every browser uses) and are checked against `Intl.DisplayNames` in a test.

The lessons stay in English on purpose (the course is also English practice). Only the interface (buttons, instructions) is translated, and optionally a short meaning for each glossary word. How a helper translates is in `docs/TRANSLATING.md`.

## What exists

### The language list (`src/i18n/locales.ts`)

Each language has a code (BCP 47, also `<html lang>` and the message file's name), an English name, its own name (endonym), a direction, a font key (`latin` or `arabic`) and a `ready` flag. Only `ready` languages are offered.

| Code | English name | Direction | Font | Ready |
| --- | --- | --- | --- | --- |
| `en` | English | ltr | latin | yes |
| `fa-AF` | Dari | rtl | arabic | no |
| `ar` | Arabic | rtl | arabic | no |
| `so` | Somali | ltr | latin | no |
| `id` | Indonesian | ltr | latin | yes (lessons too) |
| `ms` | Malay (Bahasa Melayu) | ltr | latin | yes (lessons too) |

Iranian Farsi would be `fa`, a language of its own. Rohingya (also named in `docs/PRODUCT.md`) isn't listed: it has no settled written form in CLDR, so how to support it is a question for the centre.

The file has no imports, so the build (`vite.config.ts`), the content schema and the translator tools read it too.

### Loading (`src/i18n/load.ts`, `src/i18n/build.ts`)

- English (`src/i18n/messages/en.json`) is bundled, as before.
- Every other language is `src/i18n/messages/<code>.json`, a chunk of its own (`assets/locales/<code>/<hash>.js`), fetched the first time someone uses it. None exists yet; `npm run i18n:import` makes one. A listed language with no file loads as empty, so it shows English.
- The service worker (`src/offline/sw.ts`) precaches a language's chunk only once it is `ready`, so it works offline like the rest of the course; the Arabic font the same, once a ready language needs it; the test languages never. `languagePrecacheIgnores` in `src/i18n/build.ts` decides this from the list, as the precache's `globIgnores` (`vite.config.ts`), and its test covers "Dari ready" and "Somali ready" cases. Today the precache holds nothing for other languages, and `e2e/languages.spec.ts` checks that an English visit fetches nothing of them and that `sw.js` lists none.
- While a language loads (from the precache, a few milliseconds), the language shown before stays. At start-up that is English for a moment.

### Which language shows (`src/app/AppLayout.tsx`)

The learner's own language (`learner.language`), else the device's (`settings.language`, set in Settings), else English, and only ever an offered one: a saved code that isn't ready in this version is ignored. Guests and the "Who's learning today?" screen get the device's. Switching learner switches language. `LanguageForSession` sets `<html lang>` and `dir` through `I18nProvider`.

Both fields are optional: learners saved before read as "no choice", and `settings.language` is `null` until someone chooses, like `settings.speechCheck`. The database stays at version 2. A learner's language travels in work files; older versions drop it, so `WORK_FILE_VERSION` stays 1 (`docs/notes/device-transfer.md`).

The language choice (`src/app/LanguageChoice.tsx`) is a row of chips, one per offered language, each named in itself and marked with its own `lang` and `dir`. It is in Settings (the device's language), the new-learner form and the learner home (a learner's own). It renders nothing while only English is offered, so none of it shows today; it is tested with made-up ready languages.

### Messages, plurals, numbers and dates (`src/i18n/core.ts`, `src/i18n/I18nProvider.tsx`)

- Plural messages pick their form with `Intl.PluralRules` for the language, so every CLDR category works (Arabic's zero, one, two, few, many and other). A missing form falls back to `other`.
- Number params are written with the language's `Intl.NumberFormat` (Dari gets Persian digits). English output is unchanged (no number above 999 appears).
- `useI18n()` also gives `formatDate`, `formatNumber` and `formatList`. Every date (journal, certificate, Settings, learner tiles), name list and duration now goes through them, so it is in the language's words, calendar and digits.
- A key a language doesn't have falls back to English, formatted as English.
- `tx(key, params)` is `t` for messages whose params are elements, such as a lesson title marked as English (`<En>`).

English-only assumptions fixed on the way:

- "Saved today" and "Saved yesterday" were "today" and "yesterday" dropped into "Saved {date}"; they are whole messages now.
- A done step's screen-reader name and a lesson row's name (with its question) were joined in code; they are messages now.
- The quick-check verdicts that lesson files start their feedback with ("Yes.", "Not quite.") lived in en.json, where a translation would have stopped them matching the English content. They are course text, so they are `CONTENT_VERDICTS` in `src/pages/lesson/read/feedbackText.ts` now.
- The complete screen compared the English completion message with the heading in the interface language; it compares it with the English heading now.
- "Section {number}: {title}" in the teacher guide was a message and a title joined with ": " in code.
- Video and recording lengths ("4:10") and the teacher guide's minutes use the language's digits.

### Course text stays marked as English

When the interface is in another language, everything from `content/` carries `lang="en"`, and `dir="ltr"` in a right-to-left page (`contentLang` from `useI18n()`, or `<En>` inside a message). Screen readers then read it as English, and it keeps its left-to-right layout. English pages get no extra markup at all. Interface text inside course text (a glossary word's popover inside a reading) is put back with `uiLang`. The wordmark and the avatar initials are `translate="no"`.

- Listen reads with an English on-device voice whatever the interface language, and sets each utterance's `lang` to it (`src/speech/voices.ts`, tested with a Persian default voice; which English voice: `docs/notes/listen-voices.md`). Say it always listens for `en-US`.
- The practice options ("I practised with a partner") and the fiction label come from `content/course.json`, so they are course text and stay English. Moving them to en.json would make them translatable: a decision for Justin and Nick.
- `ds.course.sectionName.*` in en.json names a section only where a page has no name from the content; the course pages show the content's English section names.

### Fonts (`src/i18n/fonts/`)

Vazirmatn (SIL Open Font License 1.1, `@fontsource/vazirmatn` from npm) for Dari/Farsi and Arabic. `arabic.css` adds only its Arabic-script letters (`unicode-range`) to the site's own families, "Atkinson Hyperlegible Next" (400, 400 italic, 500, 700) and "Funnel Display" (500, 600). So Latin letters, digits and punctuation keep the site's fonts, Arabic letters come from Vazirmatn, and the design tokens don't change. It is loaded only while a language with the `arabic` font key is shown, and a browser downloads a file only when a page shows Arabic letters in that weight. It is a stylesheet of its own (`assets/fonts-arabic/arabic-[hash].css`), imported as a file (`?url`) and added with a `<link>` by `src/i18n/fonts/index.ts`: the site has one stylesheet for every page (`cssCodeSplit: false`, `docs/notes/slow-internet.md`), which takes in any CSS the code imports, even on demand, so an `import('./arabic.css')` would put Vazirmatn's rules in every visit's stylesheet. The build stops if they ever reach it (`keepFirstVisitLight` in `vite.config.ts`). Arabic script has no italic, so italic text gets upright letters, and headings drop their tight tracking in Arabic script (letters join up). Four files, about 21 kB each.

Somali uses the 26 basic Latin letters and the apostrophe, which the site's fonts already have (`src/i18n/fonts/fonts.test.ts` checks).

### Vietnamese fonts (`src/i18n/fonts/vietnamese.css`)

The site's own fonts cannot write Vietnamese. Atkinson Hyperlegible Next and Funnel Display both lack 96 of the alphabet's 146 letters (ơ, ư, ĩ, ũ and every dotted, hooked or stacked vowel, U+1EA0-1EF9), so "Chào mừng bạn" would show its marked letters in a random system font in the middle of the word. `fonts.test.ts` reads the fonts' own cmap tables to check that count (`woff2Cmap.ts` parses them: no font library).

So, for any language with the `vietnamese` font key (today `vi`, offered since 11 November 2026), **Be Vietnam Pro** (SIL Open Font License 1.1, `@fontsource/be-vietnam-pro` 5.3.0 from npm) replaces the site's Latin fonts, for headings and body text both. A second family for only the missing letters would still mix two designs inside one word; one family supplies every letter, digit and mark. `vietnamese.css`:

- `@font-face` for "Be Vietnam Pro" in weights 400, 400 italic, 500, 600 and 700 (what the design uses; Arabic's `unicode-range` trick isn't needed since it is the only family), each from the package's `latin`, `latin-ext` and `vietnamese` files (15 files, 11.5 to 22.2 kB each, 236 kB in all; a browser downloads only the ones a page shows letters of, in the weights it shows: for a typical page, `latin` and `vietnamese` of 4 weights, about 135 kB, more if latin-ext is needed).
- It overrides the two font custom properties for `:root:lang(vi)` only (`--font-display` and `--font-body`, Be Vietnam Pro first and the site's old stacks behind it as the fallback). `tokens.css` is untouched. The lessons are English (`lang="en"`) inside a Vietnamese page and keep Atkinson Hyperlegible Next and Funnel Display; interface text inside them (`lang="vi"` again) goes back to Be Vietnam Pro.
- Headings (`.hero`, `.display`, `.h1` to `.h3`) drop their tight tracking and get a little more line height for `:lang(vi)`, because Be Vietnam Pro is wider and its stacked marks (ế, ỗ, ặ) would touch the line above. No font size changes, so nothing goes below 14px.

It is a stylesheet of its own, loaded the way the Arabic one is: `src/i18n/fonts/index.ts` imports it with `?url` and adds a `<link data-font="vietnamese">` only while such a language is shown; the build puts it and its files in `assets/fonts-vietnamese/` (`src/i18n/build.ts`), `languagePrecacheIgnores` leaves that folder out of the precache until a `ready` language uses the font, and `keepFirstVisitLight` stops the build if Be Vietnam Pro reaches the site's stylesheet. Measured with `npm run build` and `npm run size`: first visit (home, Brotli) 224.5 kB and the precache 649.8 kB, both exactly as without the font (the home page's raw size grows 0.1 kB for one more entry in the font list in the first chunk). An English visit fetches none of it (`e2e/languages.spec.ts`).

Why Be Vietnam Pro: it was designed for Vietnamese, with the marks drawn to sit well with the letters, a clear, open sans like Atkinson's, and one family has all the weights. Lexend was drawn to ease reading but for Latin; its Vietnamese came later and Noto Sans is a general family with no particular care for stacked marks. A native reviewer, or Justin, may prefer another Open Font License font: only `vietnamese.css` and the package change (the test reads the family and file names from the CSS, and `languageAssetFileName` in `src/i18n/build.ts` matches the package's name).

Credits lists it (`creditsPage.fontBeVietnam`), beside Vazirmatn's line. It is precached with the language, 15 files and 237 kB (`docs/notes/slow-internet.md`); dropping the `latin-ext` files (about 67 kB) would be the first saving if the offline copy must shrink.

### Thai fonts (`src/i18n/fonts/thai.css`)

The site's fonts have no Thai letters. For any language with the `thai` font key (today `th`, offered since 20 November 2026), **Sarabun** (SIL Open Font License 1.1, by Cadson Demak, `@fontsource/sarabun` 5.3.0) supplies them. Unlike Vietnamese, Thai letters never sit inside a Latin word, so Sarabun's Thai files are added to the site's own two families with `unicode-range` (U+0E01-0E5B, the zero-width joiners and the dotted circle), as Vazirmatn's Arabic letters are: Latin letters, digits and punctuation keep Atkinson Hyperlegible Next and Funnel Display, the tokens are untouched, and a browser downloads a Thai file only once a page shows Thai letters in that weight (6 files, 51 kB in all). Sarabun is a looped Thai typeface, the kind Thai schools teach children to read, and the standard font of Thai official documents. Headings drop their tight tracking and get more line height for `:lang(th)`, because Thai vowels and tone marks stack above and below the letters. It is loaded like the Arabic and Vietnamese stylesheets (`?url`, a `<link>` only while Thai is shown; the build stops if Sarabun reaches the site's one stylesheet). Credits lists it (`creditsPage.fontSarabun`).

Thai is written without spaces between words and with a space, not a full stop, between sentences. So a glossary word is marked wherever its Thai form is in the text (`src/lesson/glossary.ts`), Listen splits Thai at the spaces between Thai letters (`src/speech/sentences.ts`), and the translation checker counts words with PyThaiNLP (`scripts/check_translation.py`).

### Khmer fonts (`src/i18n/fonts/khmer.css`)

The site's fonts have no Khmer letters. For the `khmer` font key (`km`, December 2026), **Noto Sans Khmer** (SIL Open Font License 1.1, `@fontsource/noto-sans-khmer` 5.3.1) supplies them in weights 400, 500, 600 and 700, added to the site's two families with `unicode-range` as Thai's are, so Latin letters and digits keep the site's fonts. Headings drop their tight tracking and get more line height, because Khmer stacks letters under the line and signs above it.

Khmer is written without spaces between words; its spaces separate phrases, and a sentence ends with a khan (។). So a glossary word is marked wherever it is in the text (`src/lesson/glossary.ts`), Listen splits at ។, ៕ and ? (`src/speech/sentences.ts`, the same in every browser), and the translation checker counts words with khmer-nltk.

### Test languages (`src/i18n/pseudo.ts`)

Made from en.json whenever the site is built, served or tested (the `pseudoLocales` plugin in `vite.config.ts`), never written by hand:

- **en-XA**: every letter accented, every word about 35% longer, each message in ⟦ ⟧. English left in the code stays plain, a layout that can't take longer words breaks, and text cut off loses its ⟧.
- **ar-XB**: right to left, each word turned round with right-to-left marks.

In development, add `?locale=en-XA` (or `ar-XB`, or any listed language, ready or not) to any address; `?locale=en` turns it off, like `?dir=rtl`. In a production build the switch accepts only the test languages, and only in a browser driven by automated tests (`navigator.webdriver`), for the end-to-end tests. They are never offered, never saved and never precached; their chunks (`assets/pseudo/`) are in `dist/` but nothing fetches them.

`e2e/languages.spec.ts` walks the whole page tour (`e2e/pageTour.ts`) at 390px in both. In en-XA it fails on any visible interface text (or `aria-label`, `placeholder`, `title`, `alt`) outside course text that isn't pseudo-localised, on anything wider than the screen and on text cut off; in ar-XB every page must stay right to left and fit. The tour finds buttons and headings by their en.json keys (`e2e/uiText.ts`), so it runs in any of the three. It found:

- the course text listed above, unmarked everywhere;
- the wordmark and avatar initials (not translatable: now `translate="no"`);
- dates on the certificate and in Settings formatted outside the language's formatter;
- the section check's result message (course text);
- one layout break: segmented controls (the journal's filter) couldn't shrink, so longer words pushed the page 4px sideways at 390px. They now wrap inside their column.

### Glossary meanings

A glossary entry in a lesson file can carry `"translations": { "fa-AF": "…" }`: one short line (at most 120 characters) per listed language other than English, checked when the content is built (`src/content/schema.ts`). When the learner's language has one, the word's popover and the Key words panel show it under the English definition, labelled with the language's own name, in its own `lang` and `dir` (`src/lesson/glossaryMeaning.ts`, `DefinitionCard`'s `meaning`). No lesson has any; the tests use fixtures. The print views don't show them.

### The translator kit (`tools/i18n/`)

- `npm run i18n:export -- <code> [file.csv]` writes `thinkerwell-<code>.csv` (ignored by git): key, English, notes, current translation, new translation, UTF-8 with a BOM. A plural message gets a row per form the language has, with the numbers each is for. Notes come from `src/i18n/messages/en.notes.json` (written for about 140 tricky keys: where the text shows, what each placeholder is), plus what the placeholders are and a length hint for short labels.
- `npm run i18n:import -- <code> <file.csv>` writes `src/i18n/messages/<code>.json`. It takes the new translation, or the current one if that is blank, and refuses (lists, and exits with an error) rows with an unknown key, a plural form the language doesn't have, or `{placeholders}` that don't match the English. In a plural form other than `other`, `{count}` may be left out ("one lesson").
- `npm run check:i18n` fails on unknown keys, placeholder mismatches, broken plural forms (a missing or unknown form), empty messages, exclamation marks, notes for keys that don't exist, and a `ready` language with messages missing (learners would see English); for a language that isn't ready it only reports how many are missing. It runs in CI after the content check.

### Pages that load when opened

This branch first made Settings, the Educators page, teacher guides, answer keys, the print views and certificates chunks of their own, fetched when opened, with the rest of the app one `app` chunk, to keep the English first load no bigger. It was merged after `slow-internet` (`docs/notes/slow-internet.md`, 28 September 2026), which already loads every page but home, the course map and the 404 when opened, in three chunks, with a lesson catalog, idle preloading and a first-page script. That scheme replaced this one, so pages load one way only (`src/app/lazyPage.tsx`, `src/app/lazy/`). A language's messages and the test languages keep their own chunks and folders (`assets/locales/`, `assets/pseudo/`), and the Arabic font its own stylesheet, whichever way pages load.

What the language work adds, measured with `npm run build && npm run slow-internet -- --bytes` (Brotli, as Vercel sends it), on top of `slow-internet`:

| | `slow-internet` | With the language groundwork |
| --- | ---: | ---: |
| First visit, home page | 204.5 kB | 207.2 kB |
| First visit, Lesson 10 Read from a link | 314.4 kB | 317.5 kB |
| Precache | 469.1 kB | 472.4 kB |

About 3 kB: the language code in the first chunk (the list, loading, the provider's formatters, the test-language switch) and the reworded messages. Nothing of other languages, the test languages or the Arabic font is in the precache or a first visit.

## Bahasa Indonesia (branch `bahasa-indonesia`, September 2026)

Indonesian is ready, and it is the first language whose **lessons are translated too**, for the Jakarta pilot: a learner who chooses it gets the interface, the lessons, the section checks, the course text and the lesson pictures in Indonesian. The videos stay English, and the Watch step says so, unless a lesson has an approved video in Indonesian (`content/id/videos.json`, `docs/notes/local-language-videos.md`; none yet). This reverses "the lessons stay in English" for this one language, at the team's request; every other language still translates the interface only. The Indonesian was drafted and cross-checked by AI and is intentionally offered to everyone while native-speaker review is in progress (`docs/translation/README.md`).

- **The flag.** `content: true` (and `speechLang: 'id-ID'`) on the language in `src/i18n/locales.ts`. `contentLocale()` gives the lessons' language for an interface language: its own when `content`, otherwise English.
- **The files.** `content/id/course.json`, `content/id/lessons/*.json`, `content/id/quizzes/*.json` and `content/id/visuals/*.svg`, and `content/id/videos.json` (its own Watch videos, a different kind of file: not a translation, nothing in it is used until a person approves it). A translation file holds only the text learners read, in the English file's shape; `src/content/translation.ts` lays it over the English, so ids, correct answers, videos, links and the teachers' notes always come from English (`scripts/i18n/translatable.py` applies the same rules for the checks and the spreadsheet). A glossary entry's `forms` is replaced whole.
- **Loading.** They load with the language's messages (`fetchContent` in `src/i18n/load.ts`), in the same chunk (`assets/locales/id/`), and its pictures go in `assets/locales/id/visuals/` (`src/i18n/build.ts`), so the precache rules for ready languages cover them. An English visit fetches none of it.
- **Showing it.** `useI18n().content` is the loaded translation (or undefined while the lessons are English). `useCatalog()` (`src/content/useCatalog.ts`, any page) and `useContent()` (`src/content/useContent.ts`, the lazy pages that show lessons) give the same getters as the English module-level ones, over the translated content (`catalogFor`, `contentFor`, built once per language). Every page uses them; helpers outside components take the content as a parameter that defaults to English.
- **Course text marking.** `contentLang` is empty when the lessons are in the page's own language; `englishLang` (and `<AlwaysEn>`) marks what stays English in every language: the videos' titles and channels (not those of an approved local video, which are in the language: `watch.localVideo`). The teachers' notes (`educatorNotes`, `sensitiveNotes`) and the sources' titles are translated too (their links aren't).
- **One language setting.** `useLearnerSession().language` is the language on screen: the chosen learner's own, else the device's, else English. `setLanguage(code)` changes it at once and saves it: on the chosen learner's record, or, before anyone is chosen (the first page, looking around), for the device. Every switch uses it: the header's (`src/app/LanguageSwitch.tsx`: a globe and the language's own name, on every page from the first; a short code, or just the globe, on narrow phones), Settings, the new-learner form (which changes the page at once; the new learner keeps the language they joined in) and the learner home. Picking a learner switches to theirs. A change the page went before saving is kept in localStorage and finished on the next load (`src/session/pendingLanguage.ts`); the language last shown is a localStorage hint (`src/app/languageHint.ts`) loaded before the first paint, so a reload doesn't flash English. The header drops to its compact layout whenever the full one doesn't fit its row (`src/app/useHeaderFits.ts`), since links and names run longer in Indonesian.
- **The lesson player.** Quick-check and section-check feedback starts with "Benar." or "Belum tepat." in Indonesian, which the player drops like "Yes." and "Not quite." (`CONTENT_VERDICTS_BY_LANG` in `src/pages/lesson/read/feedbackText.ts`). The complete screen compares the completion message with its heading in the lessons' language. Key words are matched with the lessons' language. Glossary meanings (`translations`) aren't offered for a language whose lessons are translated.
- **Listen** reads with an on-device voice in the lessons' language (`pickListenVoice(voices, 'id-ID')`), never another language's voice; with none, the Read step says so (`lessonPlayer.read.listenNoVoice`) instead of hiding Listen silently. **Say it** listens in the lessons' language (`speechLangFor`), on the device only if an educator's "Check this device" found that language available there: English's answer stays in `settings.speechCheck`, other languages' in `settings.speechChecks` (by speech tag), with no migration (`src/speech/language.ts`).
- **Checks.** The build checks the translation against the English (`checkTranslation`); `npm test`, `npm run check:content` (`scripts/check_translation.py`) and `e2e/indonesian.spec.ts` check it further (`docs/translation/README.md`, "Checks").
- **Size.** Measured with `npm run build`: the Indonesian chunk is 367 kB (95 kB gzipped), the pictures about 45 kB compressed. English first visits don't change. The precache (every device's offline copy, since a ready language is precached) is 609 kB, up from 481 kB; its budget is 620 kB. If that matters more than having Indonesian offline on every device, precache a language only on devices that use it: that needs runtime caching, which the service worker avoids today.
- **English copy changed.** Three help texts beside the language choice said "The lessons stay in English"; they now say the lessons follow the language in Indonesian. Settings' language help now says whose language it is (the learner's, or the device's before anyone is chosen).
- **No English left.** `e2e/indonesian.spec.ts` walks every kind of page, every lesson step and the popovers with Indonesian on, and fails on English text, screen-reader labels, placeholders, alt text or tab titles (`e2e/englishText.ts`: English messages, common English words, English month names), apart from "Thinkerwell", learners' names, what they typed and the videos' titles.

## Bahasa Melayu (branch `malay`, October 2026)

Malay is the second language whose **lessons are translated too**, built exactly as Indonesian was (everything in the section above applies): `content: true` and `speechLang: 'ms-MY'` in `src/i18n/locales.ts`, `content/ms/` laid over the English, its messages and pictures in `assets/locales/ms/`, the header's switch, Settings, the new-learner form and the learner home all through the one language setting. What is specific to it:

- **Malaysian, not Indonesian.** Standard Malaysian Malay (DBP spelling, Malaysian school terms such as *sumber primer*, *skema jawapan*, *inferens*). `scripts/check_translation.py ms` refuses Indonesian-only words (`INDONESIAN_NOT_MALAY`) and the style rules differ: correct answers start "Betul." and wrong ones "Belum tepat." (`CONTENT_VERDICTS_BY_LANG` in `src/pages/lesson/read/feedbackText.ts`), the completion message is "Kamu telah menamatkan Pelajaran N.", self-checks say "Saya ...", and adult pages say lower-case "anda". Never *sila*, *silakan* or *tolong*.
- **Key terms** for one native Malaysian speaker to decide first: `docs/translation/ms/KEY_TERMS.md`. Lesson 4 (faiths) needs a Malaysian reviewer's particular care.
- **Listen.** Recordings made with `facebook/mms-tts-zlm` (`docs/notes/recorded-audio.md`, "Malay"); without one, a device voice in `ms-MY` only (the on-device voice must be Malay, never Indonesian's). Settings names the Malay voice list (`voiceFor.ms`) and says so when the device has none (`noVoiceMalay`, `noVoiceMalayRecorded`). `LessonAudioSetting` lists the language combinations' download sizes.
- **Say it** listens in `ms-MY` under the same on-device rules; Settings' speech check is saved per speech tag.
- **Videos.** Thinkerwell's own videos have Malay subtitles (`public/video/*.ms.vtt`, from `tw-ms-work/vtt.py`'s method: the written version's sentences on the English lines' timings). Their written version is `siteVideo.*` in `ms.json`.
- **Review.** `npm run review:export -- ms` makes `docs/translation/ms/review/thinkerwell-ms-review.xlsx`; `npm run review:import -- ms <file>` applies it. About 520 of 4,354 strings are flagged for reviewers (Lessons 6, 9, 17 and 4 most).
- **Credits and wording.** The Credits page says how the Malay was made (`creditsPage.translationBodyMalay`) and lists its voice. "Platform", never *projek* (`src/i18n/platformWording.test.ts`).
- **No English left.** `e2e/malay.spec.ts` is `indonesian.spec.ts` in Malay, using `e2e/englishText.ts` with the language as an argument (English messages that read the same in Malay, such as "Menu", are not counted as English).

The English copy that names the languages now names Malay too ("In Indonesian and Malay, the lessons do too.").

## How to add a language

1. Add it to `LOCALES` in `src/i18n/locales.ts` with `ready: false` (and `content: true`, a `speechLang` and translated `content/<code>/` files only if its lessons are to be translated too, as for Indonesian): its code, English name, own name (`new Intl.DisplayNames([code], { type: 'language' }).of(code)`; `locales.test.ts` checks it), direction and font key. A script the site's fonts and Vazirmatn don't cover needs a font file in `src/i18n/fonts/`, a font key, and its place in `src/i18n/build.ts` (file names and precache rule).
2. `npm run i18n:export -- <code>` and send the spreadsheet to a translator with `docs/TRANSLATING.md`.
3. `npm run i18n:import -- <code> <file.csv>`, then `npm run check:i18n`.
4. Look at it: `npm run dev`, then `?locale=<code>` on any address. Walk the page tour at phone and laptop width.
5. A second native speaker reviews it (`docs/TRANSLATING.md`, "Checking a translation").
6. Set `ready: true`. `npm run check:i18n` then insists that every message is translated. The language appears in the pickers, and its chunk (and, for Arabic script, the font) joins the precache. Run the end-to-end tests, and `npm run size` to see the precache.
7. Glossary meanings, if wanted, go in the lesson files as `translations`; `check_lesson.py` ignores them.
8. Update `docs/PRODUCT.md`.

## Not done, or for later

- **No translation at all**, by design. The only non-English text is the three languages' own names, from CLDR.
- **Dates in Dari** follow the locale's own calendar (Solar Hijri) and digits, as `Intl` gives them. Ask the centre which calendar learners know; `formatDate` can take `calendar: 'gregory'`. English dates keep their order ("September 5, 2026"; day first is an open decision in `docs/PRODUCT.md`).
- **Screen-reader names that mix the interface and a title** (a lesson row, "Answer key for the History section check") are attributes, which can't mark part of themselves as English, so a Dari screen reader reads the English title with a Dari voice. The visible text is marked. The same for the browser tab's title.
- The step path's "done" for screen readers is still a separate string read after the step's name (`ds.chrome.stagePath.doneSuffix`, with a note for translators); moving it into one message would change what screen readers hear in English.
- `index.html` (`lang="en"`) and the web manifest (`lang`, `dir`) stay English; the app sets `<html lang>` and `dir` as it starts.
- The language picker has never been seen by a learner; it was built from the design system's chips without a screen design. Its place (Settings, new learner, learner home) is worth checking with the centre once a language is ready.
- The test languages run end to end at 390px only. Right to left at other widths is the existing `e2e/right-to-left.spec.ts` (English text, forced `dir`).
- Glossary meanings don't print.
