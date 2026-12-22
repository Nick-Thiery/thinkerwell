import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, emptyProgress, getStore } from '../storage';
import StartCheckOffer from './StartCheckOffer';
import { StartingCheckPage } from './StartingCheckPage';
import { startingCheckIn } from './startingCheck';

const QUESTIONS = startingCheckIn('en').questions;

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/start-check']}>
      <LearnerSessionProvider>
        <StartingCheckPage />
      </LearnerSessionProvider>
    </MemoryRouter>,
  );
}

async function learner() {
  const store = await getStore();
  const amina = await store.addLearner({ name: 'Amina', colour: 'lemon' });
  await store.setCurrentLearnerId(amina.id);
  return { store, amina };
}

afterEach(async () => {
  cleanup();
  await deleteAllData();
});

describe('the starting check', () => {
  it('asks 8 questions without marking any answer, then saves them for the learner and suggests Simpler after few right', async () => {
    const user = userEvent.setup();
    const { store, amina } = await learner();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    for (const [i, q] of QUESTIONS.entries()) {
      expect(screen.getByRole('heading', { level: 1, name: `Question ${i + 1} of 8` })).toHaveFocus();
      expect(screen.getByText(q.question)).toBeInTheDocument();
      // A wrong option every time, and nothing says so.
      await user.click(screen.getByText(q.options.find((o) => !o.correct)!.text));
      expect(screen.queryByText(/Not quite|Correct/)).not.toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: i === 7 ? 'Finish' : 'Next question' }));
    }
    expect(screen.getByRole('heading', { level: 1, name: "Thanks, that's all 8 questions." })).toBeInTheDocument();
    expect(screen.queryByText(/\d of 8 right|score:/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use Simpler reading' }));
    expect(screen.getByRole('status')).toHaveTextContent('Simpler reading is on.');
    await waitFor(async () => {
      const saved = await store.getLearner(amina.id);
      expect(saved?.startingCheck?.attempts).toBe(1);
      expect(Object.keys(saved?.startingCheck?.latest.answers ?? {})).toHaveLength(8);
      expect(saved?.readingLevel).toBe('simpler');
    });
  });

  it('lets a question be left out, and keeps nothing for a guest', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText("You're looking around, so your answers won't be kept.")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start' }));
    for (let i = 0; i < 8; i++) await user.click(screen.getByRole('button', { name: i === 7 ? 'Finish' : 'Next question' }));
    expect(screen.getByText("Your answers weren't kept, because you're looking around.")).toBeInTheDocument();
    expect(await (await getStore()).listLearners()).toEqual([]);
  });

  it('can go back to the previous question, with the answer kept', async () => {
    const user = userEvent.setup();
    await learner();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Start' }));
    await user.click(screen.getByText(QUESTIONS[0]!.options[0]!.text));
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.click(screen.getByRole('button', { name: 'Previous question' }));
    expect(screen.getByRole('radio', { name: QUESTIONS[0]!.options[0]!.text })).toBeChecked();
  });
});

describe('the offer on the learner Home', () => {
  function renderOffer(props: Parameters<typeof StartCheckOffer>[0]) {
    return render(
      <MemoryRouter>
        <LearnerSessionProvider>
          <StartCheckOffer {...props} />
        </LearnerSessionProvider>
      </MemoryRouter>,
    );
  }

  it('is offered before any lesson is finished, links to the check, and "Skip for now" is remembered', async () => {
    const user = userEvent.setup();
    const { store, amina } = await learner();
    renderOffer({ learner: amina, lessonsDone: 0 });
    expect(await screen.findByRole('link', { name: 'Start' })).toHaveAttribute('href', '/start-check');
    await user.click(screen.getByRole('button', { name: 'Skip for now' }));
    expect(screen.queryByText('Find a good place to start')).not.toBeInTheDocument();
    await waitFor(async () => expect((await store.getLearner(amina.id))?.suggestions?.start?.response).toBe('no-thanks'));
  });

  it('is not offered once a lesson is finished or the check was taken', async () => {
    const { store, amina } = await learner();
    await store.putProgress({ ...emptyProgress(amina.id, 'towns-near-rivers'), completedAt: '2026-12-01T00:00:00.000Z' });
    const view = renderOffer({ learner: amina, lessonsDone: 1 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText('Find a good place to start')).not.toBeInTheDocument();
    view.unmount();
    const attempt = { answers: {}, finishedAt: '2026-12-01T00:00:00.000Z' };
    renderOffer({ learner: { ...amina, startingCheck: { first: attempt, latest: attempt, attempts: 1 } }, lessonsDone: 0 });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.queryByText('Find a good place to start')).not.toBeInTheDocument();
  });
});
