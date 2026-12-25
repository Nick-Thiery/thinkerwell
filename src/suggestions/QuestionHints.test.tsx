import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { getLesson, getLessons, type ChoiceCheck } from '../content';
import { LessonPlayerProvider } from '../lesson';
import { ReadStage } from '../pages/lesson/read/ReadStage';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, emptyProgress, getStore, type LessonProgress } from '../storage';

const L10 = getLesson('towns-near-rivers')!;
const first = L10.read.checks[0] as ChoiceCheck;
const rightOption = first.options.find((o) => o.correct)!.text;
const wrongOption = first.options.find((o) => !o.correct)!.text;

async function setUp({ on = true, progress = {} }: { on?: boolean; progress?: Partial<LessonProgress> } = {}) {
  const store = await getStore();
  const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
  await store.setCurrentLearnerId(learner.id);
  await store.updateSettings({ suggestions: on });
  await store.putProgress({ ...emptyProgress(learner.id, L10.id), ...progress });
  render(
    <MemoryRouter initialEntries={[`/lesson/${L10.id}/read?part=check`]}>
      <LearnerSessionProvider>
        <LessonPlayerProvider lesson={L10} step="read">
          <ReadStage />
        </LessonPlayerProvider>
      </LearnerSessionProvider>
    </MemoryRouter>,
  );
  await screen.findByRole('heading', { name: 'Quick check' });
  return { opened: async () => (await store.getProgress(learner.id, L10.id))?.hintsOpened };
}

afterEach(async () => {
  cleanup();
  await deleteAllData();
});

describe('Give me a hint', () => {
  it('every Exploring Our World choice question has two hints and the part to read again', () => {
    for (const lesson of getLessons()) {
      for (const check of lesson.read.checks) {
        if (check.type !== 'choice') continue;
        expect(check.hints, lesson.id).toHaveLength(2);
        expect(check.hintPart, lesson.id).toBeLessThanOrEqual(lesson.read.sections.length);
      }
    }
  });

  it('opens one step per tap, moves focus to it, then offers the reading part; how many is saved', async () => {
    const user = userEvent.setup();
    const { opened } = await setUp();
    expect(screen.queryByText(first.hints![0]!)).not.toBeInTheDocument();

    await user.click((await screen.findAllByRole('button', { name: 'Give me a hint' }))[0]!);
    expect(screen.getByText(first.hints![0]!)).toBeVisible();
    expect(screen.queryByText(first.hints![1]!)).not.toBeInTheDocument();
    expect(document.activeElement).toHaveTextContent(first.hints![0]!);

    await user.click(screen.getByRole('button', { name: 'Another hint' }));
    expect(screen.getByText('Hint 2 of 2')).toBeVisible();
    expect(document.activeElement).toHaveTextContent(first.hints![1]!);
    await waitFor(async () => expect(await opened()).toEqual({ 0: 2 }));
    // Every hint opened: the idea explained another way is offered too.
    expect(screen.getByText('Explain it another way')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Read Part ${first.hintPart} again` }));
    expect(await screen.findByRole('heading', { name: L10.read.sections[first.hintPart! - 1]!.heading })).toHaveFocus();
  });

  it('stays after a wrong answer and goes once the question is right', async () => {
    const user = userEvent.setup();
    await setUp({ progress: { hintsOpened: { 0: 1 } } });
    expect(await screen.findByText(first.hints![0]!)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: new RegExp(wrongOption.slice(0, 20)) }));
    expect(screen.getByText(first.hints![0]!)).toBeVisible();
    await user.click(screen.getByRole('radio', { name: new RegExp(rightOption.slice(0, 20)) }));
    expect(screen.queryByText(first.hints![0]!)).not.toBeInTheDocument();
  });

  it('is not shown with Suggestions off', async () => {
    await setUp({ on: false, progress: { hintsOpened: { 0: 1 } } });
    expect(screen.queryByRole('button', { name: /hint/i })).not.toBeInTheDocument();
    expect(screen.queryByText(first.hints![0]!)).not.toBeInTheDocument();
  });
});
