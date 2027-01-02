import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { getLesson, getLessons, type Lesson } from '../content';
import { LessonPlayerProvider } from '../lesson';
import { ReadStage } from '../pages/lesson/read/ReadStage';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, emptyProgress, getStore, type CheckAnswer, type ReadingLevel } from '../storage';

const L10 = getLesson('towns-near-rivers') as Lesson;
const right: CheckAnswer = { type: 'choice', selected: 0, correct: true, tries: 1 };
const wrong: CheckAnswer = { type: 'choice', selected: 1, correct: false, tries: 1 };

/** A learner who finished three lessons at `level` with these quick-check answers, on a device with Suggestions on or off. */
async function setUp({ answers, level = 'standard', on = true }: { answers: CheckAnswer[]; level?: ReadingLevel; on?: boolean }) {
  const store = await getStore();
  const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
  await store.setCurrentLearnerId(learner.id);
  await store.updateLearner(learner.id, { readingLevel: level });
  await store.updateSettings({ suggestions: on });
  const done = getLessons().slice(0, 3);
  for (const [i, lesson] of done.entries()) {
    const at = `2026-12-0${i + 1}T03:00:00.000Z`;
    await store.putProgress({
      ...emptyProgress(learner.id, lesson.id),
      stagesDone: ['read', 'write', 'speak', 'reflect'],
      checkAnswers: { 0: answers[0]!, 1: answers[1]! },
      startedAt: at,
      updatedAt: at,
      completedAt: at,
      readLevel: level,
    });
  }
  return { store, learner };
}

function renderRead() {
  return render(
    <MemoryRouter initialEntries={[`/lesson/${L10.id}/read`]}>
      <LearnerSessionProvider>
        <LessonPlayerProvider lesson={L10} step="read">
          <ReadStage />
        </LessonPlayerProvider>
      </LearnerSessionProvider>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  await deleteAllData();
});

describe('the reading-level suggestion', () => {
  it('suggests Simpler after three tricky lessons, explains why, and switches when taken', async () => {
    const user = userEvent.setup();
    const { store, learner } = await setUp({ answers: [wrong, wrong] });
    renderRead();
    expect(await screen.findByText(/Want to try Simpler reading\?/)).toBeInTheDocument();
    await user.click(screen.getByText('Why this suggestion?'));
    expect(screen.getByText(/some quick-check questions in your last 3 lessons were tricky/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Use Simpler reading' }));
    expect(screen.queryByText(/Want to try Simpler reading\?/)).not.toBeInTheDocument();
    await waitFor(async () => expect((await store.getLearner(learner.id))?.readingLevel).toBe('simpler'));
    await waitFor(async () => expect((await store.getLearner(learner.id))?.suggestions?.['reading:simpler']).toMatchObject({ response: 'took', lessonsDone: 3 }));
  });

  it('never moves a learner who chose Advanced, even in a lesson that has only the other two', async () => {
    const { store, learner } = await setUp({ answers: [wrong, wrong] });
    await store.updateLearner(learner.id, { readingLevel: 'advanced' });
    renderRead();
    expect(await screen.findByRole('toolbar', { name: 'Reading tools' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.queryByText(/Want to try Simpler reading\?/)).not.toBeInTheDocument();
    expect((await store.getLearner(learner.id))?.readingLevel).toBe('advanced');
  });

  it('offers Standard after three easy lessons at Simpler', async () => {
    await setUp({ answers: [right, right], level: 'simpler' });
    renderRead();
    expect(await screen.findByText(/Want to try Standard reading\?/)).toBeInTheDocument();
  });

  it('waits three more lessons after "No thanks", and keeps the level', async () => {
    const user = userEvent.setup();
    const { store, learner } = await setUp({ answers: [wrong, wrong] });
    const view = renderRead();
    await user.click(await screen.findByRole('button', { name: 'Keep Standard' }));
    await waitFor(async () => expect((await store.getLearner(learner.id))?.suggestions?.['reading:simpler']?.response).toBe('no-thanks'));
    expect((await store.getLearner(learner.id))?.readingLevel).toBe('standard');
    view.unmount();
    renderRead();
    await screen.findByRole('heading', { level: 2 });
    expect(screen.queryByText(/Want to try Simpler reading\?/)).not.toBeInTheDocument();
  });

  it('shows nothing where Settings has Suggestions off, or with a middle result', async () => {
    await setUp({ answers: [wrong, wrong], on: false });
    renderRead();
    await screen.findByRole('heading', { level: 2 });
    expect(screen.queryByText(/Simpler reading\?/)).not.toBeInTheDocument();
    cleanup();
    await deleteAllData();
    await setUp({ answers: [right, wrong] });
    renderRead();
    await screen.findByRole('heading', { level: 2 });
    expect(screen.queryByText(/reading\?/)).not.toBeInTheDocument();
  });
});

describe('My words: the glossary words a learner opens', () => {
  it('are saved with the lesson, by their index in the glossary, once each', async () => {
    const user = userEvent.setup();
    const store = await getStore();
    const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
    await store.setCurrentLearnerId(learner.id);
    renderRead();
    const term = (await screen.findAllByRole('button', { name: /fertile/ }))[0]!;
    await user.click(term);
    await user.click(term);
    await user.click(term);
    const index = L10.read.glossary.findIndex((e) => e.word === 'fertile');
    await waitFor(async () => expect((await store.getProgress(learner.id, L10.id))?.wordsOpened).toEqual([index]));
  });
});
