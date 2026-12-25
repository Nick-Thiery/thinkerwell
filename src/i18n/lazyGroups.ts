/**
 * Message groups that load with the pages that use them, not with the app.
 *
 * Every interface word still lives in en.json (and id.json and the rest:
 * CLAUDE.md rule 7, and check:i18n reads the files whole). But the app's
 * first chunk carries en.json, so a group only a lazily loaded page shows
 * would cost every first visit to the home page. The build leaves these
 * groups out of the browser's copy of the message files
 * (stripBuildOnlyMessages in vite.config.ts) and serves each one, in every
 * language, as `virtual:thinkerwell/messages/<group>` (lazyMessages there),
 * which the page's own code imports and puts under its pages with
 * `withWords` (./words.tsx). A preview course's group works the same way
 * (`messages` in src/content/courses.ts).
 *
 * In the dev server and in tests the app's messages still have them too.
 */
export const LAZY_MESSAGE_GROUPS = [
  // Thinkerwell's own videos' words: About, For educators and For organisations (src/pages/siteVideo/).
  'siteVideo',
  // The pilot day guide for staff (src/pages/educators/PilotDayPage.tsx): one printable page, in the Educators chunk.
  'pilotDay',
  // The session record and feedback sheet (src/pages/educators/FeedbackSheetPage.tsx), in the Educators chunk.
  'feedbackSheet',
  // About's "How our lessons work" card, its research and the video's heading (src/pages/AboutPage.tsx), in the Settings and About chunk.
  'aboutPage',
  // The reviewers' page for local-language Watch videos (src/courses/video-review/, /review/videos): built into assets/preview/, never precached.
  'videoReview',
  // Joining an online class, on the learner's Home (src/classes/ClassCard.tsx), loaded after the first paint.
  'classJoin',
  // The class views for teachers, organisations and Thinkerwell (src/courses/class-views/, /teach, /program, /admin):
  // built into assets/preview/class-views/, never precached.
  'classViews',
  // The contact form (src/pages/contact/ContactPage.tsx, /contact), in the Educators chunk.
  'contact',
  // Credits and sources (src/pages/CreditsPage.tsx, /credits), in the Educators chunk.
  'creditsPage',
  // For organisations (src/pages/OrganisationsPage.tsx, /organisations), in the Educators chunk.
  'organisationsPage',
  // Privacy & Child Safeguarding (src/pages/privacy/PrivacyPage.tsx, /privacy-and-safeguarding), in the Educators chunk.
  'privacy',
  // What every preview course's pages share (src/courses/kit/): the draft banner, the course choice, the switch page.
  // Built into assets/preview/ with that code, never precached.
  'previewCourse',
  // Suggestions (src/suggestions/): its cards, the Settings switch and the teachers' hints, all on lazily loaded pages.
  'suggestions',
] as const;

export type LazyMessageGroup = (typeof LAZY_MESSAGE_GROUPS)[number];

/** `import words from 'virtual:thinkerwell/messages/<group>'`: a lazily loaded group's words, by language code. */
export const LAZY_MESSAGES_PREFIX = 'virtual:thinkerwell/messages/';
/** The resolved id of that module (rolldown's convention for a virtual module). */
export const LAZY_MESSAGES_ID = '\0tw-messages:';
