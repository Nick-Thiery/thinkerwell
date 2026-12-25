# Khmer: offered while it is reviewed

Khmer (ភាសាខ្មែរ) is **fully translated by AI and not yet reviewed by a native speaker**: the interface, Exploring Our World (24 lessons, four section checks, the starting check, the course text and the 24 lesson pictures) and the six other courses with their section checks and diagrams (East Asian History joined on 25 December 2026). It was asked for by Children's Future International, a learning centre in Battambang, Cambodia, and agreed by Justin and Nick on 24 December 2026. Like Indonesian, Malay, Vietnamese and Thai, it is an exception to the no-machine-translation rule (`docs/TRANSLATING.md`) while native-speaker review is in progress. Setting `ready: false` in `src/i18n/locales.ts` hides it again and nothing else needs to change.

**Say so when showing it to anyone**: it is a full draft that a Khmer speaker has not checked.

To look at it: the language switch, or `npm run dev` and `?locale=km` on any address.

## Where things live

| What | Khmer |
|---|---|
| Interface | `src/i18n/messages/km.json` (plural messages have one form, `other`) |
| Exploring Our World | `content/km/` (course.json, lessons/, quizzes/, start/, visuals/) |
| The other courses | `content/courses/<course id>/km/` |
| Terms and house style, decided first | `KEY_TERMS.md` (the ones marked "check" first) |
| The brief the translators worked from | `BRIEF.md` |
| Per-string notes: the English each string was translated from (`source`) and flags | `notes/*.json`, `notes/courses/<course id>/*.json`, `notes/ui.json` |
| Letters the site's fonts lack | Noto Sans Khmer, `src/i18n/fonts/khmer.css` |
| Recordings (Listen) | `docs/notes/recorded-audio.md`, "Khmer" |

## How it was made (24 December 2026)

1. The house style and about 400 terms were chosen (`KEY_TERMS.md`), and Lesson 1 was translated as the model.
2. Twenty-five AI translators (Claude Sonnet 5.6) worked in parallel, each on its own files, from the English, with `scripts/check_translation.py` run on every file.
3. Fourteen other AI readers (Claude Sonnet 5.6), none of whom had made the draft, compared every lesson and section check, and most of the interface, line by line with the English and corrected about 300 lines. The commonest serious mistake was "suggest" turned into "confirm". Most read the Khmer beside the English rather than alone first, so this was not a blind back-translation like Thai's: there is no `back` in the notes. The two halves of the ordinary pages (`pages` in the interface) had no second reader.
4. **East Asian History (25 December 2026)** was made the same way: eleven Claude Sonnet 5.6 translators, one for each unit, then six second readers who corrected about 160 lines. Because it is full of Chinese, Korean and Japanese names, their Khmer spellings were fixed first (`notes/courses/east-asian-history/TERMS.md`) and a script then checked them in every line. Five long sentences in its drawings were put on two lines to fit.
5. A native speaker's review comes next and replaces all of it. The flags are where to start.

## Checking it

```sh
sh scripts/py.sh scripts/check_translation.py km                         # Exploring Our World
sh scripts/py.sh scripts/check_translation.py --course digital-world km  # each other course
npm run check:i18n                                                       # the interface
```

Khmer has no spaces between words, so the checker counts words with khmer-nltk (`scripts/setup-python.sh` installs it; without it, five letters count as a word) and splits sentences at ។ and ?.

## Decisions a native speaker should make first

1. **Digits.** Arabic digits (12) as in the English, or Khmer digits (១២) as in many school books.
2. **The learner is អ្នក** everywhere. Is ប្អូន better on the youngest-facing screens?
3. **Words marked "check" in `KEY_TERMS.md`**, above all claim (ការអះអាង), surplus (អតិរេក), agency (សិទ្ធិអំណាចក្នុងការសម្រេចចិត្ត), belonging (អារម្មណ៍ជាផ្នែកមួយនៃក្រុម), and weather and climate (អាកាសធាតុប្រចាំថ្ងៃ, អាកាសធាតុ).
4. **Lesson 4**: each faith's name and wording, and whether រឿងកំណើត (origin account) sounds like a made-up story.
5. **The voice**: whether Listen's recordings are clear and pleasant enough for learners.
6. **Chinese, Korean and Japanese names** (`notes/courses/east-asian-history/TERMS.md`): whether each is the spelling a Khmer history book uses.
7. **Angkor and other places in Cambodia** in the art, geography and history courses.
