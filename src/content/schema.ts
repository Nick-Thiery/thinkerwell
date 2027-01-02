/**
 * Zod schemas for content/course.json and content/lessons/*.json, matching the
 * files exactly as they are (docs/content/SPEC.md section 3). Objects are
 * strict: an unknown field is an error, so a content change that adds a field
 * must update this file too. The content test (content.test.ts) parses every
 * file with these schemas.
 */
import { z } from 'zod';
import { LOCALES, SOURCE_LOCALE } from '../i18n/locales.ts';
import { QUIZ_SKILLS } from './quizSkills.ts';
import { STAGES } from './stages.ts';

export const SECTION_IDS = ['history', 'geography', 'culture', 'civics'] as const;
export const sectionIdSchema = z.enum(SECTION_IDS);
export type SectionId = z.infer<typeof sectionIdSchema>;

const text = z.string().trim().min(1);
/** A stable URL slug: lowercase letters, digits and single hyphens. */
const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lowercase slug');

// ---------------------------------------------------------------- course.json

export const sectionSchema = z.strictObject({
  id: sectionIdSchema,
  number: z.number().int().positive(),
  title: text,
  question: text,
  description: text,
  /** Lesson numbers in this section, in order. */
  lessons: z.array(z.number().int().positive()).min(1),
});
export type Section = z.infer<typeof sectionSchema>;

export const courseFileSchema = z.strictObject({
  schemaVersion: z.literal(2),
  course: z.strictObject({
    title: text,
    description: text,
    totalLessons: z.number().int().positive(),
    estimatedHours: z.number().positive(),
  }),
  sections: z.array(sectionSchema).length(4),
  /** "How I practised" options for the Speak stage, shared by every lesson. */
  practiceOptions: z.array(text).min(2),
  /** The label shown on fictional evidence. */
  fictionLabel: text,
});
export type CourseFile = z.infer<typeof courseFileSchema>;

// -------------------------------------------------------------- evidence cards

export const MAP_LEGEND_COLORS = ['blue', 'green', 'brown', 'grey', 'yellow'] as const;

const itemsCardSchema = z.strictObject({
  type: z.literal('items'),
  title: text,
  items: z.array(text).min(1),
});

const timelineCardSchema = z.strictObject({
  type: z.literal('timeline'),
  title: text,
  events: z.array(z.strictObject({ year: text, text })).min(1),
});

const mapCardSchema = z.strictObject({
  type: z.literal('map'),
  title: text,
  locations: z.array(z.strictObject({ id: text, label: text, description: text })).min(1),
  legend: z.array(z.strictObject({ label: text, color: z.enum(MAP_LEGEND_COLORS) })),
});

const casesCardSchema = z.strictObject({
  type: z.literal('cases'),
  title: text,
  cases: z.array(z.strictObject({ name: text, body: text })).min(1),
});

const sourcesCardSchema = z.strictObject({
  type: z.literal('sources'),
  title: text,
  sources: z.array(z.strictObject({ caption: text, details: z.array(text).min(1) })).min(1),
});

const tableCardSchema = z
  .strictObject({
    type: z.literal('table'),
    title: text,
    columns: z.array(text).min(1),
    rows: z.array(z.array(text)).min(1),
  })
  .refine((card) => card.rows.every((row) => row.length === card.columns.length), {
    message: 'every table row must have one cell per column',
    path: ['rows'],
  });

export const evidenceCardSchema = z.discriminatedUnion('type', [
  itemsCardSchema,
  timelineCardSchema,
  mapCardSchema,
  casesCardSchema,
  sourcesCardSchema,
  tableCardSchema,
]);
export type EvidenceCard = z.infer<typeof evidenceCardSchema>;
export type EvidenceCardType = EvidenceCard['type'];

export const evidenceSchema = z
  .strictObject({
    fictional: z.boolean(),
    /** "Fictional example created for this lesson." when fictional, otherwise null. */
    label: text.nullable(),
    /** Optional short historical introduction, shown above the evidence. */
    context: text.optional(),
    question: text,
    cards: z.array(evidenceCardSchema).min(1),
  })
  .refine((e) => !e.fictional || e.label !== null, {
    message: 'fictional evidence needs its label',
    path: ['label'],
  });
export type Evidence = z.infer<typeof evidenceSchema>;

// ------------------------------------------------------------------------ read

export const readSectionSchema = z.strictObject({
  heading: text,
  /** Standard English. */
  text,
  /** Simpler English. */
  simpler: text,
  /** The Advanced reading (docs/notes/advanced-reading.md): optional, but in every part of a lesson or in none (readSectionsSchema). */
  advanced: text.optional(),
});
export type ReadSection = z.infer<typeof readSectionSchema>;

/** The same words, whatever their capitals and spacing. */
const sameWords = (a: string, b: string) => a.toLowerCase().replace(/\s+/g, ' ').trim() === b.toLowerCase().replace(/\s+/g, ' ').trim();

/** A reading's two or three parts. Advanced is all or nothing, and never another level's text under its name. */
const readSectionsSchema = z
  .array(readSectionSchema)
  .min(2)
  .max(3)
  .superRefine((sections, ctx) => {
    const some = sections.some((section) => section.advanced !== undefined);
    sections.forEach((section, index) => {
      const problem = (message: string) => ctx.addIssue({ code: 'custom', path: [index, 'advanced'], message });
      if (section.advanced === undefined) {
        if (some) problem('every part needs its Advanced reading, or none of them');
      } else if (sameWords(section.advanced, section.text)) problem('is a copy of the Standard text');
      else if (sameWords(section.advanced, section.simpler)) problem('is a copy of the Simpler text');
    });
  });

/** Every language a glossary meaning can be in: the listed languages other than English (src/i18n/locales.ts). */
// Not a language whose lessons are translated too (Indonesian): its learners
// read the key words, and their meanings, in their own language already.
export const GLOSSARY_MEANING_LOCALES = LOCALES.filter((locale) => locale.code !== SOURCE_LOCALE && !locale.content).map((locale) => locale.code) as [
  string,
  ...string[],
];

/** The longest short meaning a glossary word can carry in another language. */
export const GLOSSARY_MEANING_MAX = 120;

/**
 * A short meaning of a glossary word in a learner's own language, keyed by
 * language code ("fa-AF"). One line, written or checked by a native
 * speaker (docs/TRANSLATING.md); never machine translation.
 */
const glossaryMeaningSchema = z
  .string()
  .trim()
  .min(1)
  .max(GLOSSARY_MEANING_MAX, `a meaning in another language is at most ${GLOSSARY_MEANING_MAX} characters`)
  .refine((value) => !/[\n\r]/.test(value), 'a meaning in another language is one line');

export const glossaryEntrySchema = z.strictObject({
  word: text,
  /** Other forms of the word that should also be marked (plurals and so on). */
  forms: z.array(text).optional(),
  definition: text,
  example: text,
  /**
   * Optional: the word's meaning in other languages, shown under the English
   * definition when the learner's interface is in that language. The lesson
   * itself stays English. Keys are language codes from src/i18n/locales.ts
   * (not English).
   */
  translations: z.partialRecord(z.enum(GLOSSARY_MEANING_LOCALES), glossaryMeaningSchema).optional(),
});
export type GlossaryEntry = z.infer<typeof glossaryEntrySchema>;

export const choiceOptionSchema = z.strictObject({
  text,
  correct: z.boolean(),
  feedback: text,
});
export type ChoiceOptionData = z.infer<typeof choiceOptionSchema>;

export const choiceCheckSchema = z
  .strictObject({
    type: z.literal('choice'),
    /**
     * The skill the question tests, the same four as a section check's
     * (vocabulary, understand, evidence, apply). Optional until every lesson
     * is tagged; added by the content team, never by code. Not shown to
     * learners; the planned Suggestions read it (docs/content/PERSONALIZATION_SPEC.md).
     */
    skill: z.enum(QUIZ_SKILLS).optional(),
    question: text,
    options: z.array(choiceOptionSchema).length(3),
    /**
     * "Give me a hint" (PERSONALIZATION_SPEC.md, section 0, part 8): two
     * steps, each a bit more helpful, neither giving the answer away.
     * Written ahead of time by the content team, never made up on the
     * device. Shown only by Suggestions, one per tap, and in the teacher guide.
     */
    hints: z.array(text).length(2).optional(),
    /** The reading part (from 1) worth another look, offered after the last hint. */
    hintPart: z.number().int().min(1).max(3).optional(),
  })
  .refine((c) => (c.hints === undefined) === (c.hintPart === undefined), {
    message: 'hints and hintPart go together',
    path: ['hintPart'],
  })
  .refine((c) => c.options.filter((o) => o.correct).length === 1, {
    message: 'a choice check needs exactly one correct option',
    path: ['options'],
  });
export type ChoiceCheck = z.infer<typeof choiceCheckSchema>;

export const thinkCheckSchema = z.strictObject({
  type: z.literal('think'),
  question: text,
  placeholder: text,
  optional: z.boolean(),
});
export type ThinkCheck = z.infer<typeof thinkCheckSchema>;

export const quickCheckSchema = z.discriminatedUnion('type', [choiceCheckSchema, thinkCheckSchema]);
export type QuickCheck = z.infer<typeof quickCheckSchema>;

export const readSchema = z.strictObject({
  sections: readSectionsSchema,
  glossary: z.array(glossaryEntrySchema).min(1),
  checks: z.array(quickCheckSchema).min(1),
  /**
   * "Explain it another way" (PERSONALIZATION_SPEC.md, section 0, part 6): the
   * lesson's key idea explained a second time, through a comparison or an
   * everyday example the lesson doesn't use. Shown only by Suggestions, when
   * the lesson's quick check was tricky, and in the teacher guide.
   */
  anotherWay: z.string().min(1).optional(),
});
export type Read = z.infer<typeof readSchema>;

/**
 * A preview course's Read (Justin's briefs of 4 and 7 November 2026: "a Read
 * section does not need an activity"): the quick check may be left out, so
 * Read teaches through the reading alone. Our World's keeps at least one.
 */
export const previewReadSchema = readSchema.extend({
  checks: z.array(quickCheckSchema),
});

// ------------------------------------------------------------- other stages

export const writeSchema = z.strictObject({
  prompt: text,
  sentenceStarters: z.array(text).min(1),
  planningBoxes: z.array(text).min(1),
  selfCheck: z.array(text).min(1),
  /** Model answer; shown only after the learner has written something or asks. */
  example: text,
});
export type Write = z.infer<typeof writeSchema>;

/**
 * A preview course's Write: the planning boxes and the self-check may be left
 * out (Justin's briefs of 4 and 7 November 2026: no planning form and
 * checklist on every response). Our World's keep both.
 */
export const previewWriteSchema = writeSchema.extend({
  planningBoxes: z.array(text),
  selfCheck: z.array(text),
});

export const speakSchema = z.strictObject({
  partnerTask: text,
  independentTask: text,
});
export type Speak = z.infer<typeof speakSchema>;

export const replacementSuggestionSchema = z.strictObject({
  title: text,
  channel: text,
  youtubeUrl: z.url(),
  why: text,
  verify: z.boolean(),
});
export type ReplacementSuggestion = z.infer<typeof replacementSuggestionSchema>;

export const watchSchema = z.strictObject({
  /** YouTube video id; embedded from youtube-nocookie.com only after the learner taps play. */
  youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, 'must be an 11-character YouTube id'),
  title: text,
  channel: text,
  durationSeconds: z.number().int().positive().nullable(),
  why: text,
  beforeQuestion: text,
  afterQuestion: text,
  /** The written version ("Read instead"). */
  summary: text,
  keyPoints: z.array(text).min(1),
  /** A note for educators, or null. */
  contentNote: text.nullable(),
  /** For the team: a possible better video. Not shown to learners. */
  replacementSuggestion: replacementSuggestionSchema.nullable(),
});
/**
 * A lesson's Watch step. `localVideo` is never written in a lesson file (the
 * schema above is strict): src/content/localVideos.ts sets it when, for a
 * language with its own videos, a lesson's video is an approved local one
 * (content/<code>/videos.json), so the pages know the video, its title and
 * its channel are in the language on screen and not in English.
 */
export type Watch = z.infer<typeof watchSchema> & {
  localVideo?: true;
  /** For an approved local video that is part of a longer one: where the part starts and ends, in seconds. */
  startSeconds?: number;
  endSeconds?: number;
  /** For an approved local video: its publisher's channel on YouTube, for the credit. */
  channelUrl?: string;
};

export const reflectPromptSchema = z.strictObject({
  text,
  required: z.boolean(),
});
export type ReflectPrompt = z.infer<typeof reflectPromptSchema>;

export const reflectSchema = z.strictObject({
  prompts: z
    .array(reflectPromptSchema)
    .min(1)
    .refine((prompts) => prompts.some((p) => p.required), { message: 'one reflect prompt must be required' }),
  completionMessage: text,
});
export type Reflect = z.infer<typeof reflectSchema>;

export const visualSchema = z.strictObject({
  type: z.enum(['map', 'timeline', 'diagram', 'illustration']),
  /** For the team: what the picture should show. Not shown to learners. */
  description: text,
  /** Alt text for the picture once it exists. */
  alt: text,
  /**
   * The picture: a path to an SVG in content/visuals/, relative to content/
   * (for example "visuals/L10.svg"). Only a local path is allowed, never a
   * URL: a picture from another server would break the privacy and offline
   * rules (CLAUDE.md 1 and 2). getVisualUrl() turns it into the built file's URL.
   */
  src: z.string().regex(/^visuals\/[A-Za-z0-9_-]+\.svg$/, 'must be a path like "visuals/L10.svg" (an SVG in content/visuals/)'),
});
export type Visual = z.infer<typeof visualSchema>;
/** Course pictures may include captions and questions for close observation. */
export type CourseVisual = Omit<Visual, 'type'> & { type: Visual['type'] | 'photo'; caption?: string; lookClosely?: string };

export const sourceLinkSchema = z.strictObject({
  label: text,
  url: z.url(),
});
export type SourceLink = z.infer<typeof sourceLinkSchema>;

// ---------------------------------------------------------------------- lesson

/** A short question before the reading: choices to tap, or (without options) a line to write. */
export const warmUpSchema = z.strictObject({
  question: text,
  options: z.array(text).min(2).max(4).optional(),
});

export const lessonSchema = z.strictObject({
  /** Stable slug used in URLs: /lesson/:id/:stage. */
  id: slug,
  /** The Base44 id (l6, history-scale, ...). Old URLs redirect from it. */
  oldId: text,
  number: z.number().int().positive(),
  section: sectionIdSchema,
  title: text,
  essentialQuestion: text,
  learningGoal: text,
  /** [min, max] minutes; show as "About 30–50 min". */
  estimatedMinutes: z
    .tuple([z.number().int().positive(), z.number().int().positive()])
    .refine(([min, max]) => min <= max, { message: 'min must not be more than max' }),
  warmUp: warmUpSchema,
  evidence: evidenceSchema,
  read: readSchema,
  write: writeSchema,
  speak: speakSchema,
  watch: watchSchema,
  reflect: reflectSchema,
  visual: visualSchema.nullable(),
  sources: z.array(sourceLinkSchema),
  /**
   * Notes for teachers about sensitive topics in this lesson: what may be
   * hard or personal for learners, what never to ask, which video to
   * preview. The educator pages show them first, marked. Can be empty.
   */
  sensitiveNotes: z.array(text),
  /** Every other note for teachers: local examples to swap in, teaching tips. */
  educatorNotes: z.array(text),
  /** For reviewers: what changed from Base44. Not shown to learners. */
  changes: z.array(text),
});
export type Lesson = Omit<z.infer<typeof lessonSchema>, 'watch'> & { watch: Watch };

// ------------------------------------------------------------------ any course
//
// Our World's types above are the narrowest (its four section ids, a Base44
// id on every lesson). Pages that show any course's lessons (the lesson
// player, its print view and teacher guide) use these instead; an Our World
// lesson or section is one too. src/content/courses.ts lists the courses.

/** A section of any course. */
export type CourseSection = Omit<Section, 'id'> & { id: string };
/**
 * A lesson of any course: a preview course's have no Base44 id and sections
 * of their own. Digital World's may have an activity. Southeast Asia Through
 * Time's have a second picture, captions under both, and no Watch step
 * (`watch: null`) until a video is approved.
 */
export type CourseLesson = Omit<Lesson, 'oldId' | 'section' | 'watch' | 'visual' | 'warmUp'> & {
  /** A preview course's lesson may begin straight with the reading (no warm-up), and have no quick check (read.checks empty). */
  warmUp?: Lesson['warmUp'];
  oldId: string | null;
  section: string;
  watch: Watch | null;
  visual: CourseVisual | null;
  secondVisual?: CourseSecondVisual;
  activity?: Activity;
};
/** A comparison picture may include a question for close observation. */
export type CourseSecondVisual = Omit<SecondVisual, 'lookClosely'> & { lookClosely?: string };
/** Any course's course.json. */
export type AnyCourseFile = Omit<CourseFile, 'sections'> & { sections: CourseSection[] };

// ------------------------------------------------------------------ activities
//
// A Digital World lesson can have one hands-on activity
// (docs/content/DIGITAL_WORLD_SPEC.md section 5.2), with fields every
// activity has and fields of its own type. src/courses/digital-world/
// activities/ has a player for each type. `saves`, `offline` and the
// train-model and compare-results notes are for the team and never shown.
// Cross-checks the schema can't make (a round's expected results, a
// suggested group that exists) are in ./activityChecks.ts.

/** Where an activity sits: Read, after the evidence; or Write, before the writing task. */
export const ACTIVITY_PLACEMENTS = ['after-evidence', 'before-prompt'] as const;
export type ActivityPlacement = (typeof ACTIVITY_PLACEMENTS)[number];

const activityBase = {
  stage: z.enum(STAGES),
  placement: z.enum(ACTIVITY_PLACEMENTS),
  /** Learner-facing. */
  title: text,
  instructions: text,
  /**
   * An optional extension (Justin's brief of 4 November 2026): folded away
   * under "Try it yourself", outside what the lesson needs, for anyone who
   * wants more practice. The reading teaches the idea without it.
   */
  extension: z.boolean().optional(),
  /** For the team: what is saved with the learner's lesson work. Not shown. */
  saves: text,
  /** For the team: how it works with no network. Not shown. */
  offline: text,
};

const idLabelSchema = z.strictObject({ id: slug, label: text });

const oneCorrect = (options: readonly { correct: boolean }[]) => options.filter((option) => option.correct).length === 1;

/** A choice question inside an activity, written like a quick check: one right option, feedback on each. */
export const activityQuestionSchema = z
  .strictObject({
    question: text,
    options: z.array(choiceOptionSchema).min(2).max(4),
  })
  .refine((q) => oneCorrect(q.options), { message: 'a question needs exactly one correct option', path: ['options'] });
export type ActivityQuestion = z.infer<typeof activityQuestionSchema>;

/** `sort`: put each item in a group. No score; each item's feedback says what most people would say and why. */
export const sortActivitySchema = z.strictObject({
  type: z.literal('sort'),
  ...activityBase,
  groups: z.array(idLabelSchema).min(2).max(4),
  items: z
    .array(
      z.strictObject({
        id: slug,
        text,
        /** The group most people would choose (a group id; a "hard to say" group is one too). */
        suggested: slug,
        feedback: text,
      }),
    )
    .min(2),
});

const leafCardSchema = z.strictObject({
  id: slug,
  description: text,
  /** The label the gardener gives it: a label id. */
  gardenerSays: slug,
  /** One number from 0 to 10 per feature, in the features' order. */
  features: z.array(z.number().min(0).max(10)).min(1),
});

const trainRoundSchema = z.strictObject({
  id: slug,
  title: text,
  /** Example ids added this round (the earlier rounds' stay). */
  addExamples: z.array(slug),
  /** Test leaf ids the model guesses this round. */
  test: z.array(slug).min(1),
  /** What the model gets with every example labelled like the gardener (checked in ./activityChecks.ts). */
  expectedIfLabelledLikeTheGardener: z.strictObject({
    right: z.number().int().min(0),
    of: z.number().int().positive(),
    wrong: z.array(slug),
  }),
  debrief: text,
});

/** `train-model` (Lesson 2): teach a nearest-neighbour model with leaf cards, round by round (spec section 6). */
export const trainModelActivitySchema = z.strictObject({
  type: z.literal('train-model'),
  ...activityBase,
  labels: z.array(idLabelSchema).length(2),
  method: z.literal('nearest-neighbour'),
  k: z.literal(1),
  features: z.array(z.strictObject({ id: slug, label: text, scale: text })).min(1),
  examples: z.array(leafCardSchema).min(1),
  tests: z.array(leafCardSchema).min(1),
  rounds: z.array(trainRoundSchema).min(1),
  /** For the team: what free play allows. Not shown. */
  freePlay: text,
  /** For the team: how a guess is explained. Not shown. */
  explainGuess: text,
});

/** `compare-results` (Lesson 3): find the group a tool gets wrong most often, then say whose examples were missing. */
export const compareResultsActivitySchema = z.strictObject({
  type: z.literal('compare-results'),
  ...activityBase,
  /** What the numbers count ("Words typed correctly"). */
  measure: text,
  groups: z
    .array(z.strictObject({ id: slug, label: text, right: z.number().int().min(0), of: z.number().int().positive() }))
    .min(2),
  /** The group with the most mistakes. */
  mostMistakes: slug,
  /** Shown once a group has been tapped (any group). */
  afterTap: activityQuestionSchema,
  /** For the team: an optional extension. Not shown. */
  extension: text.optional(),
});

/** `check-claim` (Lesson 5): a made-up post, sources to open in any order, then a question that is never locked. */
export const checkClaimActivitySchema = z.strictObject({
  type: z.literal('check-claim'),
  ...activityBase,
  claim: z.strictObject({ from: text, text }),
  /** The questions to ask first. */
  askFirst: z.array(text).min(1),
  sources: z.array(z.strictObject({ id: slug, name: text, who: text, says: text })).min(1),
  question: activityQuestionSchema,
});

/** `spot-signs` (Lesson 6): tap the warning signs in made-up messages. No score; "Show all signs" is always there. */
export const spotSignsActivitySchema = z.strictObject({
  type: z.literal('spot-signs'),
  ...activityBase,
  signs: z.array(idLabelSchema).min(1),
  /** Shown for a part that isn't a warning sign. */
  notASign: text,
  messages: z
    .array(
      z.strictObject({
        id: slug,
        from: text,
        parts: z
          .array(
            z.strictObject({
              text,
              /** A sign id, or null for a part that isn't a sign. */
              sign: slug.nullable(),
              /** Why it is a sign (every sign part has one). */
              feedback: text.optional(),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});

/** `ask-tool` (Lesson 8): a labelled pretend tool with pre-written answers. Never a real AI model (spec 5.6). */
export const askToolActivitySchema = z.strictObject({
  type: z.literal('ask-tool'),
  ...activityBase,
  /** Always shown: it says the tool is pretend. */
  toolLabel: text,
  improve: z
    .strictObject({
      start: z.strictObject({ prompt: text, answer: text }),
      question: text,
      options: z.array(z.strictObject({ prompt: text, answer: text, correct: z.boolean(), feedback: text })).min(2).max(4),
    })
    .refine((improve) => oneCorrect(improve.options), { message: 'a question needs exactly one correct option', path: ['options'] }),
  check: z
    .strictObject({
      prompt: text,
      /** An answer that sounds sure but is wrong. */
      answer: text,
      trustedSource: z.strictObject({ name: text, says: text }),
      question: text,
      options: z.array(choiceOptionSchema).min(2).max(4),
    })
    .refine((check) => oneCorrect(check.options), { message: 'a question needs exactly one correct option', path: ['options'] }),
});

/** `chart-check` (Lesson 9): the same numbers drawn on two scales, every bar's number written on it. */
export const chartCheckActivitySchema = z.strictObject({
  type: z.literal('chart-check'),
  ...activityBase,
  measure: text,
  bars: z.array(z.strictObject({ label: text, value: z.number() })).min(1),
  views: z
    .array(z.strictObject({ id: slug, label: text, axisStart: z.number(), axisEnd: z.number(), note: text }))
    .min(1),
  question: activityQuestionSchema,
});

/** `design-plan` (Lesson 11): plan an AI helper in steps, in the Write stage; any step can be changed again. */
export const designPlanActivitySchema = z.strictObject({
  type: z.literal('design-plan'),
  ...activityBase,
  problems: z
    .array(
      z.strictObject({
        id: slug,
        text,
        /** The learner writes this problem themselves. */
        own: z.literal(true).optional(),
      }),
    )
    .min(1),
  steps: z
    .array(
      z.strictObject({
        id: slug,
        title: text,
        kind: z.enum(['text', 'choice']),
        prompt: text,
        /** A sentence starter for a text step. */
        starter: text.optional(),
        /** A choice step's options: a design choice, so each has feedback and none is wrong. */
        options: z.array(z.strictObject({ text, feedback: text })).min(2).optional(),
        /** Questions to choose from (the feedback step). */
        questions: z.array(text).min(1).optional(),
      }),
    )
    .min(1),
});

export const activitySchema = z.discriminatedUnion('type', [
  sortActivitySchema,
  trainModelActivitySchema,
  compareResultsActivitySchema,
  checkClaimActivitySchema,
  spotSignsActivitySchema,
  askToolActivitySchema,
  chartCheckActivitySchema,
  designPlanActivitySchema,
]);
export type Activity = z.infer<typeof activitySchema>;
export type ActivityType = Activity['type'];
export type SortActivity = z.infer<typeof sortActivitySchema>;
export type TrainModelActivity = z.infer<typeof trainModelActivitySchema>;
export type CompareResultsActivity = z.infer<typeof compareResultsActivitySchema>;
export type CheckClaimActivity = z.infer<typeof checkClaimActivitySchema>;
export type SpotSignsActivity = z.infer<typeof spotSignsActivitySchema>;
export type AskToolActivity = z.infer<typeof askToolActivitySchema>;
export type ChartCheckActivity = z.infer<typeof chartCheckActivitySchema>;
export type DesignPlanActivity = z.infer<typeof designPlanActivitySchema>;
export type LeafCardData = z.infer<typeof leafCardSchema>;

// --------------------------------------------------------------- Digital World
//
// content/courses/digital-world/ (docs/content/DIGITAL_WORLD_SPEC.md): a
// preview course (src/content/courses.ts). Its lessons have every field an
// Our World lesson has, with no Base44 id, its own four sections and an
// optional activity.

export const DIGITAL_WORLD_SECTION_IDS = ['thinking-machines', 'who-builds-ai', 'ai-in-daily-life', 'truth-and-power'] as const;
export type DigitalWorldSectionId = (typeof DIGITAL_WORLD_SECTION_IDS)[number];

export const digitalWorldSectionSchema = sectionSchema.extend({ id: z.enum(DIGITAL_WORLD_SECTION_IDS) });
export type DigitalWorldSection = z.infer<typeof digitalWorldSectionSchema>;

export const digitalWorldCourseFileSchema = courseFileSchema.extend({
  sections: z.array(digitalWorldSectionSchema).length(4),
});
export type DigitalWorldCourseFile = z.infer<typeof digitalWorldCourseFileSchema>;

export const digitalWorldLessonSchema = lessonSchema.extend({
  /** No Base44 original. */
  oldId: z.null(),
  section: z.enum(DIGITAL_WORLD_SECTION_IDS),
  /** May begin straight with the reading. */
  warmUp: warmUpSchema.optional(),
  /** The quick check may be left out. */
  read: previewReadSchema,
  /** The planning boxes and self-check may be left out. */
  write: previewWriteSchema,
  activity: activitySchema.optional(),
});
export type DigitalWorldLesson = z.infer<typeof digitalWorldLessonSchema>;

// ------------------------------------------------ Southeast Asian History
//
// Keep the original course slug, twelve lesson IDs and four section URLs.
// The survey places the original pairs of pictures alongside single maps,
// diagrams and historical sources. Its lesson schema uses geographyPictureSchema.
export const SOUTHEAST_ASIA_SECTION_IDS = ['evidence-and-connections', 'sea-routes-and-states', 'mainland-and-island-kingdoms', 'ports-faiths-and-merchants', 'trade-and-power', 'conquest-and-reform', 'colonial-economies', 'national-movements', 'war-and-independence', 'regional-conflicts', 'politics-and-recovery', 'memory-and-shared-histories'] as const;
export type SoutheastAsiaSectionId = (typeof SOUTHEAST_ASIA_SECTION_IDS)[number];

export const southeastAsiaSectionSchema = sectionSchema.extend({ id: z.enum(SOUTHEAST_ASIA_SECTION_IDS) });

export const southeastAsiaCourseFileSchema = courseFileSchema.extend({
  sections: z.array(southeastAsiaSectionSchema).length(12),
});
export type SoutheastAsiaCourseFile = z.infer<typeof southeastAsiaCourseFileSchema>;

/** Where a real picture came from, shown under it and on Credits (CC BY and CC BY-SA need all of it). */
export const pictureCreditSchema = z.strictObject({
  /** The work's own title, or a short description of it. */
  title: text,
  /** Who made it (the photographer, the mapmaker), as the file page gives it. */
  creator: text,
  /** When it was made ("2013", "1604"), as the file page gives it. */
  created: text,
  /** The museum or archive that holds the original, or null. */
  institution: text.nullable(),
  /** The file's page on Wikimedia Commons (or another source). */
  sourceUrl: z.url(),
  /** The licence's short name ("CC BY-SA 3.0", "Public domain"). */
  licence: text,
  /** The licence's text, or null for the public domain. */
  licenceUrl: z.url().nullable(),
  /** What Thinkerwell changed: resized, cropped, converted. */
  changes: text,
});
export type PictureCredit = z.infer<typeof pictureCreditSchema>;

/** A picture with its caption and a question to look closely with. */
export const captionedVisualSchema = visualSchema.extend({
  /** Under the picture: what it is, when it was made, and what it can't show. */
  caption: text,
  /** A question that sends the learner back into the picture. */
  lookClosely: text,
});

/** The second picture: a photo (a JPEG in visuals/) with its credit, or a second original diagram (an SVG). */
export const secondVisualSchema = captionedVisualSchema.extend({
  type: z.enum(['map', 'timeline', 'diagram', 'illustration', 'photo']),
  src: z
    .string()
    .regex(/^visuals\/[A-Za-z0-9_-]+\.(svg|jpg)$/, 'must be a path like "visuals/SAT01-photo.jpg" (a picture in the course\'s visuals/)'),
  /** For a real picture, where it came from and its licence; null for a Thinkerwell diagram. */
  credit: pictureCreditSchema.nullable(),
});
export type SecondVisual = z.infer<typeof secondVisualSchema>;

// ------------------------------------------- Art, Architecture and Society
//
// content/courses/art-architecture-society/: a preview course
// (src/content/courses.ts), Justin's brief of 4 November 2026, expanded on
// 7 November. Twenty lessons in four sections of five, each teaching through
// two real works: two genuine, credited images (museum photographs,
// digitised artworks, licensed architectural photographs), the first with
// the evidence and the second after the last reading part. Read teaches;
// it asks nothing (no warm-up, no quick check). No Watch step until a person
// has screened and approved a video.

export const ART_SECTION_IDS = ['objects-making-power', 'buildings-belief-places', 'stories-lives-memory', 'museums-heritage-connections'] as const;
export type ArtSectionId = (typeof ART_SECTION_IDS)[number];

export const artSectionSchema = sectionSchema.extend({ id: z.enum(ART_SECTION_IDS) });

export const artCourseFileSchema = courseFileSchema.extend({
  sections: z.array(artSectionSchema).length(4),
});
export type ArtCourseFile = z.infer<typeof artCourseFileSchema>;

/** A real image of a work: a JPEG in the course's visuals/, with its caption and credit (the work's record and the image's rights). */
export const artPictureSchema = visualSchema.extend({
  type: z.literal('photo'),
  src: z.string().regex(/^visuals\/[A-Za-z0-9_-]+\.jpg$/, 'must be a path like "visuals/AAS-01-A.jpg" (a JPEG in the course\'s visuals/)'),
  /** Under the picture: what the work is, who made it (where known), when, and where it is now. */
  caption: text,
  /** Read asks nothing, so there is no "Look closely" question. */
  lookClosely: text.optional(),
  credit: pictureCreditSchema,
});
export type ArtPicture = z.infer<typeof artPictureSchema>;

export const artLessonSchema = lessonSchema.extend({
  /** No Base44 original. */
  oldId: z.null(),
  section: z.enum(ART_SECTION_IDS),
  /** Read teaches through the reading and the two works: no warm-up. */
  warmUp: warmUpSchema.optional(),
  read: previewReadSchema,
  write: previewWriteSchema,
  /** No Watch step until a person has screened and approved a video. */
  watch: watchSchema.nullable(),
  visual: artPictureSchema,
  secondVisual: artPictureSchema,
});
export type ArtLesson = z.infer<typeof artLessonSchema>;

// --------------------------------------------- World Geography: People and Places
//
// content/courses/world-geography/: a preview course (src/content/courses.ts),
// Twelve units with two local visuals per lesson. Original lesson URLs are stable.
export const WORLD_GEOGRAPHY_SECTION_IDS = [
  'explaining-places',
  'plates-and-hazards',
  'rivers-and-coasts',
  'land-water-climate',
  'ecosystems-and-conservation',
  'population-movement-cities',
  'migration-and-borders',
  'urban-life',
  'food-and-water',
  'development-and-inequality',
  'resources-global-connections',
  'climate-and-planning',
] as const;
export type WorldGeographySectionId = (typeof WORLD_GEOGRAPHY_SECTION_IDS)[number];

export const worldGeographySectionSchema = sectionSchema.extend({ id: z.enum(WORLD_GEOGRAPHY_SECTION_IDS) });

export const worldGeographyCourseFileSchema = courseFileSchema.extend({
  sections: z.array(worldGeographySectionSchema).length(WORLD_GEOGRAPHY_SECTION_IDS.length),
});
export type WorldGeographyCourseFile = z.infer<typeof worldGeographyCourseFileSchema>;

/** A real photo, map or satellite image: a JPEG in the course's visuals/, with its caption and full credit. */
const geographyPhotoSchema = visualSchema.extend({
  type: z.enum(['map', 'photo']),
  src: z.string().regex(/^visuals\/[A-Za-z0-9_-]+\.jpg$/, 'must be a path like "visuals/WG-01-A.jpg" (a JPEG in the course\'s visuals/)'),
  caption: text,
  lookClosely: text.optional(),
  credit: pictureCreditSchema,
});

/** An original Thinkerwell diagram: an SVG in the course's visuals/, with its caption and no credit. */
const geographyDiagramSchema = visualSchema.extend({
  caption: text,
  lookClosely: text.optional(),
  credit: z.null(),
});

/** Either picture of a lesson: a real, credited image or an original diagram. */
export const geographyPictureSchema = z.union([geographyPhotoSchema, geographyDiagramSchema]);
export type GeographyPicture = z.infer<typeof geographyPictureSchema>;

export const southeastAsiaLessonSchema = lessonSchema.extend({
  /** No Base44 original. */
  oldId: z.null(),
  section: z.enum(SOUTHEAST_ASIA_SECTION_IDS),
  /** May begin straight with the reading. */
  warmUp: warmUpSchema.optional(),
  /** The quick check may be left out. */
  read: previewReadSchema,
  /** The planning boxes and self-check may be left out. */
  write: previewWriteSchema,
  /** No Watch step until a person has watched and approved a video. */
  watch: watchSchema.nullable(),
  visual: geographyPictureSchema,
  secondVisual: geographyPictureSchema.optional(),
});
export type SoutheastAsiaLesson = z.infer<typeof southeastAsiaLessonSchema>;

export const worldGeographyLessonSchema = lessonSchema.extend({
  /** No Base44 original. */
  oldId: z.null(),
  section: z.enum(WORLD_GEOGRAPHY_SECTION_IDS),
  /** Read teaches through the reading and the two pictures: no warm-up. */
  warmUp: warmUpSchema.optional(),
  read: previewReadSchema,
  write: previewWriteSchema,
  /** No Watch step until a person has screened and approved a video. */
  watch: watchSchema.nullable(),
  visual: geographyPictureSchema,
  secondVisual: geographyPictureSchema,
});
export type WorldGeographyLesson = z.infer<typeof worldGeographyLessonSchema>;

export const WORLD_HISTORY_SECTION_IDS = ['first-communities', 'early-states', 'empires-and-frontiers', 'knowledge-and-cities', 'land-and-sea', 'oceans-and-empires', 'atlantic-and-asian-worlds', 'revolutions-and-industry', 'nations-and-empires', 'first-world-war', 'war-and-independence-world', 'cold-war-and-globalisation'] as const;
export type WorldHistorySectionId = (typeof WORLD_HISTORY_SECTION_IDS)[number];
const worldHistorySection = z.enum(WORLD_HISTORY_SECTION_IDS);

export const worldHistoryCourseFileSchema = courseFileSchema.extend({
  sections: z.array(sectionSchema.extend({ id: worldHistorySection })).length(WORLD_HISTORY_SECTION_IDS.length),
});
export type WorldHistoryCourseFile = z.infer<typeof worldHistoryCourseFileSchema>;

// A lesson may pair its main source or teaching diagram with a comparison image.
export const worldHistoryLessonSchema = worldGeographyLessonSchema.extend({
  section: worldHistorySection,
  secondVisual: geographyPictureSchema.optional(),
});
export type WorldHistoryLesson = z.infer<typeof worldHistoryLessonSchema>;

// The same two reading levels and optional comparison picture as World History.
export const EAST_ASIAN_HISTORY_SECTION_IDS = ['early-east-asia', 'han-and-yamato', 'tang-silla-heian', 'song-and-yuan', 'ming-and-joseon', 'edo-and-qing', 'treaties-and-meiji', 'republic-and-empire', 'war-in-east-asia', 'postwar-east-asia', 'east-asia-to-2000'] as const;
export type EastAsianHistorySectionId = (typeof EAST_ASIAN_HISTORY_SECTION_IDS)[number];
const eastAsianHistorySection = z.enum(EAST_ASIAN_HISTORY_SECTION_IDS);
export const eastAsianHistoryCourseFileSchema = courseFileSchema.extend({
  sections: z.array(sectionSchema.extend({ id: eastAsianHistorySection })).length(EAST_ASIAN_HISTORY_SECTION_IDS.length),
});
export type EastAsianHistoryCourseFile = z.infer<typeof eastAsianHistoryCourseFileSchema>;
export const eastAsianHistoryLessonSchema = worldHistoryLessonSchema.extend({ section: eastAsianHistorySection });
export type EastAsianHistoryLesson = z.infer<typeof eastAsianHistoryLessonSchema>;

/** Each course's course.json and lesson schemas, by course id (src/content/courses.ts). */
export const COURSE_SCHEMAS = {
  'our-world': { course: courseFileSchema, lesson: lessonSchema },
  'digital-world': { course: digitalWorldCourseFileSchema, lesson: digitalWorldLessonSchema },
  'southeast-asia-through-time': { course: southeastAsiaCourseFileSchema, lesson: southeastAsiaLessonSchema },
  'art-architecture-society': { course: artCourseFileSchema, lesson: artLessonSchema },
  'world-history': { course: worldHistoryCourseFileSchema, lesson: worldHistoryLessonSchema },
  'east-asian-history': { course: eastAsianHistoryCourseFileSchema, lesson: eastAsianHistoryLessonSchema },
  'world-geography': { course: worldGeographyCourseFileSchema, lesson: worldGeographyLessonSchema },
} as const;
export type CourseSchemaId = keyof typeof COURSE_SCHEMAS;

// --------------------------------------------------- local-language videos
//
// content/<code>/videos.json (docs/notes/local-language-videos.md): for a
// language whose lessons are translated, a lesson's own Watch video, in that
// language, instead of the English one. An entry changes nothing until a
// person has watched the video and set `approved: true` with their name and
// the date (`npm run videos:apply`); an entry with `approved: false` is only
// a note that a video was considered, and never reaches the browser.

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'must be a date like 2026-10-14')
  .refine(
    (value) => {
      const date = new Date(`${value}T00:00:00Z`);
      return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    },
    { message: 'must be a real date' },
  );

/** Where an approved summary came from. Only a person who watched, or a transcript, make a summary reliable. */
export const SUMMARY_BASES = ['watched', 'transcript', 'description', 'title-and-description'] as const;

export const approvedLocalVideoSchema = z.strictObject({
  approved: z.literal(true),
  /** Who watched the video and approved it for learners (a name). */
  approvedBy: text,
  approvedOn: isoDate,
  youtubeId: watchSchema.shape.youtubeId,
  /** In the language of the file. */
  title: text,
  channel: text,
  durationSeconds: z.number().int().positive().nullable(),
  why: text,
  beforeQuestion: text,
  afterQuestion: text,
  /** The written version ("Read instead"), in the language of the file. */
  summary: text,
  summaryBasis: z.enum(SUMMARY_BASES),
  keyPoints: z.array(text).min(1),
  contentNote: text.nullable(),
  /**
   * The part of a longer video that the lesson plays, in whole seconds from its
   * start: both or neither. `durationSeconds` is then the part's length
   * (src/content/load.ts checks they agree).
   */
  startSeconds: z.number().int().nonnegative().optional(),
  endSeconds: z.number().int().positive().optional(),
  /** The publisher's channel on YouTube, for the credit (https://www.youtube.com/@…). */
  channelUrl: z
    .string()
    .regex(/^https:\/\/www\.youtube\.com\/[@\w./-]+$/, 'must be a YouTube channel address like https://www.youtube.com/@name')
    .optional(),
});
export type ApprovedLocalVideo = z.infer<typeof approvedLocalVideoSchema>;

export const pendingLocalVideoSchema = z.strictObject({
  approved: z.literal(false),
  youtubeId: watchSchema.shape.youtubeId,
  title: text,
  channel: text,
  /** Why it is not approved (for the team). */
  note: text.optional(),
});
export type PendingLocalVideo = z.infer<typeof pendingLocalVideoSchema>;

export const localVideoEntrySchema = z.discriminatedUnion('approved', [approvedLocalVideoSchema, pendingLocalVideoSchema]);
export type LocalVideoEntry = z.infer<typeof localVideoEntrySchema>;

export const localVideosFileSchema = z.strictObject({
  /** The language's code: the folder the file is in (src/i18n/locales.ts). */
  language: z.string().regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]+)*$/, 'must be a language code like "id"'),
  /** By lesson file name ("L05"). */
  lessons: z.record(z.string().regex(/^L\d\d$/, 'must be a lesson file name like "L05"'), localVideoEntrySchema),
});
export type LocalVideosFile = z.infer<typeof localVideosFileSchema>;

// ------------------------------------------------------- quizzes (section checks)

export { QUIZ_SKILLS };
export const quizSkillSchema = z.enum(QUIZ_SKILLS);
export type QuizSkill = z.infer<typeof quizSkillSchema>;

const quizStimulusTextSchema = z.strictObject({
  type: z.literal('text'),
  title: text,
  body: text,
});

const quizStimulusItemsSchema = z.strictObject({
  type: z.literal('items'),
  title: text,
  items: z.array(text).min(1),
});

export const quizStimulusSchema = z.discriminatedUnion('type', [quizStimulusTextSchema, quizStimulusItemsSchema]);
export type QuizStimulus = z.infer<typeof quizStimulusSchema>;

export const quizQuestionSchema = z
  .strictObject({
    /** Unique within the file, e.g. "history-01". */
    id: slug,
    /** The lesson number this question is based on. */
    lesson: z.number().int().positive(),
    skill: quizSkillSchema,
    /** A short made-up example the question refers to, shown above it. */
    stimulus: quizStimulusSchema.nullable(),
    question: text,
    options: z.array(choiceOptionSchema).length(3),
  })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, {
    message: 'a quiz question needs exactly one correct option',
    path: ['options'],
  });
export type QuizQuestion = z.infer<typeof quizQuestionSchema>;

export const quizResultsSchema = z.strictObject({
  /** Shown for a high score (8+ of 10, 10+ of 12). */
  high: text,
  /** Shown for a middle score. */
  middle: text,
  /** Shown for a low score (under half). */
  low: text,
});
export type QuizResults = z.infer<typeof quizResultsSchema>;

export const quizFileSchema = z.strictObject({
  section: sectionIdSchema,
  title: text,
  intro: text,
  questions: z.array(quizQuestionSchema).min(1),
  results: quizResultsSchema,
});
export type QuizFile = z.infer<typeof quizFileSchema>;
/** A section check of any course: Our World's, or a preview course's with its own section ids. */
export type AnyQuizFile = Omit<QuizFile, 'section'> & { section: string };

/**
 * The optional starting check (content/start/check.json, and a full copy in
 * each translated language at content/<code>/start/check.json;
 * docs/content/PERSONALIZATION_SPEC.md, section 0, part 7): 8 questions, 2 per
 * skill, each on a short made-up example, with no feedback because nothing
 * is marked right or wrong for the learner.
 */
export const startingCheckQuestionSchema = z
  .strictObject({
    /** "start-01" to "start-08", the same in every language. */
    id: z.string().regex(/^start-\d{2}$/),
    skill: quizSkillSchema,
    stimulus: quizStimulusSchema,
    question: text,
    options: z.array(z.strictObject({ text, correct: z.boolean() })).length(3),
  })
  .refine((q) => q.options.filter((o) => o.correct).length === 1, {
    message: 'a starting-check question needs exactly one correct option',
    path: ['options'],
  });
export type StartingCheckQuestion = z.infer<typeof startingCheckQuestionSchema>;

export const startingCheckFileSchema = z
  .strictObject({
    $comment: z.string().optional(),
    questions: z.array(startingCheckQuestionSchema).length(8),
  })
  .refine((file) => new Set(file.questions.map((q) => q.id)).size === file.questions.length, {
    message: 'starting-check question ids must be unique',
    path: ['questions'],
  })
  .refine((file) => QUIZ_SKILLS.every((skill) => file.questions.filter((q) => q.skill === skill).length === 2), {
    message: 'the starting check needs 2 questions for each skill',
    path: ['questions'],
  });
export type StartingCheckFile = z.infer<typeof startingCheckFileSchema>;

/** Each course's section-check schema, by course id: the same file, with that course's section ids. */
export const COURSE_QUIZ_SCHEMAS = {
  'our-world': quizFileSchema,
  'digital-world': quizFileSchema.extend({ section: z.enum(DIGITAL_WORLD_SECTION_IDS) }),
  'southeast-asia-through-time': quizFileSchema.extend({ section: z.enum(SOUTHEAST_ASIA_SECTION_IDS) }),
  'art-architecture-society': quizFileSchema.extend({ section: z.enum(ART_SECTION_IDS) }),
  'world-history': quizFileSchema.extend({ section: worldHistorySection }),
  'east-asian-history': quizFileSchema.extend({ section: eastAsianHistorySection }),
  'world-geography': quizFileSchema.extend({ section: z.enum(WORLD_GEOGRAPHY_SECTION_IDS) }),
} as const;
