# Suggestions: on-device personalisation (design spec)

Status (22 December 2026): **parts 1 to 7 are built, behind the Settings switch (off by default)**, and part 8, "Give me a hint", since 22 December (`src/suggestions/`, tests beside each file). Nick's brief of 21 December: start now rather than after the pilots, and make it something that stands out for learners with few resources. The plan is section 0; sections 1 to 9 are the detailed design, updated where the plan changed them. Groundwork from before: the optional `skill` field on quick-check questions (Exploring Our World's 48 are tagged since #113; the section checks already had them) and the reading level saved per lesson (`LessonProgress.readLevel`).

Every rule in `CLAUDE.md` applies; where this spec seems to disagree, `CLAUDE.md` wins. In the interface the feature is called **Suggestions**; the code goes in `src/suggestions/`.

## 0. The plan (December 2026)

**The idea in one line:** an adaptive tutor that runs entirely on a shared, offline tablet, knows each learner's skills without an account, a server or a single byte leaving the device, and is built for learners who are still learning English.

Most adaptive learning products need a login, a connection and a company's server holding children's data. Thinkerwell's learners have none of those to give. That constraint is the design: everything below runs in a few kilobytes of code on the device, and every suggestion can be explained in one sentence.

| # | Part | What it does | Status |
|---|---|---|---|
| 1 | **Learner model** | Bayesian knowledge tracing, the technique behind intelligent tutoring systems, estimates each learner's four skills (words, main ideas, using evidence, applying) from every quick check and section check, in every course. | **Built** (`src/suggestions/`), no UI |
| 2 | **Reading level that adapts** | Suggests Simpler or Standard reading from how the last three lessons went (3.1). | **Built**, behind the Settings switch |
| 3 | **One skill, five courses** | A skill that was tricky in one course is practised in another: "using evidence" missed in Our World can be practised with Southeast Asia Through Time's real photos (`practiceFor`, 3.2). | **Built**: "Worth another look" on the learner Home, behind the switch. Its practice lessons count quick-check and section-check questions and span courses: the best lesson of each course first, so a course with every check tagged can't fill every slot |
| 4 | **My words** | For English learners: the glossary words a learner opened are kept on the device, come back for a short review (spaced repetition: a day later, then 1, 3, 7, 16 and 60 days as they are known), with the meaning in their own language where a native speaker has written one. | **Built** for every course's words, behind the switch (`wordsOpened` on the lesson, `words` on the learner: optional fields, no schema version). A course's lessons load only when the learner opened words in it. A word never reviewed counts as box 1, so box 1 means "Not yet" last time; with `WORDS_MISSED` (3) such words, Simpler reading is suggested a step sooner and Standard waits (`missedWords`, `readingSuggestion`) |
| 5 | **Teacher hints** | At most two plain hints per learner on the device's class page (3.3). Not on the online dashboards: sending them would change rule 1 and needs each organisation's agreement. | **Built**, behind the switch |
| 6 | **Explain it another way** | For each lesson's key idea, a second explanation (a comparison, an example from daily life), drafted with AI, checked by people, translated like the rest, and shipped offline. The model offers it when a skill is tricky. AI helps write; it never talks to a learner. | **Built**: `read.anotherWay` on each of Exploring Our World's 24 lessons (drafted with AI, checked against each lesson so it never reuses the lesson's own example, translated by AI into Indonesian, Malay, Vietnamese and Thai and flagged for native-speaker review), folded in lavender under the quick check once a question there wasn't right the first time, open when the learner came from "Worth another look" (`?another=1`), and in every teacher guide. Lessons 4 and 19 still need a local educator's reading |
| 7 | **Starting check** | An optional 8-minute check to start in the right place (section 2). | **Built** (`/start-check`, `StartingCheckPage.tsx`; questions in `content/start/check.json` and a full copy per translated language, translated by AI for review). Offered on the learner Home before the first finished lesson ("Skip for now" is remembered). No right or wrong shown; at the end, Simpler reading is suggested at 3 of 8 or fewer. Kept as `Learner.startingCheck`, an optional field: no new store, no database or work-file version (see 5). Not read aloud yet |
| 8 | **Give me a hint** | A learner stuck on a quick-check question can tap for a hint, then for another: two steps written ahead of time, each a bit more helpful, never the answer, then a way back to the part of the reading that helps. It does what a "tutor" chatbot is asked to do (lead, don't tell) with words people can check, offline, in every language. | **Built** (`src/suggestions/QuestionHints.tsx`; `hints` and `hintPart` on each of Exploring Our World's 48 choice questions, drafted with AI against each lesson, translated by AI and flagged for native-speaker review; `scripts/check_lesson.py` refuses a hint that says the right answer). Under the question until it is right, behind the Settings switch; every teacher guide lists them to give aloud. How many steps were opened is saved with the lesson (`hintsOpened`, optional). A question right the first time with a hint open is **left out** of the learner model and the reading-level rule: it doesn't show the skill is there without help, and asking for help is never counted against anyone. Every hint opened brings "Explain it another way" too. Section checks and the other courses have none yet |

**Research track (Nick).** The tracing parameters (`TRACING` in `src/suggestions/rules.ts`) start from the knowledge-tracing literature. Refitting them for these learners needs answers, which never leave the device today. Two honest routes, both only with the founders' say-so and an organisation's written agreement: an organisation exports its own devices' work files for a one-off fit, or devices share only aggregated, noised counts per skill (federated, with differential privacy). Either would change rule 1, so neither is built. Written up, it is a study of knowledge tracing on shared, offline devices for displaced learners.

**How it reaches learners.** Each part ships behind the Settings switch ("Show suggestions to learners", 5), off by default until the team has tried it, then on for an organisation that has agreed. Thresholds stay in `rules.ts` and change only with their tests. Nothing public calls a part built before it is released (9).

**Why no chatbot or large language model in front of learners.** It would need the internet and a server, send children's words away (rule 1), fail offline (rule 2), and say things no one has checked or translated (rule 7). Where AI helps, it helps the team write and translate, and people check its work (parts 6 and 8). The evidence points the same way: in a trial with nearly 1,000 secondary students, those who practised with an ordinary chatbot did 17% worse on the exam that followed than those with no AI, while a version limited to teacher-written hints avoided the harm but did no better than no AI (Bastani et al., PNAS, 2025).

## 1. Goal and non-goals

**Goal.** Help each learner spend their time where it helps most, using what they have already done on the device. "Personalised" here means four things, and only these:

- a suggested reading level (Standard or Simpler);
- "worth another look" suggestions tied to a skill;
- short hints for teachers on the class page;
- a suggested starting point and next lesson.

It should show that adaptivity can work for learners with few resources: on a shared, offline tablet, with no account and no data leaving the device.

**It will never:**

- lock, hide, reorder or skip a lesson, stage or check, or change anything without the learner choosing it;
- show a learner a score, level label ("below level", "weak"), percentage, ranking or comparison with others;
- send learner data anywhere, call an online AI service, or run a large language model;
- ask about a learner's journey, home country, family, religion or ethnicity, or guess any of them;
- use red, timers, streaks or nagging. One suggestion at a time, and a "No thanks" is respected.

## 2. Inputs

### What the device already stores (checked in `src/storage/types.ts`)

| Input | Where | Usable? |
|---|---|---|
| Reading level | `Learner.readingLevel`, else `settings.preferredReadingLevel` | Only the **latest** choice; the level used for each lesson is not stored. |
| Stages done, completion | `LessonProgress.stagesDone`, `completedAt` | Yes. |
| Quick-check answers | `LessonProgress.checkAnswers[i]`: `selected`, `correct`, `tries` | Yes. `correct` is the **latest** answer, so "right first time" is `correct && tries === 1`. Two choice questions per lesson. **No skill tag.** |
| Section-check answers | `SectionQuizRecord.best` and `.latest` (option per question id), `attempts` | Yes. Every question has a `skill` (`vocabulary`, `understand`, `evidence`, `apply`). Only the best and latest attempts are kept. |
| Writing, reflections | `LessonProgress` | Not used: free text is never scored. |
| Time per stage | **Not stored** (only `startedAt`, `updatedAt` per lesson) | No. Unreliable on a tablet left open, so time is not used. |
| Listen and Say it use | Not stored | No. |

Two small additions make these inputs usable:

1. **A skill on each quick-check choice question** (`read.checks[i].skill`, the same four values), added by Justin and checked by `scripts/check_lesson.py`. Indonesian lessons take the tags from the English.
2. **The reading level used**, saved on `LessonProgress` as optional `readLevel` when Read counts as done.

### The new input: an optional starting check

- **Who:** any chosen learner, offered once on their home page after they are added ("Find a good place to start"), and there to take or retake any time. Guests can take it; nothing is saved.
- **How long:** about 8 minutes, no timer. **8 questions**, 2 per skill, each with a short made-up `stimulus`, so it needs no lesson first. Written to `docs/content/QUIZ_SPEC.md`, aiming for the low end of its reading level.
- **Read aloud:** every stimulus, question and option, with Listen under Read's on-device voice rules (section checks don't have Listen today; reuse Read's `useListen`).
- **Skippable:** "Skip for now" on the offer, "Stop" on every question. A part-finished check saves nothing.
- **No right/wrong shown during it**, like the pilot's pre-check. At the end the learner sees suggestions, not a score.
- **Questions:** from the retired 16-question pre/post check (`content/pilot-check/`, kept as a template; `docs/research/MEASUREMENT_PLAN.md`): the 8 items that best showed who found the lessons easy or hard, rewritten on new examples. In `content/start/check.json`, Indonesian in `content/id/start/`.

## 3. What it changes

Ranked by value for cost. Every string below is a draft for `en.json` (with a note in `en.notes.json`) and `id.json`, reviewed like the rest of the Indonesian. Suggestion cards use the lavender "help" tone, never lemon (the continue card keeps the highlight) or a section colour.

### 3.1 Suggested reading level (highest value, low cost)

**Rule.** Look at the learner's last 3 finished lessons read at the same level (6 quick-check questions):

- reading **Standard**, right first time on 2 or fewer of 6 → suggest Simpler;
- reading **Simpler**, right first time on 5 or more of 6 → offer Standard;
- after a starting check, before any lesson is finished: 1 or fewer of the 4 `vocabulary` and `understand` questions right → suggest Simpler.

Two of 6 is about what guessing among three options gives, so it is a fair sign the reading got in the way. Shown at the start of Read, never in the middle of a part. After "No thanks", the same suggestion waits until 3 more lessons are finished.

**Worked examples.**
- Amina reads Standard. In Lessons 2–4 she was right first time on 2 of 6 quick-check questions. Next time she opens Read: suggest Simpler.
- Budi reads Simpler. Right first time on all 6 in Lessons 5–7: offer Standard.
- Sara gets 1 of 4 on words and main ideas in the starting check: her first lesson opens with the Simpler suggestion.

**What the learner sees.**
- Suggest Simpler: "Want to try Simpler reading? It has the same ideas in shorter sentences. You can switch back any time." Buttons: "Use Simpler reading" / "Keep Standard".
- Offer Standard: "You've been getting the quick checks right. Want to try Standard reading?" Buttons: "Try Standard" / "Stay with Simpler".
- "Why this suggestion?" (a disclosure): "Suggested because some quick-check questions in your last 3 lessons were tricky." / "…because you got the quick checks right in your last 3 lessons."

The level names come from the existing `levelStandard` / `levelSimpler` messages, so they read right in Indonesian too.

### 3.2 "Worth another look", by skill (high value, low cost)

**Rule.** When a skill's estimate (section 4) is **"getting there"**, suggest one review: the finished lesson where the learner most recently missed a question with that skill, linked to its quick check. One card at a time, on the learner home under Continue and on the section-check results (whose "Worth another look" list then starts with that lesson).

**Worked example.** Leila finished Lessons 1–9 and the History check. On `evidence` she was right first time on 2 of 5 quick-check questions and 1 of 3 in the check's latest attempt: 3 of 8, estimate (3+1)/(8+2) = 0.4, "getting there". Her most recent miss on `evidence` was in Lesson 6. Her home shows: "Worth another look: using evidence. Lesson 6 has a good example." Button: "Open Lesson 6". Why: "Suggested because a few 'Using evidence' questions were tricky, most recently in Lesson 6."

Each skill gets its own whole message ("Worth another look: using evidence."), not a skill name dropped into a sentence, because the name changes case and grammar inside a sentence in other languages. Copy never says "wrong", "weak" or "failed".

### 3.3 Teacher hints on the class page (medium value, low cost)

**Rule.** On `/educators/class`, each learner's row shows at most two short hints, first of: reading level (3.1), one skill (3.2), "Hasn't taken the starting check". No numbers, no colour coding, no sorting or filtering by hint. Because anyone on a shared device can open this page, hints sit in a **"Show suggestions" disclosure, closed by default**, and print only when open.

**Copy.** "Might find Simpler reading easier", "Ready to try Standard reading", "Could look again at: using evidence", "Hasn't taken the starting check". Each with "Why?": the same reason a learner sees, about the learner rather than "you" ("Some quick-check questions in Lessons 2–4 were tricky").

### 3.4 Suggested starting point and next lesson (lower value, higher risk)

The course builds in order, and a skill check can't tell which topics a learner already knows, so this stays modest.

**Rule.** The starting point is Lesson 1, or the lesson a teacher names; the starting check never skips lessons. "Continue" and "Up next" stay as today (course order, `findContinueTarget`). The one change: on the complete screen, if a skill is "getting there" and the next lesson's questions use it, offer a detour beside "Up next": "Before Lesson 7, want another look at Lesson 6?" with "Open Lesson 6".

Build this only if the pilot shows learners going on with a skill they hadn't got (see 8).

## 4. The model

**Per-skill knowledge tracing, with thresholds** (changed on 21 December 2026 from a smoothed count of right answers; `src/suggestions/knowledgeTracing.ts`). For each learner and each of the four skills:

- **Observations:** each quick-check choice question answered (right first time = 1, else 0); each section-check question in the latest attempt; later, each starting-check question. In every course.
- **Window:** only the 8 most recent observations per skill count, so old work and a slow start fade, and if someone else once used the tile it washes out.
- **Estimate:** Bayesian knowledge tracing (Corbett and Anderson, 1995). Starting from a chance of 0.35 that the learner has the skill, each answer updates it by Bayes' rule, allowing a 1-in-3 guess (every question has three options) and a 0.1 slip, then adds a 0.12 chance of learning from the question. Recent answers count more than old ones, which a plain count can't do. All four numbers are in `rules.ts`.
- **Bands:** fewer than 4 observations, "not enough yet" (no suggestion); under 0.5, "getting there"; 0.85 or more, "strong"; otherwise "on track". Bands are internal: nobody sees them, only the suggestions they lead to.

Estimates are **worked out from saved work each time, never stored**, like the journal and certificates: delete a learner's work and their estimates are gone.

**Why not an LLM.** (Section 0 says the same for learners; AI may still help the team write content.) A useful language model is hundreds of megabytes; the whole offline course is under 490 kB and runs on shared, low-end tablets. An online model would send children's work away (rule 1) and fail offline (rule 2). Its output can't be checked in advance, translated and reviewed by a native speaker (rule 7), or explained in one sentence. The rules above are a few kilobytes, testable line by line and the same on every device.

**Explaining a suggestion.** Each suggestion carries its reason as data (`{ kind, skill?, lessons[], source }`), and one message per reason turns it into "Suggested because…", naming lessons and skills, never a count of wrong answers. If a reason can't be said in plain words, the rule is too complicated.

## 5. Data and storage

- **`Learner.startingCheck?`** (changed from a new store on 21 December 2026): `{ first, latest, attempts }`, each attempt `{ answers: Record<questionId, number>, finishedAt }`. "First" is kept for a before-and-after comparison. An optional field on the learner, like `words` and `suggestions`, so no `DB_VERSION` bump, no migration and no new work-file version: an older Thinkerwell drops it when it loads a file, which loses nothing that matters, where a new version would have refused the whole file.
- **`Learner.suggestions?`**: dismissals and choices, `Record<suggestionKey, { response: 'took' | 'no-thanks', at, lessonsDoneAt }>`, so a "No thanks" lasts across devices.
- **`LessonProgress.readLevel?`**: from 2.
- **`DeviceSettings.suggestions?`**: an educator's on/off switch in Settings ("Show suggestions to learners"). Missing means off until the team has tried it on real devices (section 0); then decided again (see 8).
- **Schema:** unchanged (`DB_VERSION` 2); every new field is optional.
- **Deleting a learner:** the starting check goes with the learner record.
- **Work file:** the learner's optional `startingCheck`, `suggestions` and `words`, checked by hand in `workFile.ts`, version unchanged. Merge (`mergeWork.ts`, `mergeStartingCheck`): `first` is the earlier attempt, `latest` the later, `attempts` the larger count; per suggestion key, the later response wins. `docs/notes/device-transfer.md`.
- **Guests and look-around:** the starting check and suggestions live in memory only and are forgotten with the rest of guest memory (`src/lesson/guestMemory.ts`).

## 6. Measuring whether it helps

**Updated 14 November 2026.** This section used to rely on the consent form and the paper learning check. Both were removed from the site on 11 November 2026, and study data collection is paused for every device (`src/measurement/paused.ts`). So nothing below may be collected until it is agreed with the partner organisation and, if learner data would leave the device, rebuilt and approved by both founders (`CLAUDE.md`, rule 1).

- **Now, with no new data:** the class page and each educator's own notes (the session feedback sheet, `/educators/feedback-sheet`, on paper) are the only evidence. Compare, by session, what a teacher says about learners on devices with Suggestions on and off (the Settings switch). With about 20 learners this is descriptive, never "Suggestions raised scores".
- **Later, only if agreed:** lessons finished, active time and section-check results by code, and which suggestions were shown, taken or turned down. Each needs a new written agreement with the organisation (what, why, who sees it, how long it is kept) before any collection is switched on again. Nothing about what a learner wrote or said.
- **Without learner data:** add one question to the educator's feedback sheet ("Did any suggestion help or get in the way? What happened?"). That is staff feedback, not learner data.
- **The question bank:** the 16 pre/post check questions (`content/pilot-check/`) stay in the repository as a template. They are no longer on the site, so the starting check's items are rewritten from them and reviewed like any other lesson content.

## 7. Risks and how they're handled

| Risk | Handling |
|---|---|
| A wrong suggestion labels a learner | No labels are shown. Suggestions need 4+ observations, use only the last 8, are offers, and can point back up (3.1). |
| Discouragement | Positive suggestions too. One card at a time; "No thanks" holds for 3 lessons. No counts of wrong answers, no "behind", no red. |
| Shared devices | Per learner only; nothing saved for guests. Class hints closed by default. The 8-observation window limits damage when someone uses another's tile. |
| Read-aloud or teacher help changes answers | Fine: suggestions describe what works with the help the learner has, not ability. |
| Translation | Every string in `id.json`, reviewed by a native speaker. In Indonesian lessons "Simpler" is Simpler Indonesian, so copy says "Simpler reading". |
| Content changes | Answers to removed questions are ignored, as work files do for removed lessons. |
| Untested thresholds | All in one file (`src/suggestions/rules.ts`), with tests; set from pilot data before release. |
| Over-claiming | Section 9; nothing public mentions Suggestions until released. |

## 8. Build plan

Small PRs, each green on CI, with en.json, en.notes.json and id.json updated, and `CLAUDE.md` and `docs/PRODUCT.md` when a decision lands.

1. **Skill tags on quick checks.** *Groundwork done:* the optional `skill` on choice checks (schema, `check_lesson.py` rule: both choice questions tagged or neither, one of the four values, never on the think question; schema tests). *Still to do:* Justin writes the tags (about 48 questions), then a test that every lesson has both. Indonesian lessons take them from the English.
2. **The model, no UI.** *Done 21 December 2026*, with knowledge tracing (section 4) and cross-course practice (`practiceFor`). `src/suggestions/`: observations from progress and quiz attempts, estimates, bands, rules, reasons. (*Groundwork done:* `readLevel` is saved when Read first counts as done, once and never changed; it is also in the work file and its merge, with no new file version because it is an optional field. Lessons finished before this change have no `readLevel`, and the model must treat that as "not known".) Tests: unit tests for every worked example in this spec, the window, the thresholds' edges, and that nothing is stored.
3. **Reading-level suggestion.** *Done 21 December 2026* (`ReadingSuggestion.tsx`; the Settings switch is `settings.suggestions`, off when missing; answers in `Learner.suggestions`, keys `reading:simpler`, `reading:standard`). Card at the start of Read, `Learner.suggestions`, merge rule (no file version change yet: an optional field), Settings switch. Tests: component tests, e2e at 390/820/1280, axe and focus, `e2e/languages.spec.ts`, page tour stop, keyboard.
4. **Worth another look.** *Done 21 December 2026 on the learner home* (`LookAgainCard.tsx`, with a lesson in another course to practise in; the section-check results page is still to do). Learner home and section-check results. Tests: as above, plus the "no counts of wrong answers" copy check.
5. **Teacher hints.** *Done 21 December 2026* (`teacherHints.ts`, `TeacherHints.tsx`; shown only with the Settings switch on, like the learners' cards). Class page disclosure, closed by default. Tests: `classSummary.test.ts` hints, no sorting by hint, print only when open.
6. **Starting check.** *Done 21 December 2026*: content in five languages with a schema test (`startingCheck.test.ts`), the page in the lessons chunk (`/start-check`, a page-tour stop), the Home offer, `Learner.startingCheck` with its file check and merge rule, and its answers in the model (`observationsFrom`, source `starting-check`). *Still to do:* Listen on its questions.
7. **Detour on the complete screen** (3.4), only if the pilot supports it.

**Decide after the pilot:**
- Thresholds: what first-time quick-check accuracy looks like at Standard and Simpler in the pilot, and whether switching to Simpler helped those who did.
- Which 8 pre-check items to keep: the ones that best predicted quick-check results in the first lessons.
- Whether the starting check is worth 8 minutes of a session, or the quick checks alone are enough.
- Skills: keep the four quiz skills, or move to the measurement plan's seven tags.
- Whether HELP's staff want teacher hints, and whether hiding them by default is right.
- Whether Suggestions are on or off by default on a new device.
- Whether 3.4 is needed at all.
- Whether the consent form should cover suggestion events before a second pilot.

## 9. How to describe it in grant applications

Until a part is released to learners, say it as work in progress. What is true today (21 December 2026):

> We are building on-device personalisation into Thinkerwell. Its learner model, now built and tested, uses Bayesian knowledge tracing, a well-established technique from intelligent tutoring systems, to estimate each learner's skills from their answers across all five courses. It runs entirely on the learner's device, offline, on shared tablets and laptops, with no accounts and no learner data leaving the device. Next, it will suggest a reading level, offer a second look at tricky skills (including in another course), and help English learners remember new words. Suggestions never lock or hide anything; learners and teachers can always ignore them. We will tune it with the partner organisations in our pilots.

Call it "AI-powered" only together with what it is (an on-device learner model using knowledge tracing), never imply a chatbot, and never call a part built before it is.

Keep saying Thinkerwell is a student-led platform, not a registered charity.
