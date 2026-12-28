import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLessons } from '../../content';
import { courseSummaries } from '../../content/catalog';
import { connectServiceWorker, resetServiceWorkerForTests } from '../../offline';
import { emptyProgress, type Learner, type LessonProgress } from '../../storage';
import { I18nProvider, LOCALES } from '../../i18n';
import { LearnerSessionProvider } from '../../session';
import { deleteAllData } from '../../storage';
import { LearnerDashboard } from './LearnerDashboard';

const learner: Learner = { id: 'a', name: 'Amina', colour: 'lemon', createdAt: '2026-09-01T00:00:00.000Z' };
// These tests are about the dashboard's cards, not its language choice
// (src/app/LanguageChoice.test.tsx), which needs a learner session: offer
// English alone so it doesn't show.
const englishOnly = [LOCALES[0]!];

function renderDashboard() {
  return render(
    <I18nProvider offered={englishOnly}>
      <LearnerSessionProvider>
        <MemoryRouter>
          <LearnerDashboard learner={learner} progress={new Map()} />
        </MemoryRouter>
      </LearnerSessionProvider>
    </I18nProvider>,
  );
}

/** A service worker whose registration has (or hasn't yet) an active worker. */
async function connect(active: boolean): Promise<() => void> {
  let disconnect: () => void = () => undefined;
  await act(async () => {
    disconnect = connectServiceWorker({
      workbox: {
        addEventListener: vi.fn(),
        register: () => Promise.resolve({ active: active ? {} : null } as ServiceWorkerRegistration),
        update: () => Promise.resolve(),
      },
      isControlled: () => active,
      reload: vi.fn(),
      isOnline: () => true,
      isVisible: () => true,
    });
    await Promise.resolve();
  });
  return disconnect;
}

afterEach(async () => {
  resetServiceWorkerForTests();
  await deleteAllData();
});

describe('LearnerDashboard: offline badge', () => {
  it('counts the lessons that work offline once the site is on the device', async () => {
    const disconnect = await connect(true);
    renderDashboard();
    // Here nothing else is kept on the device, so only Our World's 24 of all 296 are ready.
    expect(await screen.findByText('24 of 296 lessons ready offline')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Save all courses for offline use' })).toHaveAttribute('href', '/settings#course-files');
    expect(screen.getByText(/Save all courses in Settings first\. Videos need internet/)).toBeInTheDocument();
    expect(screen.getByText('Saved on this device')).toBeInTheDocument();
    disconnect();
  });

  it('says the lessons are being saved on the first visit', async () => {
    const disconnect = await connect(false);
    renderDashboard();
    expect(await screen.findByText('Saving lessons for offline use')).toBeInTheDocument();
    expect(screen.queryByText(/ready offline|work offline/)).not.toBeInTheDocument();
    disconnect();
  });

  it('claims nothing where this browser can’t keep the course offline', () => {
    renderDashboard();
    expect(screen.queryByText(/offline/)).not.toBeInTheDocument();
    expect(screen.getByText('Saved on this device')).toBeInTheDocument();
  });
});


describe('LearnerDashboard: progress, next step and courses', () => {
  const ourWorld = getLessons();
  const dwIds = courseSummaries['digital-world']!.lessonIds;
  const done = (id: string, at: string): LessonProgress => ({
    ...emptyProgress('a', id),
    stagesDone: ['read', 'write', 'speak', 'reflect'],
    completedAt: at,
    updatedAt: at,
  });

  function renderWith(progress: Map<string, LessonProgress>) {
    return render(
      <I18nProvider offered={englishOnly}>
        <LearnerSessionProvider>
          <MemoryRouter>
            <LearnerDashboard learner={learner} progress={progress} />
          </MemoryRouter>
        </LearnerSessionProvider>
      </I18nProvider>,
    );
  }

  it('starts a new learner with one button to the first lesson, the other courses beside it, and no empty progress bar', async () => {
    renderWith(new Map());
    expect(await screen.findByRole('heading', { level: 1, name: 'Hi Amina' })).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    // The card's eyebrow, and Exploring Our World's badge in "Your courses".
    expect(screen.getAllByText('Start here')).toHaveLength(2);
    expect(screen.getByRole('heading', { level: 2, name: ourWorld[0]!.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start lesson/ })).toHaveAttribute('href', `/lesson/${ourWorld[0]!.id}/read`);
    expect(screen.getByRole('button', { name: 'Choose a course' })).toBeInTheDocument();
    expect(screen.getByText('Nothing saved yet. Your writing and reflections show up here once you start.')).toBeInTheDocument();
  });

  it('shows the progress of the course the learner is in, by name', () => {
    renderWith(new Map([[dwIds[0]!, done(dwIds[0]!, '2026-09-05T00:00:00.000Z')], [ourWorld[0]!.id, done(ourWorld[0]!.id, '2026-09-02T00:00:00.000Z')]]));
    const card = screen.getByRole('region', { name: 'Your progress' });
    expect(within(card).getByText('Digital World')).toBeInTheDocument();
    expect(within(card).getByText('1 of 17 lessons completed')).toBeInTheDocument();
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuemax', '17');
  });

  it('keeps the mascot decorative', () => {
    renderWith(new Map([[ourWorld[0]!.id, done(ourWorld[0]!.id, '2026-09-02T00:00:00.000Z')]]));
    const bar = screen.getByRole('progressbar');
    const mascot = bar.querySelector('img');
    expect(mascot).toHaveAttribute('aria-hidden', 'true');
    expect(mascot).toHaveAttribute('alt', '');
  });

  it('groups available courses by subject and keeps progress and links attached to the right course', () => {
    renderWith(new Map([[ourWorld[0]!.id, done(ourWorld[0]!.id, '2026-09-02T00:00:00.000Z')]]));
    const subjects = [
      ['Social studies foundations', [['/course', '1 of 24 lessons']]],
      ['History', [['/course/southeast-asia-through-time', '60 lessons'], ['/course/world-history', '60 lessons'], ['/course/east-asian-history', '55 lessons']]],
      ['Geography', [['/course/world-geography', '60 lessons']]],
      ['Arts and culture', [['/course/art-architecture-society', '20 lessons']]],
      ['Technology and society', [['/course/digital-world', '17 lessons']]],
    ] as const;
    for (const [name, courses] of subjects) {
      const rows = within(screen.getByRole('list', { name })).getAllByRole('listitem');
      expect(rows).toHaveLength(courses.length);
      for (const [index, [href, count]] of courses.entries()) {
        const row = within(rows[index]!);
        expect(row.getByRole('link')).toHaveAttribute('href', href);
        expect(row.getByText(count)).toBeInTheDocument();
      }
    }
    expect(screen.getByText('1 of 24 lessons completed')).toBeInTheDocument();
  });

  it('identifies the introductory course and shows the focused courses with descriptions', () => {
    renderWith(new Map());
    expect(screen.getByText('Start with the foundations. Explore a subject further.')).toBeInTheDocument();
    const intro = within(screen.getByRole('list', { name: 'Social studies foundations' }));
    expect(intro.getByText('Start here')).toBeInTheDocument();
    expect(intro.getByText(/^Explore the foundations of history/)).toBeInTheDocument();
    const history = within(screen.getByRole('list', { name: 'History' }));
    expect(history.getAllByRole('link')).toHaveLength(3);
    const geography = within(screen.getByRole('list', { name: 'Geography' }));
    expect(geography.getByText(/^Build a deeper understanding of how places work/)).toBeInTheDocument();
  });

  it('resumes the lesson touched most recently, in any course, at its step', () => {
    const started: LessonProgress = { ...emptyProgress('a', dwIds[2]!), stagesDone: ['read'], currentStage: 'write', updatedAt: '2026-09-05T00:00:00.000Z' };
    renderWith(new Map([[ourWorld[0]!.id, done(ourWorld[0]!.id, '2026-09-02T00:00:00.000Z')], [dwIds[2]!, started]]));
    expect(screen.getByText('Resume here')).toBeInTheDocument();
    expect(screen.getByText('Pick up where you left off.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Resume lesson/ })).toHaveAttribute('href', `/lesson/${dwIds[2]}/write`);
  });

  it('goes on to the next lesson of the course just finished', () => {
    renderWith(new Map([[dwIds[0]!, done(dwIds[0]!, '2026-09-05T00:00:00.000Z')], [ourWorld[0]!.id, done(ourWorld[0]!.id, '2026-09-02T00:00:00.000Z')]]));
    expect(screen.getByText('Resume here')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Start lesson/ })).toHaveAttribute('href', `/lesson/${dwIds[1]}/read`);
  });

  it('asks to choose a course when the course just finished has no lesson left', () => {
    const progress = new Map(dwIds.map((id, index) => [id, done(id, `2026-09-0${1 + (index % 8)}T00:00:00.000Z`)]));
    progress.set(dwIds[3]!, done(dwIds[3]!, '2026-10-01T00:00:00.000Z'));
    renderWith(progress);
    expect(screen.getByText('Choose a course to start learning.')).toBeInTheDocument();
    expect(screen.getByText('17 of 17 lessons')).toBeInTheDocument();
  });

  it('says "Keep exploring" once all 296 lessons are finished', () => {
    const every = [...ourWorld.map((l) => l.id), ...Object.values(courseSummaries).flatMap((c) => [...c.lessonIds])];
    renderWith(new Map(every.map((id) => [id, done(id, '2026-09-02T00:00:00.000Z')])));
    expect(screen.getByText('296 of 296 lessons completed')).toBeInTheDocument();
    expect(screen.getByText('Keep exploring')).toBeInTheDocument();
    expect(screen.queryByText('Resume here')).not.toBeInTheDocument();
  });

  it('previews the latest writing from any course in "My journal"', () => {
    const written: LessonProgress = { ...emptyProgress('a', dwIds[0]!), writing: { ...emptyProgress('a', dwIds[0]!).writing, text: 'AI learns from many examples.' }, updatedAt: '2026-09-05T00:00:00.000Z' };
    renderWith(new Map([[dwIds[0]!, written]]));
    expect(screen.getByRole('heading', { name: 'My journal' })).toBeInTheDocument();
    expect(screen.getByText('AI learns from many examples.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open my journal' })).toHaveAttribute('href', '/journal');
  });

  it('moves to the course list when "Choose a course" is pressed', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWith(new Map());
    await userEvent.click(screen.getByRole('button', { name: 'Choose a course' }));
    expect(screen.getByRole('heading', { name: 'Your courses' })).toHaveFocus();
  });
});
