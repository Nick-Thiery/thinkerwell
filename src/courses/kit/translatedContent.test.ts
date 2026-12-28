import { describe, expect, it } from 'vitest';
import { STAGES_WITHOUT_WATCH } from '../../content/stages';
import { digitalWorld, digitalWorldIn } from '../digital-world/content';
import { artArchitecture, artArchitectureIn } from '../art-architecture-society/content';
import { southeastAsia, southeastAsiaIn } from '../southeast-asia-through-time/content';
import { eastAsianHistory, eastAsianHistoryIn } from '../east-asian-history/content';
import { worldHistory, worldHistoryIn } from '../world-history/content';

// The preview courses in Indonesian and Malay (content/courses/<id>/<code>/,
// AI drafts flagged for native-speaker review): laid over the English as Our
// World's translations are, with no Watch step (no approved video in either
// language), and English in every other language. Vietnamese (hidden, AI draft)
// is laid over them too; a production build leaves its files out
// (hiddenCourseLanguages in vite.config.ts), which e2e/build-output.spec.ts checks.

describe.each([
  ['Digital World', digitalWorld, digitalWorldIn],
  ['Southeast Asian History', southeastAsia, southeastAsiaIn],
  ['Art, Architecture and Society', artArchitecture, artArchitectureIn],
] as const)('%s in other languages', (_name, english, inLanguage) => {
  it.each(['id', 'ms', 'vi'])('is translated into %s, lesson by lesson, with the same ids, numbers and sections', (code) => {
    const translated = inLanguage(code);
    expect(translated).toBeDefined();
    if (!translated) return;
    expect(translated.getCourse().course.title).not.toBe(english.getCourse().course.title);
    const lessons = translated.getLessons();
    expect(lessons.map((l) => [l.id, l.number, l.section])).toEqual(english.getLessons().map((l) => [l.id, l.number, l.section]));
    for (const lesson of lessons) {
      const original = english.getLesson(lesson.id);
      expect(lesson.title, lesson.id).not.toBe(original?.title);
      expect(lesson.read.sections.length, lesson.id).toBe(original?.read.sections.length);
    }
  });

  it.each(['id', 'ms', 'vi'])('has no Watch step in %s, as Our World without an approved video', (code) => {
    const translated = inLanguage(code);
    for (const lesson of translated?.getLessons() ?? []) expect(translated?.stagesFor(lesson)).toEqual(STAGES_WITHOUT_WATCH);
  });

  it.each(['en', 'en-XA'])('is English in %s', (code) => {
    expect(inLanguage(code)).toBeUndefined();
  });
});

describe('Southeast Asian History in five languages', () => {
  it.each(['id', 'ms', 'th', 'vi', 'km'])('has its section checks in %s, with the same answers', (code) => {
    const translated = southeastAsiaIn(code);
    for (const section of southeastAsia.getSections()) {
      const quiz = translated?.getQuiz?.(section.id);
      const original = southeastAsia.getQuiz?.(section.id);
      expect(quiz, section.id).toBeDefined();
      expect(quiz?.title).not.toBe(original?.title);
      expect(quiz?.questions.map((q) => q.options.map((o) => o.correct))).toEqual(original?.questions.map((q) => q.options.map((o) => o.correct)));
    }
  });

  it.each(['id', 'ms', 'th', 'vi', 'km'])('uses its own diagrams in %s and the English photos', (code) => {
    const translated = southeastAsiaIn(code);
    const lesson = translated?.getLessonByNumber(2);
    const diagram = lesson?.visual?.src ?? '';
    expect(translated?.getVisualUrl(diagram)).not.toBe(southeastAsia.getVisualUrl(diagram));
    const photo = lesson?.secondVisual?.src ?? '';
    expect(photo).toMatch(/\.jpg$/);
    expect(translated?.getVisualUrl(photo)).toBe(southeastAsia.getVisualUrl(photo));
  });
});

describe('Art, Architecture and Society in Indonesian and Malay', () => {
  it.each(['id', 'ms'])('keeps its real images and their credits as they are in %s', (code) => {
    const translated = artArchitectureIn(code);
    for (const lesson of artArchitecture.getLessons()) {
      const other = translated?.getLesson(lesson.id);
      for (const key of ['visual', 'secondVisual'] as const) {
        const picture = lesson[key];
        expect(other?.[key]?.src, lesson.id).toBe(picture.src);
        expect(translated?.getVisualUrl(other![key]!.src), lesson.id).toBe(artArchitecture.getVisualUrl(picture.src));
        expect((other?.[key] as { credit?: unknown }).credit, lesson.id).toEqual((picture as { credit?: unknown }).credit);
      }
      expect(other?.read.checks, lesson.id).toEqual([]);
    }
  });
});

describe('the Persian relay lesson’s comparison image', () => {
  it.each(['id', 'ms', 'vi', 'th', 'km'])('keeps the photo and credit but localises its caption and alt text in %s', (code) => {
    const english = worldHistory.getLesson('wh-06')?.secondVisual;
    const content = worldHistoryIn(code);
    const translated = content?.getLesson('wh-06')?.secondVisual;
    if (!english || !content || !translated) throw new Error(`Missing comparison image for ${code}`);
    expect(english.src).toMatch(/\.jpg$/);
    const url = worldHistory.getVisualUrl(english.src);
    expect(url).toBeTruthy();
    expect(content.getVisualUrl(translated.src)).toBe(url);
    expect(translated.credit).toEqual(english.credit);
    for (const key of ['alt', 'caption'] as const) {
      expect(translated[key]).toBeTruthy();
      expect(translated[key]).not.toBe(english[key]);
    }
  });
});

describe('East Asian History', () => {
  it.each(['en', 'id', 'ms', 'vi', 'th', 'km'])('offers both readings, a local picture and two checked questions per lesson in %s', (code) => {
    const content = code === 'en' ? eastAsianHistory : eastAsianHistoryIn(code);
    expect(content?.getLessons()).toHaveLength(55);
    expect(content?.getSections()).toHaveLength(11);
    for (const section of content!.getSections()) {
      const quiz = content!.getQuiz?.(section.id);
      const original = eastAsianHistory.getQuiz?.(section.id);
      expect(quiz?.questions).toHaveLength(10);
      expect(quiz?.questions.map((q) => q.options.map((o) => o.correct))).toEqual(original?.questions.map((q) => q.options.map((o) => o.correct)));
      for (const number of section.lessons) {
        expect(quiz?.questions.filter((q) => q.lesson === number)).toHaveLength(2);
        const id = 'eah-' + String(number).padStart(2, '0');
        const lesson = content!.getLesson(id)!;
        expect(lesson.section).toBe(section.id);
        expect(content!.stagesFor(lesson)).toEqual(STAGES_WITHOUT_WATCH);
        expect(lesson.read.sections).toHaveLength(2);
        expect(lesson.read.glossary).toHaveLength(4);
        expect(lesson.sources.length).toBeGreaterThan(0);
        expect(lesson.visual).not.toBeNull();
        const picture = content!.getVisualUrl(lesson.visual!.src);
        expect(picture).toBeTruthy();
        if (code === 'en') continue;
        const english = eastAsianHistory.getLesson(id)!;
        if (english.visual.type === 'photo') {
          expect(picture).toBe(eastAsianHistory.getVisualUrl(english.visual.src));
          expect(lesson.visual!.alt).not.toBe(english.visual.alt);
        } else {
          expect(picture).not.toBe(eastAsianHistory.getVisualUrl(english.visual.src));
        }
        if (english.secondVisual) {
          expect(lesson.secondVisual?.credit).toEqual(english.secondVisual.credit);
          expect(lesson.secondVisual?.caption).not.toBe(english.secondVisual.caption);
          expect(lesson.secondVisual?.alt).not.toBe(english.secondVisual.alt);
          expect(content!.getVisualUrl(english.secondVisual.src)).toBeTruthy();
        }
        lesson.read.sections.forEach((part, i) => {
          expect(part.text).not.toBe(english.read.sections[i]?.text);
          expect(part.simpler).not.toBe(english.read.sections[i]?.simpler);
        });
      }
    }
  });
});

it('pairs the Joseon paintings, keeps all 47 locator maps and serves 18 historical images offline', () => {
  const lessons = eastAsianHistory.getLessons();
  const pictures = lessons.flatMap((l) => [l.visual, l.secondVisual]);
  expect(pictures.filter((v) => v?.type === 'map')).toHaveLength(47);
  const photos = pictures.filter((v) => v?.type === 'photo');
  expect(photos).toHaveLength(18);
  for (const photo of photos) {
    expect(photo?.credit?.sourceUrl).toMatch(/^https:/);
    expect(eastAsianHistory.getVisualUrl(photo!.src)).toBeTruthy();
  }
  const school = eastAsianHistory.getLesson('eah-30');
  expect(school?.visual.src).toMatch(/-school\.jpg$/);
  expect(school?.secondVisual?.src).toMatch(/-mat\.jpg$/);
});
