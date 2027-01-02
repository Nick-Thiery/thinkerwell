import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ADVANCED_READING_LIVE, advancedIsOffered, withoutAdvanced } from './advancedRelease';
import { COURSES } from './courses';

const ROOT = path.resolve(import.meta.dirname, '../..');

describe('releasing the Advanced reading level', () => {
  it('is off on the live site until it is released, and on where people review it', () => {
    expect(ADVANCED_READING_LIVE).toBe(false);
    expect(advancedIsOffered('production', false)).toBe(false);
    expect(advancedIsOffered('preview', false)).toBe(true);
    expect(advancedIsOffered(undefined, false)).toBe(true);
    expect(advancedIsOffered('production', true)).toBe(true);
  });

  it('takes only the Advanced texts out of a lesson or a translation', () => {
    const lesson = { id: 'x', read: { sections: [{ heading: 'H', text: 'T', simpler: 'S', advanced: 'A' }], glossary: [1] }, write: { prompt: 'advanced' } };
    expect(withoutAdvanced(lesson)).toEqual({ id: 'x', read: { sections: [{ heading: 'H', text: 'T', simpler: 'S' }], glossary: [1] }, write: { prompt: 'advanced' } });
    expect(withoutAdvanced({ title: 'Only a title' })).toEqual({ title: 'Only a title' });
  });

  it('leaves no Advanced text in any real lesson file, in any language', () => {
    for (const course of COURSES) {
      const base = path.join(ROOT, 'content', course.dir);
      for (const folder of ['lessons', ...['id', 'ms', 'vi', 'th', 'km'].map((code) => `${code}/lessons`)]) {
        for (const name of readdirSync(path.join(base, folder))) {
          const lesson = JSON.parse(readFileSync(path.join(base, folder, name), 'utf8')) as { read: { sections: object[] } };
          const stripped = withoutAdvanced(lesson);
          expect(stripped.read.sections.some((section) => 'advanced' in section)).toBe(false);
          expect(stripped.read.sections).toHaveLength(lesson.read.sections.length);
        }
      }
    }
  });
});
