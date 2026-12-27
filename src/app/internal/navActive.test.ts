import { describe, expect, it } from 'vitest';
import { isNavLinkActive } from './navActive';

describe('isNavLinkActive', () => {
  it('marks Courses on the list of courses, every course’s page, every lesson page and section checks', () => {
    for (const path of ['/courses', '/course', '/course/digital-world', '/lesson/towns-near-rivers/read', '/lesson/towns-near-rivers/complete', '/section/history/check']) {
      expect(isNavLinkActive('/courses', path), path).toBe(true);
    }
    expect(isNavLinkActive('/courses', '/')).toBe(false);
  });

  it('marks For educators on the Educators page, the teacher guides and the answer keys', () => {
    for (const path of ['/educators', '/educators/lesson/towns-near-rivers', '/educators/section/history/answers']) {
      expect(isNavLinkActive('/educators', path), path).toBe(true);
    }
    expect(isNavLinkActive('/educators', '/educatorsx')).toBe(false);
    expect(isNavLinkActive('/courses', '/educators/lesson/towns-near-rivers')).toBe(false);
  });

  it('marks other links only on their own page', () => {
    expect(isNavLinkActive('/', '/')).toBe(true);
    expect(isNavLinkActive('/', '/lesson/towns-near-rivers/read')).toBe(false);
    expect(isNavLinkActive('/journal', '/journal')).toBe(true);
  });
});
