# The sample organisation dashboard

https://thinkerwell-sample.vercel.app, for showing organisations what their page looks like. Made-up data, no server, nothing saved. It lives on the `sample-dashboard` branch and is not meant to be merged: the Vercel project `thinkerwell-sample` clones this branch, runs `prep.mjs` (adds the quiz answers switch, which the live site does not have), builds the site, then runs `finish.mjs` (adds `sample.js`, the data).

The quiz switch is a preview for organisations. Building it for real would change CLAUDE.md rule 1, the Privacy page and what a learner is told before joining a class, and needs both founders' say-so.
