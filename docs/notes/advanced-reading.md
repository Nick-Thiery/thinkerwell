# The Advanced reading level

Started 2 January 2027 (Nirvan Anand, from the Advanced reading implementation guide). **Not available to learners yet**: no lesson has an Advanced text and no page offers the choice. This note says what the code already supports and what has to be true before the choice is shown.

## The rule

Standard stays the default and Simpler is unchanged. Advanced is one more, optional version of the same reading: the same parts, headings, key words, questions and tasks, with more evidence and a harder judgement to make. It says nothing about the learner.

- **A lesson has Advanced only when every part of its reading does**, in the language on screen (`hasAdvanced`, `src/content/readingLevels.ts`). The build refuses a lesson with it in only some parts, and one that is a copy of its Standard or Simpler text (`readSectionsSchema`).
- **Where there is none, the learner sees Standard, called Standard** (`levelShown`). Their choice is kept for lessons that have it (`chosenReadingLevel` beside `readingLevel` in the lesson player).
- **English is never passed off as a translation.** Every other string a translation leaves out falls back to the English; `advanced` does not (`NOT_INHERITED_KEYS` in `src/content/translation.ts` and `scripts/i18n/translatable.py`; keep the two in step). `npm run check:content` prints "Advanced: not translated yet" for such a lesson.
- `visibleSectionText` (`src/speech/sentences.ts`) is the one place that picks a part's text, for the page, Listen and print. It throws if asked for an Advanced text that isn't there.

## In the lesson file

`read.sections[i].advanced`, beside `text` and `simpler`, in `content/lessons/`, `content/courses/<id>/lessons/` and the same path in a translation. `scripts/check_lesson.py` also refuses an unfinished one ("TODO", square brackets), one where half or more of the longer sentences are copied from another level, and one without the lesson's key words. Length is a warning only (about 400 to 600 words, about 520 to 700 in Art, Architecture and Society). The grade is printed for information: a formula can't measure reasoning.

## Saved work

- `Learner.readingLevel`, `settings.preferredReadingLevel` and a lesson's `readLevel` may be `advanced`. Nothing stored changes shape, so there is no database migration on the device.
- A work file is version 2 only when it holds an Advanced level, else still version 1 (`docs/notes/device-transfer.md`).
- Suggestions never ask a learner who chose Advanced to change level.
- The paused study's `simpler_toggle` event still has only the two levels; Advanced is never reported.

## Online classes: change the database first

A learner's reading level is sent to their teacher. The live table `cv_learners` was made with a rule that allows only `standard` and `simpler`, and the server's own "create table if not exists" never changes it. Until it is changed, a learner at Advanced could not be saved, and their whole device's send would fail with them. In this order:

1. Release the code that accepts Advanced (no choice shown to learners).
2. **Nick runs `db/classes-advanced-reading.sql` once**, by hand. It only widens the rule, reads and changes no row, and can be run twice. The server never runs it.
3. Release the choice.

To withdraw Advanced, hide the choice and leave the database as it is: putting the old rule back fails, or breaks sends, while any learner's level is Advanced. `api/_lib/classes.test.ts` ("the Advanced reading level") tests the change on a database in use.

A new database made from `db/classes.sql` has the old rule too, so it also needs step 2. Folding the change into `db/classes.sql` would make the server change the live database by itself on its next start: Nick's call.

## Still to do before learners see it

- The choice itself (lesson, Settings, print), its words in six languages, and its tests.
- Lesson texts: English drafts are reviewed by a person first, then adapted into the other five languages.
- Listen's recordings: with none, Listen uses the device's voice. `tools/audio/` doesn't know about Advanced yet.
- The offline budgets (`docs/notes/slow-internet.md`).
