# Khmer: the brief the AI translators and reviewers work from

Khmer was asked for by Children's Future International, a learning centre in Battambang, Cambodia (23 December 2026), and agreed by Justin and Nick. `KEY_TERMS.md` holds the house style and the words to use; read it first. `content/km/lessons/L01.json` is the worked example: match its voice.

**For**: youth about 10 to 17 on shared tablets and laptops. Some have had interrupted schooling and read slowly.

**Files.** Write the same keys as the Thai file of the same name (`content/th/...`), which holds only what is translated, from the **English** (`content/...`), never from the Thai. Interface: `src/i18n/messages/km.json`, every key of `en.json`, plurals with `other` only.

**Lessons.** Standard and simpler text are two different texts, the simpler clearly shorter. Everything read aloud is written so a voice can read it: no abbreviations or symbols. The options of a check stay as clearly right or wrong as in the English. Hints never give the answer. Add nothing, drop nothing, soften nothing.

**Pictures.** `content/km/visuals/L01.svg`: the English drawing with its `<text>` and `<desc>` translated, `<desc>` the lesson's `visual.alt`, labels about as short as the English. Put `Noto Sans Khmer` first in `font-family` only if a label needs it. Check with `node scripts/render_svg.js`.

**Notes.** `docs/translation/km/notes/<name>.json`: for each string you are unsure of, `{"flag": true, "note": "why, and what to check", "source": "<the English>"}`. A flag is where a native reviewer looks first.

**Check.** `sh scripts/py.sh scripts/check_translation.py km L01` (or `km quiz-history`, or `--course digital-world km DW01`). Fix every ERROR and read every WARN.

**Second pass.** A reviewer who has not seen the English back-translates every string (`back` in the notes), then compares, fixes meaning shifts and flags doubts. A native speaker's review comes after and replaces both.
