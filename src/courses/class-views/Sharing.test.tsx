import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import words from 'virtual:thinkerwell/messages/classViews';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetail, ViewLearner } from '../../classes/protocol';
import type { SharedData, ShareKind } from '../../classes/sharing';
import { getLesson } from '../../content';
import { useI18n, withWords, type I18nContextValue } from '../../i18n';
import type { FlatCourses } from './courses';
import { LearnerWorkSection, SharingPanel } from './Sharing';

// Each class chooses what it shares besides progress (docs/notes/online-classes.md, "What each class shares").

const LESSON = 'towns-near-rivers';
const COURSES: FlatCourses = {
  courses: [{ id: 'our-world', title: 'Exploring Our World', sections: [{ id: 'geography', title: 'Geography', lessonIds: [LESSON], hasCheck: true }], lessonCount: 1 }],
  lessons: new Map([[LESSON, { id: LESSON, number: 10, title: 'Why do people build towns near rivers?', courseId: 'our-world', sectionId: 'geography' }]]),
  sections: new Map([['geography', { id: 'geography', title: 'Geography', lessonIds: [LESSON], hasCheck: true, courseId: 'our-world' }]]),
};

const learner = (agreed: ShareKind[]): ViewLearner => ({
  id: 'a', name: 'Amira', number: 1, language: 'en', readingLevel: null, joinedAt: '2026-12-20T03:00:00Z', lastActiveAt: null, progress: [], checks: [], agreed,
});
const detail = (sharing: ShareKind[]): ClassDetail => ({
  id: 'c', name: 'Morning group', code: 'K7M-Q4P', orgName: 'Test org', createdAt: '2026-12-20T02:00:00Z', archived: false, sharing, learners: [],
});

function WithWords({ children }: { children: (i18n: I18nContextValue) => React.ReactNode }) {
  return <>{children(withWords(useI18n(), words))}</>;
}

function answerWith(body: unknown) {
  const fetched = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(new Response(JSON.stringify(body))));
  vi.stubGlobal('fetch', fetched);
  return fetched;
}
afterEach(() => vi.unstubAllGlobals());

describe('the switches', () => {
  it('start off, with progress always on and recordings never offered', () => {
    render(<WithWords>{(i18n) => <SharingPanel detail={detail([])} access={{ linkKey: 'k' }} onChanged={() => {}} i18n={i18n} />}</WithWords>);
    const switches = screen.getAllByRole('switch');
    expect(switches.map((s) => s.getAttribute('aria-checked'))).toEqual(['false', 'false', 'false']);
    expect(screen.getByRole('switch', { name: 'Scores' })).toBeInTheDocument();
    expect(screen.queryByRole('switch', { name: 'Progress' })).not.toBeInTheDocument();
    expect(screen.getByText('Always on')).toBeInTheDocument();
    expect(screen.getByText(/Voice recordings are never shared/)).toBeInTheDocument();
  });

  it('ask before turning on, then tell the server which class and kind', async () => {
    const fetched = answerWith({ sharing: ['writing'] });
    const changed = vi.fn();
    render(<WithWords>{(i18n) => <SharingPanel detail={detail([])} access={{ linkKey: 'k', classId: 'c' }} onChanged={changed} i18n={i18n} />}</WithWords>);
    await userEvent.click(screen.getByRole('switch', { name: 'Writing' }));
    expect(fetched).not.toHaveBeenCalled();
    expect(screen.getByText(/parents or guardians have given permission/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Turn on' }));
    await waitFor(() => expect(changed).toHaveBeenCalled());
    expect(JSON.parse(fetched.mock.calls[0]![1]!.body as string)).toEqual({ action: 'program.setSharing', classId: 'c', kind: 'writing', on: true });
  });

  it('say that turning off deletes what was shared', async () => {
    const fetched = answerWith({ sharing: [] });
    render(<WithWords>{(i18n) => <SharingPanel detail={detail(['scores'])} access={{ linkKey: 'k' }} onChanged={() => {}} i18n={i18n} />}</WithWords>);
    await userEvent.click(screen.getByRole('switch', { name: 'Scores' }));
    expect(screen.getByText(/is deleted from Thinkerwell's server/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Turn off' }));
    await waitFor(() => expect(fetched).toHaveBeenCalled());
    expect(JSON.parse(fetched.mock.calls[0]![1]!.body as string)).toEqual({ action: 'class.setSharing', kind: 'scores', on: false });
  });
});

describe("a learner's shared work", () => {
  const show = (sharing: ShareKind[], agreed: ShareKind[]) =>
    render(<WithWords>{(i18n) => <LearnerWorkSection detail={detail(sharing)} learner={learner(agreed)} access={{ linkKey: 'k' }} courses={COURSES} i18n={i18n} />}</WithWords>);

  it('is not mentioned in a class that shares progress only', () => {
    const { container } = show([], []);
    expect(container).toBeEmptyDOMElement();
  });

  it('says plainly when the learner has not agreed, with nothing to open', () => {
    show(['scores', 'writing'], []);
    expect(screen.getByText(/hasn't agreed to share: Scores and Writing/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is asked for only when opened, and shows the question, what they chose and what they wrote', async () => {
    const lesson = getLesson(LESSON)!;
    const index = lesson.read.checks.findIndex((check) => check.type === 'choice');
    const check = lesson.read.checks[index]!;
    if (check.type !== 'choice') throw new Error('no choice question');
    const right = check.options.findIndex((option) => option.correct);
    const shared: SharedData[] = [
      { kind: 'scores', scope: 'section', id: 'geography', data: { latest: 7, total: 10, best: 9, bestTotal: 10 } },
      { kind: 'answers', scope: 'lesson', id: LESSON, data: { chosen: { [String(index)]: right } } },
      { kind: 'writing', scope: 'lesson', id: LESSON, data: { text: 'Rivers carry <b>boats</b>.', reflections: { '0': 'Clean water.' }, thoughts: {} } },
    ];
    const fetched = answerWith({ learnerId: 'a', shared });
    show(['scores', 'answers', 'writing'], ['scores', 'answers', 'writing']);
    expect(fetched).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'See their work' }));
    expect(await screen.findByText('Rivers carry <b>boats</b>.')).toBeInTheDocument();
    expect(screen.getByText('Clean water.')).toBeInTheDocument();
    expect(screen.getByText('Latest: 7 of 10. Best: 9 of 10.')).toBeInTheDocument();
    const answer = screen.getByText(check.question).closest('li')!;
    expect(within(answer).getByText(check.options[right]!.text)).toBeInTheDocument();
    expect(within(answer).getByText('Right')).toBeInTheDocument();
  });
});
