# Suggestions: how well the learner model works (simulation study)

Made by `npm run suggestions:evaluate` (`tools/suggestions/evaluate.ts`) on 2026-12-21. Seeded, so the numbers come out the same every time. Don't edit by hand.

**What this shows and what it doesn't.** The learners here are simulated: they follow Bayesian knowledge tracing, the model the app uses, with a hidden "has the skill" state we can check every answer against. That tests whether the app's code and thresholds pick out the right learners, how fast, and how much they get wrong when real learners don't match the model's assumptions. It doesn't show that suggestions help real learners. That takes a pilot, with what the organisation has agreed to.

Settings tested: the app's own `TRACING` (start 0.35, learn 0.12, slip 0.1, guess 0.33), the last 8 answers counted, at least 4 answers before any estimate, "getting there" under 0.5. 4,000 simulated learners per row, 12 answers each on one skill.

## 1. Does "Worth another look" pick out the learners who haven't got the skill yet?

Each answer from the fourth on is one moment when the app could suggest another look. **Precision**: of the moments it did, how many were from a learner who really hadn't got the skill. **Recall**: of the moments a learner hadn't got it, how many it caught. **False alarm**: of the moments a learner had it, how often it suggested a look anyway. Two simple rules a teacher might use are shown for comparison.

| Rule | Precision | Recall | False alarm | Learners who never got it, suggested by their 6th answer |
|---|---|---|---|---|
| The app (knowledge tracing) | 84% | 81% | 6% | 93% |
| Fewer than half right of the last 4 | 90% | 59% | 3% | 75% |
| Last answer wrong | 73% | 67% | 10% | 97% |

## 2. When real learners don't match the assumptions

Real learners won't follow the app's numbers exactly: questions may be easier to guess, careless slips commoner, learning faster or slower, more or fewer learners may know a skill already. Here the simulated learners follow other numbers while the app keeps its own, to see how its suggestions hold up before it is tuned with real data.

| Simulated learners | Precision | Recall | False alarm |
|---|---|---|---|
| Same as the app assumes | 85% | 80% | 5% |
| Guess more (0.45) | 83% | 63% | 5% |
| Guess less (0.25) | 84% | 90% | 7% |
| Slip more (0.2) | 72% | 79% | 12% |
| Slip less (0.05) | 88% | 81% | 4% |
| Learn faster (0.25 a question) | 64% | 80% | 6% |
| Learn slower (0.05 a question) | 93% | 81% | 5% |
| Fewer know it at first (0.15) | 85% | 81% | 8% |
| More know it at first (0.6) | 82% | 80% | 4% |
| All the harder cases at once | 84% | 62% | 10% |

## 3. Tuning it to real learners: how much data it takes

The research track (`docs/content/PERSONALIZATION_SPEC.md`, section 0) refits the four numbers to a pilot's own answers, with `npm run suggestions:fit`, on work files an organisation chooses to export. Here, learners follow other numbers than the app's (start 0.25, learn 0.08, slip 0.15, guess 0.28); the fit starts from the app's and has to find them. **Error** is the largest gap between a fitted number and the true one. The other columns judge each set of numbers on 2,000 other learners it never saw: **log loss** and **Brier score** measure how close the predicted chance of a right answer is to what happened (lower is better), and **AUC** how well it ranks right answers above wrong ones (0.5 is chance).

| Learners (4 skills × 12 answers each) | Error after fitting | Log loss: app / fitted | Brier: app / fitted | AUC: app / fitted |
|---|---|---|---|---|
| 4 | 0.24 | 0.610 / 0.617 | 0.211 / 0.215 | 0.727 / 0.698 |
| 20 | 0.07 | 0.610 / 0.599 | 0.211 / 0.206 | 0.727 / 0.727 |
| 50 | 0.02 | 0.610 / 0.598 | 0.211 / 0.206 | 0.727 / 0.727 |
| 100 | 0.02 | 0.610 / 0.597 | 0.211 / 0.205 | 0.727 / 0.727 |
| 300 | 0.03 | 0.610 / 0.597 | 0.211 / 0.205 | 0.727 / 0.727 |
| 1000 | 0.01 | 0.610 / 0.597 | 0.211 / 0.205 | 0.727 / 0.727 |

With the true numbers themselves: log loss 0.597, Brier 0.205, AUC 0.727: the best any set of numbers can do on these learners.

## 4. The reading-level suggestion

It looks at the last 3 finished lessons read at one level: 6 quick-check questions, right the first time or not. At Standard it suggests Simpler at 2 of 6 or fewer, or 3 or fewer when 3 or more of the learner's words came back "Not yet" in My words. At Simpler it offers Standard at 5 or more. These are exact chances, from the binomial distribution, for a learner who gets each question right with the chance shown.

| Chance of each answer being right | Suggest Simpler | Suggest Simpler, with missed words | Offer Standard (if reading Simpler) |
|---|---|---|---|
| 0.33 (guessing) | 69% | 90% | 2% |
| 0.4 | 54% | 82% | 4% |
| 0.5 | 34% | 66% | 11% |
| 0.6 | 18% | 46% | 23% |
| 0.7 | 7% | 26% | 42% |
| 0.85 | 1% | 5% | 78% |
| 0.95 | 0% | 0% | 97% |

## What to take from it

- Read the numbers above, not a summary of them: they are made again whenever the code or a threshold changes.
- A suggestion is never more than an offer. A wrong one costs a learner a tap on "No thanks", and the same one then waits 3 lessons (`HOLD_LESSONS`). That is why the thresholds lean towards fewer, surer suggestions.
- The parameters are a starting point from the knowledge-tracing literature. Section 3 shows how much real data it takes to tune them, which is why the research track waits for a pilot with an organisation that agrees to it.
