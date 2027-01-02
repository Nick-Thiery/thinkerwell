import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getLesson, getLessonSection, type Lesson } from '../../../content';
import { findLocale, I18nProvider, type LoadedLocale } from '../../../i18n';
import { LessonPlayerTestProvider, type LessonPlayerValue } from '../../../lesson';
import { DEFAULT_SETTINGS, emptyProgress, type DeviceSettings, type ReadingLevel } from '../../../storage';
import { fakeVoice, mockSpeechSynthesis, restoreSpeechMocks } from '../../../test/speechMocks';
import { setAudioFetchForTests } from '../../../audio/load';
import { setRecordingsForTests } from '../../../audio/recordings';
import { piecesHash } from '../../../audio/textHash';
import { HEADING_PAUSE_MS, listenPieces, sentenceRanges } from './readingPieces';
import { ReadStage } from './ReadStage';

const L10 = getLesson('towns-near-rivers') as Lesson;
const [S1, S2, S3] = L10.read.sections as [Lesson['read']['sections'][number], Lesson['read']['sections'][number], Lesson['read']['sections'][number]];

function sentences(text: string): string[] {
  return sentenceRanges(text).map((r) => text.slice(r.start, r.end));
}

/** A heading as Listen says it: with a full stop, so voices say it as a finished phrase. */
const said = (heading: string) => `${heading}.`;

/** Ends the heading being read, and the short silence after it: the first sentence starts. */
function finishHeading(speech: { finish: () => void }) {
  act(() => {
    speech.finish();
    vi.advanceTimersByTime(HEADING_PAUSE_MS);
  });
}

let savedSettings: DeviceSettings = DEFAULT_SETTINGS;

function LocationProbe() {
  return <p data-testid="search">{useLocation().search}</p>;
}

/** Lesson 10 with a made-up Advanced version. */
const WITH_ADVANCED: typeof L10 = { ...L10, read: { ...L10.read, sections: L10.read.sections.map((section, i) => ({ ...section, advanced: `Advanced part ${i + 1} starts here. Then it goes on.` })) } };

function Harness({ level = 'standard', initialSettings = DEFAULT_SETTINGS, lesson = L10 }: { level?: ReadingLevel; initialSettings?: DeviceSettings; lesson?: typeof L10 }) {
  const [readingLevel, setReadingLevel] = useState<ReadingLevel>(level);
  const [settings, setSettings] = useState<DeviceSettings>(initialSettings);
  const value: LessonPlayerValue = {
    lesson,
    section: getLessonSection(lesson),
    step: 'read',
    status: 'ready',
    mode: 'learner',
    saving: true,
    progress: emptyProgress('learner-1', L10.id),
    saveError: false,
    update: () => undefined,
    flush: () => Promise.resolve(),
    stageEvent: () => undefined,
    readingLevel,
    chosenReadingLevel: readingLevel,
    setReadingLevel,
    settings,
    setListeningSpeed: (listeningSpeed) =>
      setSettings((current) => {
        savedSettings = { ...current, listeningSpeed };
        return savedSettings;
      }),
    seedOwner: 'learner-1',
    goTo: () => undefined,
  };
  return (
    <LessonPlayerTestProvider value={value}>
      <ReadStage />
      <LocationProbe />
    </LessonPlayerTestProvider>
  );
}

function renderRead(search = '', level?: ReadingLevel, initialSettings?: DeviceSettings, lesson?: typeof L10) {
  return render(
    <MemoryRouter initialEntries={[`/lesson/${L10.id}/read${search}`]}>
      <Harness level={level} initialSettings={initialSettings} lesson={lesson} />
    </MemoryRouter>,
  );
}

const listenTool = () => screen.getByRole('button', { name: 'Listen' });
const listenBar = () => screen.queryByRole('group', { name: /Reading aloud/ });
const marked = () => document.querySelector('mark.tw-speaking')?.textContent ?? null;
/** Every marked piece of the sentence, in order (a glossary word in it carries its own mark). */
const allMarked = () => Array.from(document.querySelectorAll('mark.tw-speaking'), (mark) => mark.textContent).join('');

beforeEach(() => {
  // The silence after a heading is a timer; everything else runs as it would.
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  restoreSpeechMocks();
  savedSettings = DEFAULT_SETTINGS;
});

describe('Listen', () => {
  it('is hidden where the browser has no speech', () => {
    renderRead();
    expect(screen.getByRole('toolbar', { name: 'Reading tools' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument();
  });

  it('is hidden when every English voice needs the internet', () => {
    mockSpeechSynthesis([fakeVoice('en-US', { local: false, name: 'Google US English' }), fakeVoice('fr-FR')]);
    renderRead();
    expect(screen.queryByRole('button', { name: 'Listen' })).not.toBeInTheDocument();
  });

  it('comes first in the reading tools and reads the part aloud, sentence by sentence, with a local voice', async () => {
    const user = userEvent.setup();
    const voice = fakeVoice('en-GB');
    const speech = mockSpeechSynthesis([fakeVoice('en-US', { local: false }), voice]);
    renderRead();
    const tools = within(screen.getByRole('toolbar', { name: 'Reading tools' })).getAllByRole('button');
    expect(tools[0]).toBe(listenTool());
    expect(listenTool()).toHaveAttribute('aria-pressed', 'false');
    expect(listenBar()).not.toBeInTheDocument();

    await user.click(listenTool());
    expect(listenTool()).toHaveAttribute('aria-pressed', 'true');
    expect(listenBar()).toHaveAccessibleName('Reading aloud · part 1 of 3');
    expect(speech.spoken[0]?.text).toBe(said(S1.heading));
    expect(speech.spoken[0]?.voice).toBe(voice);
    expect(marked()).toBeNull();

    // A short silence after the heading, then the first sentence.
    const expected = sentences(S1.text);
    act(() => speech.finish());
    expect(speech.spoken).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(HEADING_PAUSE_MS);
    });
    expect(speech.spoken[1]?.text).toBe(expected[0]);
    expect(marked()).toBe(expected[0]);
    expect(document.querySelectorAll('mark.tw-speaking')).toHaveLength(1);
    act(() => speech.finish());
    expect(marked()).toBe(expected[1]);
  });

  it('pauses, plays the same sentence again, and changes speed', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead();
    await user.click(listenTool());
    finishHeading(speech);
    const first = sentences(S1.text)[0];

    await user.click(within(listenBar()!).getByRole('button', { name: 'Pause' }));
    expect(speech.cancel).toHaveBeenCalled();
    expect(within(listenBar()!).getByRole('button', { name: 'Play' })).toBeInTheDocument();
    const count = speech.spoken.length;
    await user.click(within(listenBar()!).getByRole('button', { name: 'Play' }));
    expect(speech.spoken).toHaveLength(count + 1);
    expect(speech.spoken.at(-1)?.text).toBe(first);
    expect(speech.spoken.at(-1)?.rate).toBe(1);

    await user.click(within(listenBar()!).getByRole('button', { name: 'Slow' }));
    expect(speech.spoken.at(-1)?.text).toBe(first);
    expect(speech.spoken.at(-1)?.rate).toBe(0.8);
    expect(savedSettings.listeningSpeed).toBe('slow');
    expect(within(listenBar()!).getByRole('button', { name: 'Slow' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('Stop hides the bar and puts focus back on Listen', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead();
    await user.click(listenTool());
    finishHeading(speech);
    await user.click(within(listenBar()!).getByRole('button', { name: 'Stop' }));
    expect(listenBar()).not.toBeInTheDocument();
    expect(marked()).toBeNull();
    expect(listenTool()).toHaveFocus();
    expect(listenTool()).toHaveAttribute('aria-pressed', 'false');
    // Late events from the cancelled sentence change nothing.
    speech.spoken.at(-1)?.onend?.({});
    expect(speech.spoken).toHaveLength(2);

    // Pressing Listen again while on also stops.
    await user.click(listenTool());
    await user.click(listenTool());
    expect(listenBar()).not.toBeInTheDocument();
  });

  it('reads the Simpler version when it is on, and starts the part again when the level changes', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead('', 'simpler');
    await user.click(listenTool());
    finishHeading(speech);
    expect(marked()).toBe(sentences(S1.simpler)[0]);

    await user.click(within(screen.getByRole('group', { name: 'Reading level' })).getByRole('button', { name: 'Standard' }));
    expect(speech.spoken.at(-1)?.text).toBe(said(S1.heading));
    finishHeading(speech);
    expect(marked()).toBe(sentences(S1.text)[0]);
  });

  it('reads Advanced, and never goes on with the Standard words after the switch', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead('?part=2', 'standard', undefined, WITH_ADVANCED);
    await user.click(listenTool());
    finishHeading(speech);
    expect(marked()).toBe(sentences(S2.text)[0]);

    const before = speech.spoken.length;
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    expect(marked()).toBeNull();
    finishHeading(speech);
    expect(marked()).toBe('Advanced part 2 starts here.');
    act(() => speech.finish());
    act(() => speech.finish());
    // On to part 3, still Advanced.
    expect(screen.getByTestId('search')).toHaveTextContent('?part=3');
    finishHeading(speech);
    expect(marked()).toBe('Advanced part 3 starts here.');
    expect(speech.spoken.slice(before).map((said) => said.text).filter((text) => sentences(S2.text).includes(text))).toEqual([]);
  });

  it('moves on to the next part by itself without moving focus, and stops after the last part', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead('?part=2');
    await user.click(listenTool());
    const tool = listenTool();
    expect(tool).toHaveFocus();

    // The heading and every sentence of part 2.
    finishHeading(speech);
    for (let i = 0; i < sentences(S2.text).length; i += 1) act(() => speech.finish());
    expect(screen.getByTestId('search')).toHaveTextContent('?part=3');
    expect(screen.getByRole('heading', { name: S3.heading })).toBeInTheDocument();
    expect(speech.spoken.at(-1)?.text).toBe(said(S3.heading));
    expect(listenBar()).toHaveAccessibleName('Reading aloud · part 3 of 3');
    expect(tool).toHaveFocus();

    // Focus on Pause when the last part ends: it goes back to Listen, not to nowhere.
    within(listenBar()!).getByRole('button', { name: 'Pause' }).focus();
    finishHeading(speech);
    for (let i = 0; i < sentences(S3.text).length; i += 1) act(() => speech.finish());
    expect(listenBar()).not.toBeInTheDocument();
    expect(screen.getByTestId('search')).toHaveTextContent('?part=3');
    expect(listenTool()).toHaveFocus();
  });

  it('follows the learner to another part, reading it from its heading', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead();
    await user.click(listenTool());
    await user.click(screen.getByRole('button', { name: /Part 2/ }));
    expect(speech.spoken.at(-1)?.text).toBe(said(S2.heading));
    expect(listenBar()).toHaveAccessibleName('Reading aloud · part 2 of 3');
  });

  it('stops at the quick check and when the stage goes away', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    const view = renderRead('?part=3');
    await user.click(listenTool());
    speech.cancel.mockClear();
    await user.click(screen.getByRole('button', { name: /quick check/i }));
    expect(speech.cancel).toHaveBeenCalled();
    view.unmount();

    const again = renderRead();
    await user.click(listenTool());
    speech.cancel.mockClear();
    again.unmount();
    expect(speech.cancel).toHaveBeenCalled();
  });

  it('keeps an open definition open, with focus on its word, while the highlight reaches and passes it', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead();
    const all = sentences(S1.text);
    const withTerm = all.findIndex((sentence) => /\bfertile\b/.test(sentence));
    expect(withTerm).toBeGreaterThan(0);

    await user.click(listenTool());
    finishHeading(speech); // the first sentence is now marked
    const term = screen.getByRole('button', { name: 'fertile' });
    await user.click(term);
    expect(term).toHaveAttribute('aria-expanded', 'true');

    // On to the sentence with the word in it, then past it.
    for (let i = 0; i < withTerm; i += 1) act(() => speech.finish());
    // The sentence is marked around the word, and the word carries the mark inside its button.
    expect(allMarked()).toBe(all[withTerm]);
    expect(term.querySelector('mark.tw-speaking')).toHaveTextContent('fertile');
    expect(screen.getByRole('button', { name: 'fertile' })).toBe(term);
    expect(term).toHaveAttribute('aria-expanded', 'true');
    expect(term).toHaveFocus();

    act(() => speech.finish());
    expect(allMarked()).toBe(all[withTerm + 1]);
    expect(term.querySelector('mark')).toBeNull();
    expect(term.isConnected).toBe(true);
    expect(term).toHaveAttribute('aria-expanded', 'true');
    expect(term).toHaveFocus();
  });

  it("reads with an English voice, and marks what it reads as English, whatever the interface's language", async () => {
    // A Dari interface (a fixture: the one message is a stand-in), on a
    // device whose own default voice is Persian.
    const dari: LoadedLocale = { definition: { ...findLocale('fa-AF')!, ready: true }, messages: { lessonPlayer: { read: { listen: 'FIXTURE listen' } } } };
    const speech = mockSpeechSynthesis([fakeVoice('fa-IR', { isDefault: true }), fakeVoice('en-US')]);
    render(
      <I18nProvider loaded={dari}>
        <MemoryRouter initialEntries={[`/lesson/${L10.id}/read`]}>
          <Harness />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(document.querySelector('.tw-reading-text')).toHaveAttribute('lang', 'en');
    await userEvent.click(screen.getByRole('button', { name: 'FIXTURE listen' }));
    expect(speech.spoken[0]?.voice?.lang).toBe('en-US');
    expect(speech.spoken[0]?.lang).toBe('en-US');
    expect(speech.spoken[0]?.text).toBe(said(S1.heading));
  });

  it('reads with the best voice on the device, never a novelty voice, even when Safari calls every voice the default', async () => {
    const user = userEvent.setup();
    const daniel = fakeVoice('en-GB', { name: 'Daniel', isDefault: true });
    const speech = mockSpeechSynthesis([
      fakeVoice('en-US', { name: 'Albert', isDefault: true }),
      fakeVoice('en-GB', { name: 'Eddy', isDefault: true }),
      fakeVoice('en-US', { name: 'Samantha', isDefault: true }),
      daniel,
    ]);
    renderRead();
    await user.click(listenTool());
    expect(speech.spoken[0]?.voice).toBe(daniel);
  });

  it('reads with the voice chosen in Settings, and with the best voice when that one is not on this device', async () => {
    const user = userEvent.setup();
    const daniel = fakeVoice('en-GB', { name: 'Daniel' });
    const karen = fakeVoice('en-AU', { name: 'Karen' });
    const speech = mockSpeechSynthesis([daniel, karen]);
    const chosen = (name: string) => ({ ...DEFAULT_SETTINGS, listenVoices: { en: { name, voiceURI: name, lang: 'en-AU' } } });
    const first = renderRead('', undefined, chosen('Karen'));
    await user.click(listenTool());
    expect(speech.spoken.at(-1)?.voice).toBe(karen);
    first.unmount();

    renderRead('', undefined, chosen('Zoe (Premium)'));
    await user.click(listenTool());
    expect(speech.spoken.at(-1)?.voice).toBe(daniel);
  });

  it('stops quietly if the voice fails', async () => {
    const user = userEvent.setup();
    const speech = mockSpeechSynthesis();
    renderRead();
    await user.click(listenTool());
    act(() => speech.fail());
    expect(listenBar()).not.toBeInTheDocument();
    expect(listenTool()).toHaveAttribute('aria-pressed', 'false');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Listen with recordings', () => {
  const TIMINGS = '/audio/en/timings.test.json';
  const pieces = (section: typeof S1) => listenPieces(section.heading, section.text, sentenceRanges(section.text)).map((item) => (typeof item === 'string' ? item : item.text));
  // Part 1's heading, then each sentence, a second apart.
  const times = pieces(S1).map((_, i) => [i * 2 + 0.1, i * 2 + 1.5]);
  let fetched: string[];
  let play: ReturnType<typeof vi.fn<() => Promise<void>>>;

  function recordings({ online = true, hash = piecesHash(pieces(S1)) } = {}) {
    setRecordingsForTests({ en: { timings: TIMINGS, files: 1, bytes: 1000 } });
    setAudioFetchForTests((url) => {
      fetched.push(url);
      if (!online) return Promise.reject(new TypeError('Failed to fetch'));
      if (url === TIMINGS) {
        return Promise.resolve(
          new Response(JSON.stringify({ lang: 'en', sections: { [`${L10.id}/standard/1`]: { f: 'part-1.x.mp3', h: hash, b: 1000, t: times } } })),
        );
      }
      return Promise.resolve(new Response(new Uint8Array(1000)));
    });
  }

  /** jsdom's audio element can't play: it says it knows the recording's length, keeps the clock it is given, and records play(). */
  function playableAudio() {
    const audio = document.querySelector<HTMLAudioElement>('audio.tw-read-audio')!;
    Object.defineProperty(audio, 'readyState', { value: 4, configurable: true });
    Object.defineProperty(audio, 'currentTime', { value: 0, writable: true, configurable: true });
    Object.defineProperty(audio, 'paused', { get: () => !play.mock.calls.length, configurable: true });
    return audio;
  }

  beforeEach(() => {
    fetched = [];
    play = vi.fn(() => Promise.resolve());
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:part-1');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  });

  it('shows Listen even on a device with no voice, and plays the part’s recording, marking each sentence as it plays', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    recordings();
    renderRead();
    const audio = playableAudio();
    await user.click(listenTool());
    expect(fetched).toEqual([TIMINGS, '/audio/en/part-1.x.mp3']);
    await vi.waitFor(() => expect(audio.src).toBe('blob:part-1'));
    expect(audio.playbackRate).toBe(1);
    expect(audio.preservesPitch).toBe(true);
    act(() => {
      audio.currentTime = 2.2;
      audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(marked()).toBe(sentences(S1.text)[0]);
    act(() => {
      audio.currentTime = 4.2;
      audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(marked()).toBe(sentences(S1.text)[1]);

    // Slow, mid-sentence: the same place, at 0.8, with the same sentence marked.
    await user.click(within(listenBar()!).getByRole('button', { name: 'Slow' }));
    expect(audio.playbackRate).toBe(0.8);
    expect(audio.currentTime).toBe(4.2);
    expect(marked()).toBe(sentences(S1.text)[1]);
  });

  it('reads with the device voice when the recording can’t be had (offline, not on the device)', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const speech = mockSpeechSynthesis();
    recordings({ online: false });
    renderRead();
    await user.click(listenTool());
    await vi.waitFor(() => expect(speech.spoken.map((u) => u.text)).toEqual([said(S1.heading)]));
  });

  it('reads with the device voice when the text has changed since it was recorded', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const speech = mockSpeechSynthesis();
    recordings({ hash: 'recorded-before-an-edit' });
    renderRead();
    await user.click(listenTool());
    await vi.waitFor(() => expect(speech.spoken.map((u) => u.text)).toEqual([said(S1.heading)]));
    expect(fetched).toEqual([TIMINGS]);
  });

  it('says why, and turns off, with neither a recording here nor a voice: never a button that does nothing', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    recordings({ online: false });
    renderRead();
    await user.click(listenTool());
    expect(await screen.findByText(/recording isn't on this device/)).toBeInTheDocument();
    expect(listenBar()).not.toBeInTheDocument();
    expect(listenTool()).toHaveAttribute('aria-pressed', 'false');
  });
});
