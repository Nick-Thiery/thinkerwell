# Vietnamese: offered while it is reviewed

Vietnamese (Tiếng Việt) is **fully translated by AI and not yet reviewed by anyone**: the interface, Our World (24 lessons, the four section checks, the course text and the 24 lesson pictures) and, since 11 November 2026, the three other courses: Digital World (17 lessons), Southeast Asia Through Time (12 lessons, its four section checks and 12 diagrams) and Art, Architecture and Society (20 lessons). **Since 11 November 2026 it is offered to everyone** (Nick's instruction): `ready: true` and `recordings: false` in `src/i18n/locales.ts`, so the language switch, Settings and the new-learner form list it, its words, lessons and font are in the offline copy, and nothing of it reaches a first visit in English (`e2e/build-output.spec.ts`; the walk is `e2e/vietnamese.spec.ts`). That makes it an exception to the no-machine-translation rule in the same way as Indonesian and Malay, **but unlike them nobody has yet checked any of it with a native speaker, and the three other courses were not back-translated**. Setting `ready: false` hides it again and nothing else needs to change.

To look at it on a development machine: `npm run dev`, then add `?locale=vi` to any address.

## Why it exists now

A possible pilot partner in Vietnam, and Malaysian and other partners later, make more languages likely. Doing the first full draft early means a native reviewer starts from a complete, consistent, checked draft instead of nothing, and the app is shown to cope with another language that needs extra letters (Vietnamese diacritics) before a partner depends on it.

## Where things live

Same layout as Indonesian (`docs/translation/README.md`):

| What | Vietnamese |
|---|---|
| Interface | `src/i18n/messages/vi.json` (plural messages have one form, `other`) |
| Our World: course, lessons, section checks, pictures | `content/vi/course.json`, `lessons/`, `quizzes/`, `visuals/` |
| The other courses | `content/courses/<course id>/vi/` (course.json, lessons/, quizzes/ and visuals/ where the course has them), laid over the English by `translatedContents` in each `src/courses/<id>/content.ts`; their terms in `docs/translation/vi/notes/courses/<course id>/TERMS.md` |
| Terms to decide first | `docs/translation/vi/KEY_TERMS.md` |
| The brief the AI translators and reviewers worked from | `docs/translation/vi/BRIEF.md` |
| Per-string notes: back-translation, flags, reviewer changes, the English each string was translated from | `docs/translation/vi/notes/*.json` (Our World and the interface: `ui.json`), `notes/courses/<course id>/*.json` (the other courses: `source` and `flag` only, no back-translations yet) |
| Review spreadsheet | `npm run review:export -- vi` writes `docs/translation/vi/review/thinkerwell-vi-review.xlsx` |
| Letters the site fonts lack | Be Vietnam Pro, loaded only while Vietnamese is shown: `docs/notes/languages.md`, "Vietnamese fonts" |
| Recordings (Listen) | all four courses, recorded 18 November 2026 with VieNeu-TTS v3 Turbo and again on 20 November 2026 with the voice Ngọc Huyền, not yet heard by a native speaker: `docs/notes/vietnamese-preview.md`, `docs/notes/recorded-audio.md` |

## How it was made (October 2026)

1. The terms that repeat across the course were chosen first (`KEY_TERMS.md`).
2. AI translators worked from the written brief, in slices (interface in six slices, lessons in groups of three), and flagged what they were unsure of (about 1,000 strings in all).
3. AI reviewers wrote an English back-translation of every string from the Vietnamese alone **before** reading the English, compared the two, fixed clear mistakes and flagged doubts. They found and fixed about 20 meaning errors (for example "grain" translated as "rice", the compass letter N meaning south in Vietnamese, a blue river that read as green, and "upload" where nothing is uploaded). Each string's back-translation is in its note as `back`; their changes and questions are in `note`, starting "Review:".
4. `scripts/check_translation.py vi` (house style, numbers and names kept, simpler text clearly simpler, key words in both texts, quick checks still clearly right, strings whose English changed since) reports 0 errors; `npm run check:i18n` passes.

None of this replaces a native speaker.

## The other three courses and the rest of the interface (11 November 2026)

- The three preview courses were translated in one pass by Claude in a single session, one lesson at a time, each checked with `sh scripts/py.sh scripts/check_translation.py --course <id> vi` (0 errors; the simpler text kept to 20 words a sentence; every glossary word in both texts; every number kept). **No AI back-translation or second AI reviewer has read them** (Our World's had both), so they are a weaker draft than Our World's: the native reviewer should expect to change more. Two harmless consistency warnings remain on purpose, where one English word has two senses ("commission": đặt làm for the verb in Art 11, đơn đặt hàng for the noun in Art 15; "monument": công trình đồ sộ for Angkor Wat in Art 8, tượng đài for Rodin's in Art 14).
- The interface file had fallen behind the English while Vietnamese waited: 322 strings were missing (the educator pages, the session guide, the contact form, the learning check, the session record, Settings' courses for offline use, the reviewers' page) and about 60 had gone stale. All are translated and `source` in `notes/ui.json` is current (`flag: true` on every string touched). "Pilot" wording was updated to the optional learning study where the English changed (Settings' "Share optional study data" is "Chia sẻ dữ liệu học tập tùy chọn").
- Terms new in this round are listed per course in `notes/courses/<course id>/TERMS.md`, made from each lesson's glossary words; every row is open for the reviewer. Where the English says "Indonesian and Malay" as the lesson languages, the Vietnamese says the same: it is true today.
- Reading the three courses' Vietnamese on a device: `npm run dev`, then open the course with `?locale=vi`. A **production build leaves these files out** (`hiddenCourseLanguages()` in `vite.config.ts`): a hidden language adds nothing to a course's download or to Settings' "Courses for offline use".

## What a native reviewer should do

1. Decide the words in `KEY_TERMS.md` first (a change there is applied across the course at once).
2. Review the flagged strings (`npm run review:export -- vi` puts them in a spreadsheet, flagged rows first). The lessons with the most flags are 4 (faiths), 19, 20, 21 (belonging, resources, trade) and 23, 24 (judging sources, young people in their communities).
3. Have a person from each faith that Lesson 4 names read it.
4. Check the interface on real phones set to Vietnamese: the browser menu names in the setup guide and Settings (Safari, Chrome, Edge, Android, Windows), the long labels in the header and tabs at 390px ("Dành cho nhà giáo dục", "Nhật ký của mình"), and the date format ("Thêm ngày {date}" must not read "ngày ngày").

## What was done to offer it, and what is still open

Done on 11 November 2026: `ready: true`; Settings' Listen voice has a Vietnamese entry and a "no Vietnamese voice" message (Lesson audio lists only languages that have recordings, so Vietnamese was not there until the recordings of 18 November); Credits lists Be Vietnam Pro and says the Vietnamese was drafted and back-checked by AI; the strings that named only Indonesian and Malay as lesson languages (the language help texts, For organisations, the teacher guide's plan note, the Listen voice steps) now name Vietnamese, in all four languages; the size budget was raised for it.

Still open:

- **A native reviewer.** Their changes applied; a decision on the open points in `KEY_TERMS.md`; then take the "AI draft" caveat out of the Credits line.
- **Recordings for Listen**: made for all four courses on 18 November 2026 (Nick's call, before anyone listened in full). A native reviewer should listen to a few parts of each course; a changed sentence is recorded again with `npm run audio:generate -- --lang vi` (and `-- --all-courses --lang vi`).
- **The information sheet** (`pages.infoSheet`, "in simple English, Bahasa Indonesia or Bahasa Melayu") still names two languages: the study's owners review that wording, so it was left alone.
- **The optional learning study** has no Vietnamese questions (`content/pilot-check/`); a Vietnamese learner sees them in English, marked `lang="en"`.
- **No local-language Watch videos** have been looked for in Vietnamese (`docs/notes/local-videos/vi.json` does not exist); every Vietnamese lesson has four steps.

## "Explain it another way" (21 December 2026)

Each Exploring Our World lesson has a new learner string, `read.anotherWay`: the key idea explained a second time, about 60 words (`docs/content/PERSONALIZATION_SPEC.md`, section 0, part 6). The English was drafted with AI and checked against each lesson. The translation was drafted by AI (Claude) in one pass, matching the lesson's glossary words and register, and checked with `scripts/check_translation.py` (0 errors). No native speaker or second AI pass has read it yet. Each one is flagged in that lesson's notes file (`read.anotherWay`, with its English as `source`). Learners see it only where an educator turned on Suggestions in Settings, and teachers see it in each teacher guide.

## "Give me a hint" (22 December 2026)

Each of Exploring Our World's 48 quick-check choice questions has two short hints, `read.checks.<n>.hints` (`docs/content/PERSONALIZATION_SPEC.md`, section 0, part 8). The first helps the learner think and the second narrows it down; **neither may give the answer away**, so a reviewer should read each pair with the question and its three options. The English was drafted with AI against each lesson. The translation was drafted by AI (Claude) in one pass, matching the lesson's glossary words and register. No native speaker or second AI pass has read it yet, and each hint is flagged in that lesson's notes file with its English as `source`. Learners see them only where an educator turned on Suggestions in Settings; every teacher guide lists them.
