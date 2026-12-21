// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildOutlines } from '../../tools/outline/build';
import { skillsFromOutline } from './outlineSkills';

const root = path.resolve(import.meta.dirname, '../..');

describe("the other courses' skills in the build-time outline", () => {
  const outlines = buildOutlines(root);

  it('decode to the same questions, skills, lessons and right answers as the course files', () => {
    let questions = 0;
    for (const [courseId, outline] of Object.entries(outlines)) {
      const dir = path.join(root, 'content', 'courses', courseId, 'quizzes');
      const { quizzes } = skillsFromOutline(outline);
      for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        const quiz = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as {
          section: string;
          questions: Array<{ id: string; lesson: number; skill: string; options: Array<{ correct: boolean }> }>;
        };
        const decoded = quizzes.find((q) => q.section === quiz.section)!;
        expect(decoded.questions.map((q) => [q.id, q.lesson, q.skill, q.options.findIndex((o) => o.correct)])).toEqual(
          quiz.questions.map((q) => [q.id, q.lesson, q.skill, q.options.findIndex((o) => o.correct)]),
        );
        questions += quiz.questions.length;
      }
    }
    expect(questions).toBeGreaterThan(150);
  });

  it("decode each lesson's quick-check skills in order", () => {
    for (const [courseId, outline] of Object.entries(outlines)) {
      const dir = path.join(root, 'content', 'courses', courseId, 'lessons');
      const { lessons } = skillsFromOutline(outline);
      for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
        const lesson = JSON.parse(readFileSync(path.join(dir, file), 'utf8')) as { id: string; read?: { checks?: Array<{ type: string; skill?: string }> } };
        const expected = (lesson.read?.checks ?? []).map((c) => (c.type === 'choice' && c.skill ? c.skill : undefined));
        const decoded = lessons.find((l) => l.id === lesson.id)!.read!.checks!.map((c) => c.skill);
        expect(decoded).toEqual(expected);
      }
    }
  });
});
