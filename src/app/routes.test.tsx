import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLessons, getSections } from '../content';
import { DEV_DIR_STORAGE_KEY, t } from '../i18n';
import { firstPageReady } from './firstPageReady';
import { routes } from './routes';

type Router = ReturnType<typeof createMemoryRouter>;

/**
 * Mounts the app at `path` once the router has the page's code, as main.tsx
 * does: most pages load when first opened (routes.tsx).
 */
async function renderAt(path: string): Promise<Router> {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  await firstPageReady(router);
  render(<RouterProvider router={router} />);
  return router;
}

function heading(): HTMLElement {
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  return headings[0]!;
}

function where(router: Router): string {
  const { pathname, search, hash } = router.state.location;
  return `${pathname}${search}${hash}`;
}

const notFoundTitle = t('notFound.title');
const lessons = getLessons();
const first = lessons[0]!;
const last = lessons[lessons.length - 1]!;

beforeEach(() => {
  sessionStorage.clear();
  document.documentElement.removeAttribute('dir');
  document.documentElement.removeAttribute('lang');
  document.title = '';
  // ScrollRestoration calls window.scrollTo, which jsdom doesn't implement.
  vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
});

afterEach(() => {
  sessionStorage.clear();
});

describe('top-level routes', () => {
  // [path, h1, document title]: the public pages' tabs carry their search
  // titles (en.json seo.*, docs/notes/seo.md), the others "<page> | Thinkerwell".
  const pages: Array<[string, string, string]> = [
    ['/', t('pages.home.title'), t('seo.home.title')],
    ['/courses', t('courseChoice.label'), t('seo.courses.title')],
    ['/course', t('pages.course.title'), t('seo.course.title')],
    ['/journal', t('pages.journal.title'), `${t('pages.journal.title')} | Thinkerwell`],
    ['/educators', t('pages.educators.title'), t('seo.educators.title')],
    ['/about', t('pages.about.title'), t('seo.about.title')],
  ];

  // Home and the course map read IndexedDB before they have anything to
  // show (see AppLayout's focus-after-navigation handling), so this waits
  // for the heading rather than asserting on the very first render; that
  // also passes trivially for the pages that render synchronously.
  it.each(pages)('%s shows one h1 with its title', async (path, title, documentTitle) => {
    await renderAt(path);
    await waitFor(() => expect(heading()).toHaveTextContent(title));
    await waitFor(() => expect(document.title).toBe(documentTitle));
  });

  it('sets lang and dir on <html>', async () => {
    await renderAt('/');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('has a skip link to #main, and main has that id', async () => {
    await renderAt('/');
    const skip = screen.getByRole('link', { name: t('app.skipToContent') });
    expect(skip).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it.each(pages)('marks the current nav link on %s with aria-current=page', async (path) => {
    await renderAt(path);
    const nav = screen.getByRole('navigation', { name: t('nav.label') });
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    // Exploring Our World's own page is under "Courses".
    expect(current[0]).toHaveAttribute('href', path === '/course' ? '/courses' : path);
  });

  it('marks Courses as the current page in the menu on a lesson page, where the header steps back', async () => {
    const user = userEvent.setup();
    await renderAt('/lesson/towns-near-rivers/read');
    // Inside a lesson the header is compact at every width: the links are behind a labelled Menu.
    const menu = screen.getByRole('button', { name: t('ds.chrome.siteHeader.openMenu') });
    expect(menu).toHaveTextContent(t('header.menuTitle'));
    await user.click(menu);
    const nav = screen.getByRole('navigation', { name: t('nav.label') });
    const current = nav.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]).toHaveTextContent(t('nav.course'));
  });
});

describe('Settings in the header', () => {
  it('is an icon link at the end of the header, outside the five main links', async () => {
    const user = userEvent.setup();
    const router = await renderAt('/');
    const nav = screen.getByRole('navigation', { name: t('nav.label') });
    expect(nav.querySelectorAll('a')).toHaveLength(5);
    const settings = screen.getByRole('link', { name: t('nav.settings') });
    expect(nav).not.toContainElement(settings);
    await user.click(settings);
    await waitFor(() => expect(heading()).toHaveTextContent(t('pages.settings.title')));
    expect(where(router)).toBe('/settings');
    expect(screen.getByRole('link', { name: t('nav.settings') })).toHaveAttribute('aria-current', 'page');
    expect(nav.querySelectorAll('[aria-current="page"]')).toHaveLength(0);
  });
});

describe('lesson routes', () => {
  // The lesson player reads the learner session (IndexedDB) before it shows
  // anything, so these wait for the h1: the lesson's title on every stage,
  // and the completion screen's own heading on 'complete'. The document
  // title names the lesson number and the stage.
  it.each([first, lessons[9]!, last].map((l) => [l.number, l] as const))(
    'lesson %i shows each stage with one h1',
    async (_n, lesson) => {
      for (const step of ['read', 'write', 'speak', 'watch', 'reflect', 'complete'] as const) {
        const { unmount } = render(
          <RouterProvider router={createMemoryRouter(routes, { initialEntries: [`/lesson/${lesson.id}/${step}`] })} />,
        );
        // The Read step is the lesson's public page: its tab carries its search title.
        const title =
          step === 'read'
            ? t('seo.lessonTitle', { number: lesson.number, title: lesson.title })
            : `${t('pages.lesson.title', { number: lesson.number, stage: t(`stages.${step}`) })} | Thinkerwell`;
        if (step === 'complete') await waitFor(() => expect(heading()).toBeInTheDocument());
        else await waitFor(() => expect(heading()).toHaveTextContent(lesson.title));
        // document.title is set in an effect, which can run just after the DOM commit.
        await waitFor(() => expect(document.title).toBe(title));
        unmount();
      }
    },
    // Six sequential renders, each reading IndexedDB: generous under a busy full-suite run.
    20_000,
  );

  it('/lesson/:id redirects to Read', async () => {
    const router = await renderAt('/lesson/changing-scale');
    await waitFor(() => expect(where(router)).toBe('/lesson/changing-scale/read'));
    await waitFor(() => expect(document.title).toBe('Lesson 3: How does changing scale change the story? | Thinkerwell'));
    await waitFor(() => expect(heading()).toBeInTheDocument());
  });

  it('/lesson/l6 lands on /lesson/towns-near-rivers/read', async () => {
    const router = await renderAt('/lesson/l6');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/read'));
    await waitFor(() => expect(document.title).toBe('Lesson 10: Why do people build towns near rivers? | Thinkerwell'));
    // A redirect replaces the old entry, so Back doesn't bounce into it again.
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('/lesson/history-scale/watch keeps the stage', async () => {
    const router = await renderAt('/lesson/history-scale/watch');
    await waitFor(() => expect(where(router)).toBe('/lesson/changing-scale/watch'));
    await waitFor(() => expect(document.title).toBe('Lesson 3: Watch | Thinkerwell'));
  });

  it('/lesson/l6/write?preview=true keeps ?preview=true', async () => {
    const router = await renderAt('/lesson/l6/write?preview=true');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/write?preview=true'));
    await waitFor(() => expect(document.title).toBe('Lesson 10: Write | Thinkerwell'));
  });

  it('keeps the hash on redirect', async () => {
    const router = await renderAt('/lesson/l6?preview=true#check');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/read?preview=true#check'));
  });

  it('matches /Lesson/L6/Watch case-insensitively', async () => {
    const router = await renderAt('/Lesson/L6/Watch');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/watch'));
    await waitFor(() => expect(document.title).toBe('Lesson 10: Watch | Thinkerwell'));
  });
});

describe('section checks', () => {
  it.each(getSections().map((s) => [s.id, s] as const))('/section/%s/check shows its title', async (id, section) => {
    await renderAt(`/section/${id}/check`);
    expect(heading()).toHaveTextContent(t('pages.sectionCheck.title', { section: section.title }));
  });
});

describe('certificates', () => {
  it.each(getSections().map((s) => [s.id, s] as const))('/certificate/section/%s shows its title', async (id, section) => {
    await renderAt(`/certificate/section/${id}`);
    const title = t('certificates.sectionPageTitle', { section: section.title });
    await waitFor(() => expect(heading()).toHaveTextContent(title));
    expect(document.title).toBe(`${title} | Thinkerwell`);
  });

  it('/certificate/course shows its title', async () => {
    await renderAt('/certificate/course');
    await waitFor(() => expect(heading()).toHaveTextContent('Course certificate'));
    expect(document.title).toBe('Course certificate | Thinkerwell');
  });
});

describe('pilot-day tools for educators', () => {
  it.each([
    ['/educators/setup', 'Set up this device'],
    ['/educators/class', 'The class on this device'],
    ['/educators/class/certificates', 'All certificates'],
    ['/educators/session-guide', 'Session guide'],
    ['/educators/feedback-sheet', 'Session record and feedback'],
    ['/educators/guides', 'Teacher guides and answer keys'],
  ])('%s shows one h1 with its title', async (path, title) => {
    await renderAt(path);
    await waitFor(() => expect(heading()).toHaveTextContent(title));
    expect(document.title).toBe(`${title} | Thinkerwell`);
  });
});

describe('Privacy & Child Safeguarding', () => {
  it('shows one h1, its own search title in the tab, and needs no learner', async () => {
    await renderAt('/privacy-and-safeguarding');
    await waitFor(() => expect(heading()).toHaveTextContent('Privacy & Child Safeguarding'));
    expect(document.title).toBe('Privacy & Child Safeguarding | Thinkerwell');
    expect(document.querySelectorAll('h1')).toHaveLength(1);
  });
});

describe('the contact form', () => {
  it('shows one h1, and its own search title in the tab', async () => {
    await renderAt('/contact');
    await waitFor(() => expect(heading()).toHaveTextContent('Contact Thinkerwell'));
    expect(document.title).toBe('Contact Us | Thinkerwell');
  });
});

describe('the educators pages renamed in October 2026', () => {
  it.each([
    ['/educators/pilot-day', '/educators/session-guide', 'Session guide'],
  ])('%s opens %s', async (old, now, title) => {
    const router = await renderAt(old);
    await waitFor(() => expect(heading()).toHaveTextContent(title));
    expect(router.state.location.pathname).toBe(now);
  });
});

describe('the optional learning study pages, retired on 11 November 2026', () => {
  it.each(['/educators/information-sheet', '/educators/consent-form', '/educators/learning-check', '/educators/pilot-check', '/Educators/Consent-Form'])(
    '%s opens For organisations, never the old content',
    async (old) => {
      const router = await renderAt(old);
      await waitFor(() => expect(heading()).toHaveTextContent('Use Thinkerwell with your learners'));
      expect(router.state.location.pathname).toBe('/organisations');
      expect(document.body.textContent).not.toMatch(/consent form|information sheet|learning check/i);
    },
  );
});

describe('not found', () => {
  it.each([
    '/lesson/nope/read',
    '/lesson/nope',
    '/lesson/towns-near-rivers/quiz',
    '/section/nope/check',
    '/whatever',
    '/lesson/towns-near-rivers/read/extra',
    '/educators/lesson/nope',
    '/educators/section/nope/answers',
    '/educators/section/history',
    '/certificate/section/nope',
    '/certificate/section',
    '/certificate/nope',
  ])(
    '%s shows the friendly 404',
    async (path) => {
      const router = await renderAt(path);
      expect(heading()).toHaveTextContent(notFoundTitle);
      expect(screen.getByText(t('notFound.body'))).toBeInTheDocument();
      expect(screen.getByRole('link', { name: t('notFound.home') })).toHaveAttribute('href', '/');
      expect(screen.getByRole('link', { name: t('notFound.course') })).toHaveAttribute('href', '/course');
      expect(document.title).toBe(`${notFoundTitle} | Thinkerwell`);
      // It stays on the URL that was asked for, so the learner can see the typo.
      expect(router.state.location.pathname).toBe(path);
    },
  );
});

describe('old Base44 paths', () => {
  it('/onboarding redirects to home', async () => {
    const router = await renderAt('/onboarding');
    await waitFor(() => expect(where(router)).toBe('/'));
    // Home reads IndexedDB before it has an h1 to show, so the URL can
    // update one tick before the heading appears.
    await waitFor(() => expect(heading()).toHaveTextContent(t('pages.home.title')));
  });

  it('/courses lists every course, and stays there', async () => {
    const router = await renderAt('/courses');
    await waitFor(() => expect(heading()).toHaveTextContent(t('courseChoice.label')));
    expect(where(router)).toBe('/courses');
    expect(screen.getByRole('link', { name: 'Print worksheets' })).toHaveAttribute('href', '/educators/guides?print=1');
    const links = [...document.querySelectorAll('main a.tw-course-row')].map((a) => a.getAttribute('href'));
    expect(links).toHaveLength(7);
    expect(links[0]).toBe('/course');
  });
});

describe('right-to-left dev switch', () => {
  it('?dir=rtl sets dir="rtl" on <html> and shows the notice', async () => {
    await renderAt('/?dir=rtl');
    expect(document.documentElement.dir).toBe('rtl');
    expect(sessionStorage.getItem(DEV_DIR_STORAGE_KEY)).toBe('rtl');
    expect(screen.getByRole('status')).toHaveTextContent(t('dev.rtlOn'));
  });

  it('persists across navigation, and ?dir=ltr clears it', async () => {
    const router = await renderAt('/?dir=rtl');
    expect(document.documentElement.dir).toBe('rtl');

    await act(() => router.navigate('/course'));
    expect(heading()).toHaveTextContent(t('pages.course.title'));
    expect(document.documentElement.dir).toBe('rtl');

    await act(() => router.navigate('/about?dir=ltr'));
    expect(document.documentElement.dir).toBe('ltr');
    expect(sessionStorage.getItem(DEV_DIR_STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await act(() => router.navigate('/journal'));
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('is remembered from earlier in the tab', async () => {
    sessionStorage.setItem(DEV_DIR_STORAGE_KEY, 'rtl');
    await renderAt('/course');
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('keeps ?dir=rtl through a lesson redirect', async () => {
    const router = await renderAt('/lesson/l6?dir=rtl');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/read?dir=rtl'));
    expect(document.documentElement.dir).toBe('rtl');
  });
});

describe('focus after navigation', () => {
  it('does not move focus on first load', async () => {
    await renderAt('/course');
    expect(document.activeElement).toBe(document.body);
  });

  it('does not move focus after the initial redirect', async () => {
    const router = await renderAt('/lesson/l6');
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/read'));
    await waitFor(() => expect(heading()).toHaveTextContent(getLessons()[9]!.title));
    expect(heading()).not.toHaveFocus();
    expect(document.activeElement).toBe(document.body);
  });

  it('moves focus to the h1 after clicking a nav link', async () => {
    const user = userEvent.setup();
    await renderAt('/');
    await user.click(screen.getByRole('link', { name: t('nav.course') }));
    await waitFor(() => expect(heading()).toHaveTextContent(t('courseChoice.label')));
    expect(heading()).toHaveFocus();
  });

  it('moves focus to the h1 after going back', async () => {
    const user = userEvent.setup();
    const router = await renderAt('/');
    await user.click(screen.getByRole('link', { name: t('nav.about') }));
    await waitFor(() => expect(heading()).toHaveTextContent(t('pages.about.title')));
    (document.activeElement as HTMLElement | null)?.blur();

    await act(() => router.navigate(-1));
    await waitFor(() => expect(heading()).toHaveTextContent(t('pages.home.title')));
    expect(heading()).toHaveFocus();
  });

  it('moves focus to the h1 after a link that redirects (an old lesson id)', async () => {
    const router = await renderAt('/');
    await act(() => router.navigate('/lesson/l6'));
    await waitFor(() => expect(where(router)).toBe('/lesson/towns-near-rivers/read'));
    expect(heading()).toHaveFocus();
  });

  it('moves focus to the 404 heading after a link to an unknown page', async () => {
    const router = await renderAt('/');
    await act(() => router.navigate('/whatever'));
    expect(heading()).toHaveTextContent(notFoundTitle);
    expect(heading()).toHaveFocus();
  });
});
