import { describe, expect, it } from 'vitest';
import { courseSummaries } from './catalog';
import { loadCourseCredits, loadCourseOutlines } from './outline';
import { openCourseIds, platformTotals, roundedDownToTen } from './platformCounts';

// The outline and credits records are made from the courses' own files at
// build time (tools/outline/build.ts), so pages can list a course without
// loading it.

describe('the courses’ outline', () => {
  it('has every lesson of the four other courses, in four sections each, matching the catalog', async () => {
    const outlines = await loadCourseOutlines();
    expect(Object.keys(outlines)).toEqual(['digital-world', 'southeast-asia-through-time', 'art-architecture-society', 'world-geography']);
    for (const [id, outline] of Object.entries(outlines)) {
      expect(outline.sections).toHaveLength(4);
      expect(outline.lessons.map((lesson) => lesson.id)).toEqual(courseSummaries[id]!.lessonIds);
      expect(outline.sections.flatMap((section) => section.lessons)).toEqual(outline.lessons.map((lesson) => lesson.number));
    }
  });

  it('says which sections have a check: every section of three courses beside Our World, none of World Geography’s yet', async () => {
    const outlines = await loadCourseOutlines();
    for (const id of ['southeast-asia-through-time', 'digital-world', 'art-architecture-society']) {
      expect(outlines[id]!.sections.every((section) => (section.checkQuestions ?? 0) > 0), id).toBe(true);
    }
    expect(outlines['world-geography']!.sections.every((section) => !section.checkQuestions)).toBe(true);
  });

  it('gives each lesson’s credits, and a credit for every real picture', async () => {
    const credits = await loadCourseCredits();
    expect(credits['art-architecture-society']!).toHaveLength(20);
    for (const lesson of credits['art-architecture-society']!) {
      expect(lesson.pictures.length, lesson.id).toBeGreaterThan(0);
      for (const picture of lesson.pictures) expect(picture.credit?.licence, lesson.id).toBeTruthy();
    }
    expect(credits['digital-world']!.every((lesson) => lesson.pictures.length === 0)).toBe(true);
    // World Geography: a real, credited picture in every lesson, and its diagrams with no credit.
    expect(credits['world-geography']!).toHaveLength(18);
    for (const lesson of credits['world-geography']!) {
      expect(lesson.pictures.some((picture) => picture.credit?.licence), lesson.id).toBe(true);
    }
  });
});

describe('the platform’s size', () => {
  it('is 91 lessons in 5 courses, so the visitor home says “Over 90”', () => {
    expect(openCourseIds()).toHaveLength(5);
    const totals = platformTotals(24);
    expect(totals).toEqual({ lessons: 91, courses: 5 });
    expect(roundedDownToTen(totals.lessons)).toBe(90);
  });
});
