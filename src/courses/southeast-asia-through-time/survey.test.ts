import { describe, expect, it } from 'vitest';
import { southeastAsia, southeastAsiaIn } from './content';

describe('the Southeast Asian History survey', () => {
  it.each(['en', 'id', 'ms', 'vi', 'th', 'km'])('links all 60 lessons, visuals and assessment pairs in %s', (lang) => {
    const content = lang === 'en' ? southeastAsia : southeastAsiaIn(lang);
    if (!content) throw new Error('Missing course in ' + lang);
    const lessons = content.getLessons();
    expect(lessons).toHaveLength(60);
    expect(lessons.filter(({ visual }) => visual?.type === 'photo')).toHaveLength(24);
    expect(lessons.filter(({ visual }) => visual?.src.endsWith('.svg'))).toHaveLength(36);
    expect(lessons.filter(({ evidence }) => evidence.context)).toHaveLength(12);
    expect(content.getSections()).toHaveLength(12);
    for (const unit of content.getSections()) {
      expect(unit.lessons).toHaveLength(5);
      const quiz = content.getQuiz?.(unit.id);
      expect(quiz?.questions).toHaveLength(10);
      for (const position of unit.lessons) {
        const lesson = lessons.find(({ number }) => number === position);
        if (!lesson) throw new Error('Missing lesson ' + position);
        const en = southeastAsia.getLesson(lesson.id)!;
        expect(lesson.section).toBe(unit.id);
        expect(lesson.read.sections).toHaveLength(lesson.secondVisual ? 3 : 2);
        expect(lesson.read.glossary.length).toBeGreaterThanOrEqual(4);
        expect(lesson.sources.length).toBeGreaterThanOrEqual(2);
        expect(lesson.sources.map(({ url }) => url)).toEqual(en.sources.map(({ url }) => url));
        expect(content.getVisualUrl(lesson.visual!.src)).toBeTruthy();
        if (lang !== 'en') {
          expect(lesson.write.prompt).not.toBe(en.write.prompt);
          if (en.evidence.context) expect(lesson.evidence.context).not.toBe(en.evidence.context);
          if (lesson.visual!.src.endsWith('.svg')) {
            expect(content.getVisualUrl(lesson.visual!.src)).not.toBe(southeastAsia.getVisualUrl(en.visual.src));
          }
        }
        const items = quiz!.questions.filter(({ lesson }) => lesson === position);
        expect(items).toHaveLength(2);
        for (const item of items) expect(item.options.filter(({ correct }) => correct)).toHaveLength(1);
      }
    }
  });
});
