import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { getLesson, getLessons, type Lesson } from '../content';
import { LessonPlayerProvider } from '../lesson';
import { ReadStage } from '../pages/lesson/read/ReadStage';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, emptyProgress, getStore, type CheckAnswer } from '../storage';

const L10 = getLesson('towns-near-rivers') as Lesson & { read: { anotherWay?: string } };
const right: CheckAnswer = { type: 'choice', selected: 0, correct: true, tries: 1 };
const secondTry: CheckAnswer = { type: 'choice', selected: 0, correct: true, tries: 2 };

async function setUp({ answers, on = true }: { answers: Record<number, CheckAnswer>; on?: boolean }) {
  const store = await getStore();
  const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
  await store.setCurrentLearnerId(learner.id);
  await store.updateSettings({ suggestions: on });
  await store.putProgress({ ...emptyProgress(learner.id, L10.id), checkAnswers: answers });
}

function renderCheck(search = '?part=check') {
  return render(
    <MemoryRouter initialEntries={[`/lesson/${L10.id}/read${search}`]}>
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

describe('Explain it another way', () => {
  it('every Exploring Our World lesson has one', () => {
    for (const lesson of getLessons()) expect((lesson.read as { anotherWay?: string }).anotherWay, lesson.id).toBeTruthy();
  });

  it('is folded under the quick check once a question was not right the first time', async () => {
    await setUp({ answers: { 0: right, 1: secondTry } });
    renderCheck();
    const summary = await screen.findByText('Explain it another way');
    const text = screen.getByText(L10.read.anotherWay!);
    expect(text).not.toBeVisible();
    summary.click();
    expect(text).toBeVisible();
  });

  it('is open when the learner came from "Worth another look"', async () => {
    await setUp({ answers: {} });
    renderCheck('?part=check&another=1');
    expect(await screen.findByText(L10.read.anotherWay!)).toBeVisible();
  });

  it('is not shown when every question was right the first time, or with Suggestions off', async () => {
    await setUp({ answers: { 0: right, 1: right } });
    const view = renderCheck();
    expect(await screen.findByRole('heading', { name: 'Quick check' })).toBeInTheDocument();
    expect(screen.queryByText('Explain it another way')).not.toBeInTheDocument();
    view.unmount();
    await deleteAllData();
    await setUp({ answers: { 0: secondTry }, on: false });
    renderCheck('?part=check&another=1');
    expect(await screen.findByRole('heading', { name: 'Quick check' })).toBeInTheDocument();
    expect(screen.queryByText('Explain it another way')).not.toBeInTheDocument();
  });
});
