import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getLesson, type Lesson } from '../content';
import { courseSummaries } from '../content/catalog';
import { loadPreviewCourse } from '../courses/preview';
import { LearnerSessionProvider } from '../session';
import { deleteAllData, emptyProgress, getStore, type Learner } from '../storage';
import MyWordsCard from './MyWordsCard';

const L10 = getLesson('towns-near-rivers') as Lesson;

async function learnerWhoOpened(words: number[], lessonId: string = L10.id): Promise<Learner> {
  const store = await getStore();
  const learner = await store.addLearner({ name: 'Amina', colour: 'lemon' });
  await store.setCurrentLearnerId(learner.id);
  await store.putProgress({ ...emptyProgress(learner.id, lessonId), wordsOpened: words });
  // Two days later (the store stamps updatedAt with the time it saves): only Date is faked, so clicks still run.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(Date.now() + 2 * 86_400_000);
  return learner;
}

function renderCard(learner: Learner) {
  return render(
    <MemoryRouter>
      <LearnerSessionProvider>
        <MyWordsCard learner={learner} courseName={(id) => ({ node: <>{`Course ${id}`}</>, text: id })} />
      </LearnerSessionProvider>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  vi.useRealTimers();
  cleanup();
  await deleteAllData();
});

describe('My words', () => {
  it('brings back an opened word, shows its meaning on request, and spaces it out after "I knew it"', async () => {
    const user = userEvent.setup();
    const learner = await learnerWhoOpened([0, 1]);
    renderCard(learner);
    expect(await screen.findByRole('heading', { name: 'Words to practise' })).toBeInTheDocument();
    expect(screen.getByText('Word 1 of 2. Do you remember what it means?')).toBeInTheDocument();
    expect(screen.getByText(L10.read.glossary[0]!.word, { selector: '.tw-words-word' })).toBeInTheDocument();
    expect(screen.getByText(/^From Course our-world, Lesson 10:/)).toBeInTheDocument();
    expect(screen.queryByText(L10.read.glossary[0]!.definition)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show meaning' }));
    expect(screen.getByText(L10.read.glossary[0]!.definition)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'I knew it' }));
    expect(screen.getByText('Word 2 of 2. Do you remember what it means?')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Show meaning' }));
    await user.click(screen.getByRole('button', { name: 'Not yet' }));
    expect(screen.getByRole('status')).toHaveTextContent("That's all your words for now.");
    const store = await getStore();
    await waitFor(async () => {
      const words = (await store.getLearner(learner.id))?.words;
      expect(words?.[`${L10.id}:0`]?.box).toBe(2);
      expect(words?.[`${L10.id}:1`]?.box).toBe(1);
    });
  });

  it('shows nothing when no word is due', async () => {
    const learner = await learnerWhoOpened([]);
    renderCard(learner);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(screen.queryByRole('heading', { name: 'Words to practise' })).not.toBeInTheDocument();
  });

  it("brings back a word from another course, named with its course", async () => {
    const lessonId = courseSummaries['digital-world']!.lessonIds[0]!;
    const lesson = (await loadPreviewCourse('digital-world')).contentIn('en').getLesson(lessonId)!;
    const learner = await learnerWhoOpened([1], lessonId);
    renderCard(learner);
    expect(await screen.findByText(lesson.read.glossary[1]!.word, { selector: '.tw-words-word' })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(`^From Course digital-world, Lesson ${lesson.number}:`))).toBeInTheDocument();
  });
});
