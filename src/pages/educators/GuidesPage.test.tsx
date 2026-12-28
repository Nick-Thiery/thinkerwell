import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { getLessons, getSectionLessons, getSections } from '../../content';
import { courseSummaries } from '../../content/catalog';
import { I18nProvider } from '../../i18n';
import { GuidesPage } from './GuidesPage';

/** Teacher guides and answer keys (/educators/guides): the list the Educators page links to. */

const course = (id: string) => document.getElementById(id)!;

function renderAt(path = '/educators/guides', locale?: string) {
  const router = createMemoryRouter([{ path: '/educators/guides', element: <GuidesPage /> }], { initialEntries: [path] });
  const page = <RouterProvider router={router} />;
  render(locale ? <I18nProvider locale={locale}>{page}</I18nProvider> : page);
}

describe('the worksheet list', () => {
  it('links to every current lesson, without teacher guides or answer keys', async () => {
    renderAt('/educators/guides?print=1&section=geography');
    expect(screen.getByRole('heading', { level: 1, name: 'Print worksheets' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to courses' })).toHaveAttribute('href', '/courses');
    expect(course('our-world')).toHaveAttribute('open');
    expect(document.getElementById('guides-geography')?.closest('details')).toHaveAttribute('open');
    await screen.findByRole('heading', { name: 'Digital World' });
    const lessons = [...getLessons().map((lesson) => lesson.id), ...Object.values(courseSummaries).flatMap((course) => course.lessonIds)];
    const links = [...document.querySelectorAll('.tw-guides-lesson a')].map((link) => link.getAttribute('href'));
    expect(links.sort()).toEqual(lessons.map((id) => `/lesson/${id}/print`).sort());
    expect(document.querySelector('a[href^="/educators/"]')).toBeNull();
    expect(within(course('digital-world')).getByRole('link', { name: 'Print every lesson in Digital World' })).toHaveAttribute('href', '/course/digital-world/print');
  });
});

describe('the list of teacher guides', () => {
  it('has the four sections folded, each with its icon, name and lesson numbers', () => {
    renderAt();
    expect(screen.getByRole('heading', { level: 1, name: 'Teacher guides and answer keys' })).toBeInTheDocument();
    const folds = document.querySelectorAll('details.tw-guides-section');
    expect(folds).toHaveLength(4);
    for (const fold of folds) expect(fold).not.toHaveAttribute('open');
    expect(folds[0]).toHaveTextContent('History & Human Stories');
    expect(folds[0]).toHaveTextContent('Lessons 1–9');
    expect(screen.getByRole('link', { name: 'Back to the educators page' })).toHaveAttribute('href', '/educators');
  });

  it.each(getSections().map((section) => [section.id, section] as const))('%s: every lesson’s teacher guide and print view, then the answer key', (id, section) => {
    renderAt(`/educators/guides?section=${id}`);
    const fold = document.querySelector(`details.tw-guides-${id}`) as HTMLElement;
    expect(fold).toHaveAttribute('open');
    for (const lesson of getSectionLessons(id)) {
      expect(within(fold).getByText(`Lesson ${lesson.number}: ${lesson.title}`)).toBeInTheDocument();
      expect(within(fold).getByRole('link', { name: new RegExp(`^Teacher guide for Lesson ${lesson.number}:`) })).toHaveAttribute('href', `/educators/lesson/${lesson.id}`);
      expect(within(fold).getByRole('link', { name: new RegExp(`^Print Lesson ${lesson.number}:`) })).toHaveAttribute('href', `/lesson/${lesson.id}/print`);
    }
    expect(within(fold).getAllByRole('link', { name: /^Teacher guide for Lesson/ })).toHaveLength(section.lessons.length);
    expect(within(fold).getByRole('link', { name: `Answer key for the ${section.title} section check` })).toHaveAttribute('href', `/educators/section/${id}/answers`);
  });

  it('is in Indonesian on an Indonesian page, with the lessons in Indonesian too', async () => {
    renderAt('/educators/guides?section=geography', 'id');
    expect(await screen.findByRole('heading', { level: 1, name: 'Panduan guru dan kunci jawaban' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kembali ke halaman pendidik' })).toBeInTheDocument();
  });
});

describe('the other courses’ teacher guides', () => {
  it('lists every course in the course choice’s order, each with its lesson count and its own sections', async () => {
    renderAt();
    const names = ['Exploring Our World', 'Digital World', 'Southeast Asia Through Time', 'Art, Architecture and Society', 'World Geography: People and Places', 'World History', 'East Asian History'];
    await screen.findByRole('heading', { level: 2, name: 'Art, Architecture and Society' });
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(names);
    const dw = course('digital-world');
    expect(dw).toHaveTextContent('17 lessons');
    expect(within(dw).getByRole('link', { name: 'Print every lesson in Digital World' })).toHaveAttribute('href', '/course/digital-world/print');
    expect(within(dw).getByRole('link', { name: /^Teacher guide for Lesson 3: How AI learns/ })).toHaveAttribute('href', '/educators/lesson/dw-how-ai-learns');
    expect(within(dw).getAllByRole('link', { name: /^Answer key/ })).toHaveLength(4);
    const sat = course('southeast-asia-through-time');
    expect(within(sat).getAllByRole('link', { name: /^Answer key/ })).toHaveLength(4);
    expect(within(course('art-architecture-society')).getAllByRole('link', { name: /^Answer key/ })).toHaveLength(4);
    const wg = course('world-geography');
    expect(wg).toHaveTextContent('60 lessons');
    expect(within(wg).getAllByRole('link', { name: /^Answer key/ })).toHaveLength(12);
  });

  it('folds every course away until it is opened, or a link goes to it or to one of its sections', async () => {
    renderAt();
    await screen.findByRole('heading', { level: 2, name: 'East Asian History' });
    const folds = [...document.querySelectorAll('details.tw-guides-course')];
    expect(folds).toHaveLength(7);
    for (const fold of folds) expect(fold).not.toHaveAttribute('open');
    await userEvent.click(within(course('digital-world')).getByRole('heading', { level: 2 }));
    expect(course('digital-world')).toHaveAttribute('open');
    expect(course('our-world')).not.toHaveAttribute('open');
  });

  it.each([
    ['/educators/guides#world-history', 'world-history'],
    ['/educators/guides?section=who-builds-ai', 'digital-world'],
  ])('%s opens that course only', async (path, id) => {
    renderAt(path);
    await screen.findByRole('heading', { level: 2, name: 'East Asian History' });
    expect([...document.querySelectorAll('details.tw-guides-course[open]')].map((fold) => fold.id)).toEqual([id]);
  });
});
