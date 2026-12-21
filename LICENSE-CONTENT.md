# Licences for Thinkerwell's content

**Draft for the founders to decide on (21 December 2026). Nothing here applies until Nick and Justin both agree and this file is merged.**

The code is under the MIT License (`LICENSE`). This file covers everything else in the repository.

## Thinkerwell's own content: CC BY 4.0

Thinkerwell's original lessons and course text are under the [Creative Commons Attribution 4.0 International licence](https://creativecommons.org/licenses/by/4.0/) (CC BY 4.0). That covers:

- the lessons, section checks and starting check (`content/`), with their translations;
- the original diagrams (`content/visuals/` and the original SVGs in `content/courses/*/visuals/`);
- the teacher guides' text;
- the documentation (`docs/`).

Anyone may share and adapt them, for any purpose, if they credit "Thinkerwell (thinkerwell.app)" and say what they changed. Organisations can then translate, print and adapt lessons for their own learners.

## Not under these licences

These files keep their own terms. Each is credited on the site's Credits page (`/credits`):

| What | Where | Terms |
|---|---|---|
| Photos, maps and artworks from museums and Wikimedia Commons | JPEGs in `content/courses/*/visuals/` | Each file's own licence (public domain, CC BY or CC BY-SA), as credited per picture |
| The UN Sustainable Development Goal icons | `public/images/sdg-*.png` | The United Nations' terms for the icons |
| Partner organisations' logos | `public/images/partner-*`, `docs/design-system/assets/partner-*` | The organisation's own; used with its permission, not licensed onward |
| Founders' photos | `public/images/*-park.jpg`, `public/images/nick-thiery.jpg` and their originals | All rights reserved |
| The Thinkerwell name, wordmark and mascot | `public/images/thinkerwell-mascot-*`, `docs/design-system/assets/` | Not licensed: they identify Thinkerwell. Adaptations must not look like official Thinkerwell material. |
| Fonts | `src/styles/fonts/`, Fontsource packages | SIL Open Font License 1.1 |
| Recorded voices in English, Vietnamese and Thai | `public/audio/en`, `vi`, `th` | Made with Apache-2.0 models (Kokoro-82M, VieNeu-TTS, MakHam); offered under CC BY 4.0 with the content |
| Recorded voices in Indonesian and Malay | `public/audio/id`, `ms` | Made with Meta's MMS-TTS, licensed CC BY-NC 4.0: **non-commercial use only** |
| Lesson videos | YouTube, embedded only when a learner starts one | Their publishers' own; nothing of them is in this repository |
| Third-party libraries | `node_modules`, `package.json` | Each package's own licence |

## For the founders: what to decide

1. **Code under MIT?** It is the most permissive common licence: anyone may reuse the code, including commercially, if they keep the notice. Funders that ask for open source (UNICEF's innovation fund, for example) accept it. The alternative is AGPL-3.0, which would force anyone who runs a changed copy as a website to publish their changes.
2. **Content under CC BY 4.0?** It lets organisations adapt and translate lessons freely, with credit. The alternative is CC BY-SA 4.0, which would make adaptations stay open too.
3. **The copyright holder.** "Thinkerwell contributors" until Thinkerwell is a registered organisation. Anyone who has contributed code or content should agree before this is merged.
