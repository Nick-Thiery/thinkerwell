# Thinkerwell: how it uses AI (technical brief and model card)

21 December 2026. For funders, reviewers and partners. Every number here comes from the repository on that date. The simulation figures are from `docs/research/suggestions-evaluation.md`, made by `npm run suggestions:evaluate`. If this brief and the code ever disagree, the code is right and this brief is out of date.

## In one paragraph

Thinkerwell is a free social studies platform for refugee, displaced and under-served youth. Most of them are learning English, and they share tablets and laptops on unreliable internet. It uses AI in three places, each chosen to fit those conditions:

- **An adaptive tutor** that runs entirely on the device. It estimates each learner's skills with Bayesian knowledge tracing, the model behind intelligent tutoring systems, and suggests what to read and practise next. There are no accounts, no internet and no data leaving the device.
- **Natural recorded voices** in five languages (38 hours, from open-source speech models), so a learner can listen to every reading.
- **AI-drafted translations** of all 131 lessons into four Southeast Asian languages. They are checked automatically and flagged, string by string, for native speakers to review.

No language model or chatbot ever talks to a learner.

## 1. The adaptive tutor ("Suggestions")

**Why on the device.** Adaptive learning products usually need a login, a connection, and a company's server holding children's answers. Thinkerwell's learners have none of those to give, and their data is sensitive. So the model is about 4.5 kB of code (2 kB compressed) that runs offline, works out everything from the learner's own saved work each time, stores no profile and sends nothing anywhere.

**The model.** Each check question is tagged with one of four skills: key words, main ideas, using evidence, or applying ideas. Bayesian knowledge tracing estimates the chance that a learner has each skill:

- **Inputs:** their quick-check answers (right first time or not; one right first time with a hint open is left out, so asking for help never counts against a learner), the latest attempt at each section check, and an optional starting check, across all six courses.
- **Window:** the last 8 answers per skill, so an early bad run or someone else on the learner's tile washes out.
- **Minimum:** at least 4 answers before it says anything.
- **Parameters** (start, learn, slip, guess) come from the knowledge-tracing literature, with guess fixed at 1 in 3 because every question has three options. They are kept in one file with tests (`src/suggestions/rules.ts`).

**What learners see.** All of it is behind an educator's switch in Settings, which is off by default:

| Feature | What it does |
|---|---|
| Reading level | Suggests Simpler or Standard reading from the last 3 lessons' quick checks. Missed words make Simpler come a step sooner. |
| Worth another look | Names a skill the model thinks is tricky, reopens the lesson where it was missed, and suggests a lesson **in another course** that practises the same skill. |
| Explain it another way | A second explanation of each lesson's key idea, through a different everyday example. It appears after a quick check that wasn't right first time. Drafted with AI, checked against each lesson so it never repeats the lesson's own example, in five languages; educator review to come. |
| Give me a hint | Two hints for each of Exploring Our World's 48 quick-check questions, one per tap, each a bit more helpful and never the answer, then a way back to the reading that helps. Written ahead of time (drafted with AI, checked against each lesson, in five languages; educator review to come), so they work offline and nothing a child types goes anywhere. |
| My words | Glossary words a learner opened come back for review, spaced out (Leitner boxes: 1, 3, 7, 16 and 60 days), with the meaning in their own language where a native speaker wrote one. |
| Starting check | 8 short questions with nothing marked right or wrong. It suggests a reading level to begin with and never skips a lesson. |
| Teacher hints | At most two plain hints per learner, folded away, plus device-wide counts of how suggestions are used. |

Each suggestion explains itself in one sentence ("Why this suggestion?"). Each can be declined, and a declined one waits 3 lessons before coming back. None ever locks, hides or reorders anything.

**How well it works, on simulated learners.** Simulated learners follow knowledge tracing with a hidden "has the skill" state, so every suggestion can be scored. That tests the code and thresholds; it doesn't show that suggestions help real learners.

| | Precision | Recall | False alarm |
|---|---|---|---|
| Thinkerwell's model | 84% | 81% | 6% |
| Plain rule: fewer than half right of the last 4 | 90% | 59% | 3% |
| Plain rule: last answer wrong | 73% | 67% | 10% |

- The model catches about four in five moments when a learner hasn't got a skill (81%), against 59% and 67% for the two plain rules, with fewer false alarms than the second.
- It reaches 93% of learners who never got the skill by their sixth answer, against 75% for "fewer than half right of the last 4".
- When simulated learners break the model's assumptions (guessing more, slipping more, learning slower, all at once), recall stays at 62% or above and false alarms at 12% or below.
- Its weakest case is learners who learn much faster than assumed (precision 64%), which is what tuning to real learners is for.

**Tuning it to real learners.** `npm run suggestions:fit` refits the four parameters with expectation–maximisation (Baum–Welch), using work files an organisation chooses to export. It judges the result by 5-fold cross-validation by learner.

- On simulated data it recovers the true parameters to within about 0.03 from 50 learners.
- From about 20 learners, it predicts held-out answers almost as well as the true parameters do, and as well from 100.
- With only 4 learners it predicts worse than the starting values, so the tool refuses to fit below 20.

Tuning therefore waits for a pilot with enough learners and an organisation that agrees to it. It is the research track in `docs/content/PERSONALIZATION_SPEC.md`.

## 2. Natural voices in five languages

Learners reading in a second language can listen to every reading section, at both reading levels, with each sentence highlighted as it is read.

| Language | Model (open source) | Licence | Recordings | Audio |
|---|---|---|---|---|
| English | Kokoro-82M | Apache-2.0 | 599 | 6.9 h |
| Bahasa Indonesia | Meta MMS-TTS (`mms-tts-ind`) | CC BY-NC 4.0 | 599 | 9.3 h |
| Bahasa Melayu | Meta MMS-TTS (`mms-tts-zlm`) | CC BY-NC 4.0 | 599 | 8.5 h |
| Tiếng Việt | VieNeu-TTS v3 Turbo | Apache-2.0 | 599 | 6.3 h |
| ภาษาไทย | MakHam (Kokoro retrained for Thai) | Apache-2.0 | 599 | 7.2 h |

- **38.3 hours in all, 2,995 recordings.** They are made ahead of time on a computer, not on the learner's device, as 32 kbit/s MP3s.
- Each recording carries sentence timings and a fingerprint of the text it reads, so the app never plays a recording that no longer matches the lesson.
- Continuous integration fails if any lesson text changes without a new recording (`npm run check:audio`).
- Where a recording can't be had, the app uses a voice built into the device, and only one that runs on the device. Voices known to send text away are refused.

## 3. Translation with AI and people

- All 131 lessons, their section checks, the course text, the diagrams' words and the 1,927 interface strings are in Bahasa Indonesia, Bahasa Melayu, Tiếng Việt and ภาษาไทย. Every one was drafted by AI.
- **Automated checks** on every build: every string is present, every number kept, every glossary word in both reading levels, each language's register, Malaysian Malay never drifting into Indonesian, and any string whose English changed after it was translated.
- **For native speakers:** each translated string has a note with the English it came from, and a flag for review. Review spreadsheets for Indonesian and Malay are built from the same files.
- **Status:** native-speaker review is still to come. The translations are offered with that said, and no machine translation is presented as reviewed.

## 4. Privacy and safety by design

- **No accounts, no tracking, no analytics, nothing from other servers.** The only exception is a YouTube video the learner starts themselves.
- **Nothing a learner writes, says or answers ever leaves the device.** Online classes, for organisations that agree, send only progress: lessons and steps finished, check tries and active days. Never writing, answers, scores or recordings.
- **No language model talks to learners.** It would need the internet, send children's words away, fail offline, and say things no one has checked or translated. AI helps the team write, translate and record; people check its work.
- **Works offline after the first visit.** The whole site is cached: a first visit to the home page is 233.6 kB, and the full offline copy, with pictures and fonts, is about 1.6 MB compressed.
- **Accessible:** built to WCAG 2.2 AA, checked automatically (axe and focus rings) on every kind of page at phone and laptop sizes, and in right-to-left.
- **Tested:** over 10,000 unit tests, plus end-to-end tests, run on every change.

## 5. Model card: the learner model

| | |
|---|---|
| **Intended use** | Offer optional next steps (reading level, a lesson to look at again, words to practise) to one learner on a shared device, and short hints to their teacher. |
| **Not for** | Grading, ranking, placement, deciding who may open what, or any decision about a learner. It never locks content. It shows no score or level to learners or teachers. |
| **Inputs** | The learner's own saved answers on the device. Nothing about who they are, where they're from, their family, religion or ethnicity, ever. |
| **Output** | At most one suggestion at a time, with a one-line reason. It can always be declined. |
| **Known limits** | Parameters not yet tuned to these learners. Skill tags drafted with AI and accepted by the team, not yet validated statistically. Slow to notice a learner who learns much faster than assumed. On a shared tile, someone else's answers count until they wash out of the window. |
| **Fairness** | Learners reading in a second language may miss questions for language, not the skill. The reading-level and word features exist for that reason, and lessons are in five languages. Thresholds lean towards fewer, surer suggestions, because a wrong one costs a tap, not a chance. |
| **Evaluation** | Simulation study (above, regenerated on every change). Real-world evaluation starts with the first pilots, with what each organisation agrees to. |

## 6. Limits, stated plainly

- No learner has used the tutor yet, and there are no learning results. The first pilot begins in January 2027, with Suggestions turned on from its third week if the organisation agrees.
- The translations and the AI-drafted "another way" explanations and hints await native-speaker and educator review.
- The Indonesian and Malay voices are licensed for non-commercial use only. They must be replaced if Thinkerwell ever charges for anything.
- The starting check's questions aren't read aloud yet.

## 7. What comes next

1. **Pilot:** Suggestions on from week 3 of the first pilot, with the teacher's view of how they are used and the volunteers' observations.
2. **Tuning:** once a pilot has 20 or more learners and the organisation agrees, refit the parameters from work files it exports itself, and publish the before-and-after.
3. **Write-up:** "Knowledge tracing on shared, offline devices for displaced learners": the design, the simulation study and the pilot results, for an education or AI-for-social-good venue.
4. **Privacy-preserving learning across devices:** if organisations want the model to improve from many devices, only aggregated, noised counts per skill would leave a device (federated, with differential privacy). That needs every organisation's written agreement, and it is not built.

## Short versions for applications

**50 words.** Thinkerwell's adaptive tutor runs entirely on shared, offline devices. Bayesian knowledge tracing estimates each learner's skills across six courses and suggests what to read and practise, in five languages, with no accounts and no data leaving the device. In simulation it spots 81% of the moments a learner needs help, against 59% for a simple rule.

**150 words.** Adaptive learning usually needs logins, internet and a server holding children's data, which displaced learners can't give. Thinkerwell's tutor is 2 kB of compressed code that runs offline on shared tablets. Bayesian knowledge tracing, the model behind intelligent tutoring systems, estimates each learner's skills from their answers across six courses. It suggests a reading level, a lesson to look at again (even in another course), words to review with spaced repetition, and a second way to explain a lesson's key idea. Nothing leaves the device and no chatbot talks to children; every suggestion explains itself and can be declined. In a seeded simulation study it spots 81% of the moments a learner hasn't got a skill, against 59% for a simple rule. Open-source tools refit it to real learners once a pilot has enough of them. Thirty-eight hours of natural voices make every reading listenable in five languages.
