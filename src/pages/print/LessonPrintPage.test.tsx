import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import { getLesson, getLessons, getVisualUrl, type Lesson } from '../../content';
import { LearnerSessionProvider } from '../../session';
import { deleteAllData, getStore } from '../../storage';
import { LessonPrintPage } from './LessonPrintPage';

const REAL_L10 = getLesson('towns-near-rivers') as Lesson;
/** Lesson 10 without and with a made-up Advanced version, so these tests don't hang on a real one. */
const L10: Lesson = { ...REAL_L10, read: { ...REAL_L10.read, sections: REAL_L10.read.sections.map(({ heading, text, simpler }) => ({ heading, text, simpler })) } };
const WITH_ADVANCED: Lesson = { ...L10, read: { ...L10.read, sections: L10.read.sections.map((section, i) => ({ ...section, advanced: `Advanced part ${i + 1}. Floods made the soil fertile.` })) } };

function renderPrint(lesson: Lesson) {
  return render(<LessonPrintPage lesson={lesson} />, {
    wrapper: ({ children }) => {
      const router = createMemoryRouter([{ path: '*', element: <LearnerSessionProvider>{children}</LearnerSessionProvider> }]);
      return <RouterProvider router={router} />;
    },
  });
}

/** The first sentence of a text, enough to find it on the page. */
const opening = (text: string) => text.split(/(?<=[.?!])\s/)[0]!.replace(/\s+/g, ' ').trim();

describe('LessonPrintPage', () => {
  it('prints one reading level, Standard for nobody chosen, and Simpler or both on purpose', async () => {
    const user = userEvent.setup();
    renderPrint(L10);
    const levels = screen.getByRole('group', { name: 'Reading to print' });
    expect(within(levels).getByRole('button', { name: 'Standard' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { level: 2, name: 'Reading: Standard English' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: 'Reading: Simpler English' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 3, name: L10.read.sections[0]!.heading })).toHaveLength(1);

    await user.click(within(levels).getByRole('button', { name: 'Simpler' }));
    expect(screen.queryByRole('heading', { level: 2, name: 'Reading: Standard English' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Reading: Simpler English' })).toBeInTheDocument();
    // The choice is for the screen: it never goes on paper.
    expect(levels.closest('.tw-no-print')).not.toBeNull();
  });

  it('prints Advanced on its own where the lesson has it, and "both" is still Standard and Simpler', async () => {
    const user = userEvent.setup();
    renderPrint(WITH_ADVANCED);
    const levels = screen.getByRole('group', { name: 'Reading to print' });
    expect(within(levels).getAllByRole('button').map((b) => b.textContent)).toEqual(['Standard', 'Simpler', 'Advanced', 'Standard and Simpler']);
    await user.click(within(levels).getByRole('button', { name: 'Advanced' }));
    expect(screen.getAllByRole('heading', { level: 2, name: /^Reading:/ }).map((h) => h.textContent)).toEqual(['Reading: Advanced']);
    const sheet = () => screen.getByRole('article', { name: L10.title }).textContent ?? '';
    expect(sheet()).toContain('Advanced part 3.');
    expect(sheet()).not.toContain(opening(L10.read.sections[0]!.text));
    await user.click(within(levels).getByRole('button', { name: 'Standard and Simpler' }));
    expect(screen.getAllByRole('heading', { level: 2, name: /^Reading:/ })).toHaveLength(2);
    expect(sheet()).not.toContain('Advanced part');
  });

  it('prints Standard, as Standard, for a learner who chose Advanced in a lesson that has none', async () => {
    const store = await getStore();
    const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
    await store.updateLearner(learner.id, { readingLevel: 'advanced' });
    await store.setCurrentLearnerId(learner.id);
    renderPrint(L10);
    await waitFor(() => expect(within(screen.getByRole('group', { name: 'Reading to print' })).getByRole('button', { name: 'Standard' })).toHaveAttribute('aria-pressed', 'true'));
    expect(screen.getByRole('heading', { level: 2, name: 'Reading: Standard English' })).toBeInTheDocument();
    expect(screen.getByText((_, element) => element?.tagName === 'P' && !!element.textContent?.startsWith(opening(L10.read.sections[0]!.text)))).toBeInTheDocument();
    await deleteAllData();
  });

  it('has the lesson, both reading levels when asked, the key words, the picture and every task', async () => {
    const user = userEvent.setup();
    renderPrint(L10);
    await user.click(within(screen.getByRole('group', { name: 'Reading to print' })).getByRole('button', { name: 'Both' }));
    const sheet = screen.getByRole('article', { name: L10.title });
    const text = sheet.textContent?.replace(/\s+/g, ' ') ?? '';

    expect(screen.getByRole('heading', { level: 1, name: L10.title })).toBeInTheDocument();
    expect(text).toContain(L10.essentialQuestion);
    expect(text).toContain(L10.learningGoal);
    expect(text).toContain(L10.warmUp.question);

    // Both levels, every part.
    expect(screen.getByRole('heading', { level: 2, name: 'Reading: Standard English' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Reading: Simpler English' })).toBeInTheDocument();
    for (const part of L10.read.sections) {
      expect(screen.getAllByRole('heading', { level: 3, name: part.heading })).toHaveLength(2);
      expect(text).toContain(opening(part.text));
      expect(text).toContain(opening(part.simpler));
    }

    // Key words: listed with their meanings, and bold in the reading.
    for (const entry of L10.read.glossary) {
      expect(text).toContain(entry.definition);
      expect(text).toContain(entry.example);
    }
    expect(sheet.querySelectorAll('.tw-print-reading-text strong').length).toBeGreaterThan(0);

    // The picture, with its alt text, from this site.
    const picture = within(sheet).getByRole('img', { name: L10.visual!.alt });
    expect(picture).toHaveAttribute('src', getVisualUrl(L10.visual!.src));

    // The quick check and every task.
    for (const check of L10.read.checks) expect(text).toContain(check.question);
    for (const task of [L10.write.prompt, L10.speak.partnerTask, L10.speak.independentTask, L10.watch.beforeQuestion, L10.watch.afterQuestion]) {
      expect(text).toContain(task);
    }
    for (const starter of L10.write.sentenceStarters) expect(text).toContain(starter);
    for (const point of L10.watch.keyPoints) expect(text).toContain(point);
    for (const prompt of L10.reflect.prompts) expect(text).toContain(prompt.text);

    // Nothing from a video host: the video is only named.
    expect(sheet.innerHTML).not.toMatch(/youtube|ytimg/i);
  });

  it('offers Print and a way back to the lesson', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    renderPrint(L10);
    screen.getByRole('button', { name: 'Print' }).click();
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Back to the lesson' })).toHaveAttribute('href', '/lesson/towns-near-rivers/read');
  });

  it('renders every lesson', () => {
    for (const lesson of getLessons()) {
      const { unmount } = renderPrint(lesson);
      expect(screen.getByRole('heading', { level: 1, name: lesson.title })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { level: 3, name: lesson.read.sections[0]!.heading })).toHaveLength(1);
      unmount();
    }
  });
});

describe('/lesson/:id/print', () => {
  function renderAt(path: string) {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const router = createMemoryRouter(routes, { initialEntries: [path] });
    render(<RouterProvider router={router} />);
    return router;
  }

  it('shows the print view, titled for the lesson', async () => {
    renderAt('/lesson/towns-near-rivers/print');
    expect(await screen.findByRole('heading', { level: 1, name: L10.title })).toBeInTheDocument();
    await waitFor(() => expect(document.title).toBe('Lesson 10: print | Thinkerwell'));
  });

  it('redirects an old Base44 id', async () => {
    const router = renderAt('/lesson/l6/print');
    await waitFor(() => expect(router.state.location.pathname).toBe('/lesson/towns-near-rivers/print'));
  });

  it('is not found for an unknown lesson', async () => {
    renderAt('/lesson/nope/print');
    expect(await screen.findByRole('heading', { level: 1, name: "This page isn't here" })).toBeInTheDocument();
  });
});
