import { describe, expect, it } from 'vitest';
import { courseSummaries } from './catalog';
import { loadCourseCredits, loadCourseOutlines } from './outline';
import { openCourseIds, platformTotals, roundedDownToTen } from './platformCounts';

// The outline and credits records are made from the courses' own files at
// build time (tools/outline/build.ts), so pages can list a course without
// loading it.

describe('the courses’ outline', () => {
  it('has every lesson of the other courses, organised into sections, matching the catalog', async () => {
    const outlines = await loadCourseOutlines();
    expect(Object.keys(outlines)).toEqual(['digital-world', 'southeast-asia-through-time', 'art-architecture-society', 'world-geography', 'world-history', 'east-asian-history']);
    for (const [id, outline] of Object.entries(outlines)) {
      expect(outline.sections).toHaveLength(id === 'east-asian-history' ? 11 : id === 'world-history' || id === 'world-geography' || id === 'southeast-asia-through-time' ? 12 : 4);
      expect(outline.lessons.map((lesson) => lesson.id)).toEqual(courseSummaries[id]!.lessonIds);
      expect(outline.sections.flatMap((section) => section.lessons)).toEqual(outline.lessons.map((lesson) => lesson.number));
    }
  });

  it('says which sections have a check: every section of the courses beside Our World', async () => {
    const outlines = await loadCourseOutlines();
    for (const id of ['southeast-asia-through-time', 'digital-world', 'art-architecture-society', 'world-geography', 'world-history', 'east-asian-history']) {
      expect(outlines[id]!.sections.every((section) => (section.checkQuestions ?? 0) > 0), id).toBe(true);
    }
  });

  it('gives each lesson’s credits, and a credit for every real picture', async () => {
    const credits = await loadCourseCredits();
    expect(credits['art-architecture-society']!).toHaveLength(20);
    for (const lesson of credits['art-architecture-society']!) {
      expect(lesson.pictures.length, lesson.id).toBeGreaterThan(0);
      for (const picture of lesson.pictures) expect(picture.credit?.licence, lesson.id).toBeTruthy();
    }
    expect(credits['digital-world']!.every((lesson) => lesson.pictures.length === 0)).toBe(true);
    const geography = credits['world-geography']!;
    expect(geography).toHaveLength(60);
    expect(geography.flatMap((l) => l.pictures).filter((p) => p.credit !== null)).toHaveLength(24);
    for (const lesson of geography) {
      expect(lesson.pictures.map((picture) => picture.slot), lesson.id).toEqual(['visual', 'secondVisual']);
      for (const picture of lesson.pictures) if (picture.credit) expect(picture.credit.licence).toBeTruthy();
    }

    const regional = credits['southeast-asia-through-time']!;
    expect(regional).toHaveLength(60);
    expect(regional.flatMap(({ pictures }) => pictures).filter((p) => p.credit?.licence)).toHaveLength(36);

    const history = credits['world-history']!;
    expect(history).toHaveLength(60);
    expect(history.every((lesson) => lesson.pictures[0]?.slot === 'visual')).toBe(true);
    expect(history.filter((lesson) => lesson.pictures[0]?.credit?.sourceUrl)).toHaveLength(30);
    expect(history.filter((lesson) => lesson.pictures[0]?.credit === null)).toHaveLength(30);
    const persia = history.find((lesson) => lesson.id === 'wh-06');
    expect(persia?.pictures.map((picture) => picture.slot)).toEqual(['visual', 'secondVisual']);
    expect(persia?.pictures[0]?.credit).toBeNull();
    expect(persia?.pictures[1]?.credit?.sourceUrl).toMatch(/^https:/);
    expect(persia?.pictures[1]?.credit?.licence).toBeTruthy();
  });
});

describe('the credits records', () => {
  it('keep no title and no address twice: titles are the outline’s, and a translation has only its labels', async () => {
    const [credits, outlines] = await Promise.all([loadCourseCredits(), loadCourseOutlines()]);
    for (const [id, lessons] of Object.entries(credits)) {
      expect(lessons.map((lesson) => lesson.id)).toEqual(outlines[id]!.lessons.map((lesson) => lesson.id));
      for (const lesson of lessons) {
        expect(lesson).not.toHaveProperty('titles');
        for (const labels of Object.values(lesson.sourceLabels)) {
          expect(labels, lesson.id).toHaveLength(lesson.sources.length);
          expect(labels.some((label) => label?.startsWith('http')), lesson.id).toBe(false);
        }
      }
    }
    expect(Object.keys(credits['east-asian-history']![0]!.sourceLabels).sort()).toEqual(['id', 'km', 'ms', 'th', 'vi']);
  });
});

describe('the platform’s size', () => {
  it('is 296 lessons in 7 courses, so the visitor home says “Over 290”', () => {
    expect(openCourseIds()).toHaveLength(7);
    const totals = platformTotals(24);
    expect(totals).toEqual({ lessons: 296, courses: 7 });
    expect(roundedDownToTen(totals.lessons)).toBe(290);
  });
});
