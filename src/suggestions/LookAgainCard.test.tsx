import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { getQuizzes } from '../content';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, getStore, type Learner } from '../storage';
import LookAgainCard from './LookAgainCard';

function Where() {
  const location = useLocation();
  return <p data-testid="where">{location.pathname + location.search}</p>;
}

/** A learner who missed every "evidence" question in two section checks (and got the rest right). */
async function missedEvidence(): Promise<Learner> {
  const store = await getStore();
  const learner = await store.addLearner({ name: 'Leila', colour: 'lemon' });
  await store.setCurrentLearnerId(learner.id);
  for (const [i, quiz] of getQuizzes().slice(0, 2).entries()) {
    const answers = Object.fromEntries(
      quiz.questions.map((q) => {
        const right = q.options.findIndex((o) => o.correct);
        return [q.id, q.skill === 'evidence' ? (right + 1) % 3 : right];
      }),
    );
    await store.recordQuizAttempt(learner.id, quiz.section, { answers, score: 0, total: quiz.questions.length, finishedAt: `2026-12-1${i}T03:00:00.000Z` });
  }
  return (await store.getLearner(learner.id))!;
}

function renderCard(learner: Learner) {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <LearnerSessionProvider>
        <Routes>
          <Route path="*" element={<><LookAgainCard learner={learner} courseName={(id) => ({ node: <>{`Course ${id}`}</>, text: id })} /><Where /></>} />
        </Routes>
      </LearnerSessionProvider>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  await deleteAllData();
});

describe('Worth another look', () => {
  it('names the tricky skill, the lesson to look at again and a lesson in another course to practise it', async () => {
    const learner = await missedEvidence();
    renderCard(learner);
    expect(await screen.findByText('Worth another look: using evidence.', {}, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.getByText(/^Course our-world, Lesson \d+:/)).toBeInTheDocument();
    const practice = screen.getByRole('link');
    expect(practice).toHaveAttribute('href', expect.stringMatching(/^\/lesson\/.+\/read$/));
    expect(practice.textContent).not.toMatch(/^Course our-world/);
  });

  it('opens the lesson on its quick check and remembers the answer', async () => {
    const user = userEvent.setup();
    const learner = await missedEvidence();
    renderCard(learner);
    await user.click(await screen.findByRole('button', { name: 'Look again' }, { timeout: 5000 }));
    expect(screen.getByTestId('where').textContent).toMatch(/^\/lesson\/.+\/read\?part=check&another=1$/);
    const store = await getStore();
    await waitFor(async () => expect((await store.getLearner(learner.id))?.suggestions?.['look:evidence']?.response).toBe('took'));
  });

  it('shows nothing after "No thanks", or for a learner with too few answers', async () => {
    const user = userEvent.setup();
    const learner = await missedEvidence();
    const view = renderCard(learner);
    await user.click(await screen.findByRole('button', { name: 'No thanks' }, { timeout: 5000 }));
    const store = await getStore();
    await waitFor(async () => expect((await store.getLearner(learner.id))?.suggestions?.['look:evidence']?.response).toBe('no-thanks'));
    view.unmount();
    renderCard((await store.getLearner(learner.id))!);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByText(/Worth another look/)).not.toBeInTheDocument();

    cleanup();
    await deleteAllData();
    const fresh = await (await getStore()).addLearner({ name: 'Budi', colour: 'lemon' });
    renderCard(fresh);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByText(/Worth another look/)).not.toBeInTheDocument();
  });
});
