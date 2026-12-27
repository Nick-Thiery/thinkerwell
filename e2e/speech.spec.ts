import { expect, test } from '@playwright/test';
import { horizontalOverflow, L10, recordRequests, watchErrors } from './lessonHelpers';
import { fakeSpeechRecognition, hear, recognitionLog } from './speechFake';

// Phase 5: Listen, Say it and Record yourself. Most behaviour is covered in
// Vitest with mocked speech and media APIs; these check the real pages in a
// real browser. Headless Chromium has no voices and no on-device speech
// pack, which is exactly the "nothing is available" case. The first test
// leaves the browser's own SpeechRecognition in place: opening a page must
// not ask it anything (asking crashed Chromium 153 on touch devices).
// Listen plays recordings where it can (e2e/recorded-audio.spec.ts); here
// they are blocked, so it reads with the device voice, as it does when a
// recording can't be had.

interface FakeSpeech {
  spoken: string[];
  finish: () => void;
}

test('with no device voice, on-device speech or microphone, only Listen (its recordings) shows, and nothing breaks', { tag: '@chromium-only' }, async ({
  page,
  baseURL,
}) => {
  const errors = watchErrors(page);
  const requests = recordRequests(page);
  // No microphone on this device (enumerateDevices lists none).
  await page.addInitScript(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.enumerateDevices = () => Promise.resolve([]);
  });

  await page.goto(L10.path('read'));
  await expect(page.getByRole('toolbar', { name: 'Reading tools' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Reading level' })).toBeVisible();
  // Listen plays the lessons' recordings, so it shows without a voice; nothing downloads until it is tapped.
  await expect(page.getByRole('button', { name: 'Listen' })).toBeVisible();
  expect(requests.filter((url) => url.includes('/audio/'))).toEqual([]);

  await page.goto(L10.path('write'));
  await expect(page.getByRole('textbox', { name: 'Your answer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Say it' })).toHaveCount(0);

  await page.goto(L10.path('speak'));
  await expect(page.getByRole('button', { name: 'Continue to Watch' })).toBeVisible();
  await expect(page.getByRole('region', { name: /Record yourself/ })).toHaveCount(0);
  await expect(page.getByText(/record yourself/i)).toHaveCount(0);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await page.goto(L10.path('watch'));
  // The after question; "Think first" keeps its box folded under "Write my idea" until wanted.
  await expect(page.getByRole('textbox')).toHaveCount(1);
  await page.locator('summary', { hasText: 'Write my idea' }).click();
  await expect(page.getByRole('textbox')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Say it' })).toHaveCount(0);

  await page.goto(L10.path('reflect'));
  await expect(page.getByRole('textbox').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Say it' })).toHaveCount(0);

  // The educators' settings say this device hasn't been checked, offer the
  // check (not tapped here: it would ask the real browser) and the switch.
  await page.goto('/settings#say-it');
  await expect(page.getByRole('heading', { level: 1, name: 'Settings for this device' })).toBeVisible();
  await expect(page.getByRole('checkbox', { name: 'Allow online speech-to-text' })).not.toBeChecked();
  await expect(page.getByRole('status').filter({ hasText: "This device hasn't been checked yet" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check this device' })).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  expect(errors).toEqual([]);
  const origin = new URL(baseURL ?? 'http://localhost').origin;
  expect(requests.filter((url) => !url.startsWith('data:') && new URL(url).origin !== origin)).toEqual([]);
});

test('Listen reads the part aloud with a device voice when its recording can’t be had, and its controls work', async ({ page }) => {
  const errors = watchErrors(page);
  // The recordings can't be downloaded (offline before they were kept, say).
  await page.route('**/audio/**', (route) => route.abort());
  // A local English voice, spoken by hand: finish() ends the current sentence.
  await page.addInitScript(() => {
    type Utterance = { text: string; onend?: (() => void) | null; onerror?: ((e: { error: string }) => void) | null };
    const voice = { name: 'Test voice', lang: 'en-GB', localService: true, default: true, voiceURI: 'test-voice' };
    let queue: Utterance[] = [];
    const spoken: string[] = [];
    const events = new EventTarget();
    const synth = {
      paused: false,
      pending: false,
      get speaking() {
        return queue.length > 0;
      },
      getVoices: () => [voice],
      speak(u: Utterance) {
        spoken.push(u.text);
        queue.push(u);
      },
      cancel() {
        const dropped = queue;
        queue = [];
        dropped.forEach((u) => u.onerror?.({ error: 'interrupted' }));
      },
      pause() {},
      resume() {},
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events),
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => synth });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', {
      configurable: true,
      value: class {
        text: string;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
    (window as unknown as { __speech: FakeSpeech }).__speech = {
      spoken,
      finish: () => queue.shift()?.onend?.(),
    };
  });
  const speech = {
    spoken: () => page.evaluate(() => (window as unknown as { __speech: FakeSpeech }).__speech.spoken),
    finish: () => page.evaluate(() => (window as unknown as { __speech: FakeSpeech }).__speech.finish()),
  };

  await page.goto(L10.path('read'));
  const listen = page.getByRole('button', { name: 'Listen' });
  await expect(listen).toBeVisible();
  await expect(listen).toHaveAttribute('aria-pressed', 'false');
  await listen.click();

  const bar = page.getByRole('group', { name: 'Reading aloud · part 1 of 3' });
  await expect(bar).toBeVisible();
  await expect(listen).toHaveAttribute('aria-pressed', 'true');
  // The heading as a finished phrase, then (after a short silence) each sentence.
  expect(await speech.spoken()).toEqual(['Rivers give water and food.']);

  // The first sentence is marked, in view, with the lemon highlight.
  await speech.finish();
  const mark = page.locator('mark.tw-speaking');
  await expect(mark).toHaveText('Every community needs water to drink, cook and wash.');
  await expect(mark).toBeInViewport();
  await expect(mark).toHaveCSS('background-color', 'rgb(255, 251, 196)'); // --lemon-soft
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await bar.getByRole('button', { name: 'Pause' }).click();
  await expect(bar.getByRole('button', { name: 'Play' })).toBeVisible();
  await bar.getByRole('button', { name: 'Play' }).click();
  await bar.getByRole('button', { name: 'Slow' }).click();
  await expect(bar.getByRole('button', { name: 'Slow' })).toHaveAttribute('aria-pressed', 'true');
  // Paused, played and slowed: the same sentence each time.
  expect((await speech.spoken()).slice(1)).toEqual(Array(3).fill('Every community needs water to drink, cook and wash.'));

  // An open definition stays open while the highlight reaches its word and moves past it.
  const fertile = page.getByRole('button', { name: 'fertile', exact: true });
  await fertile.click();
  await expect(fertile).toHaveAttribute('aria-expanded', 'true');
  for (let i = 0; i < 3; i += 1) await speech.finish();
  await expect(fertile.locator('mark.tw-speaking')).toHaveText('fertile');
  await speech.finish();
  await expect(fertile.locator('mark')).toHaveCount(0);
  await expect(fertile).toHaveAttribute('aria-expanded', 'true');
  await expect(fertile).toBeFocused();

  await bar.getByRole('button', { name: 'Stop' }).click();
  await expect(bar).toHaveCount(0);
  await expect(mark).toHaveCount(0);
  await expect(listen).toBeFocused();
  // The browser logs each blocked recording; nothing else went wrong.
  expect(errors.filter((error) => error !== 'console: Failed to load resource: net::ERR_FAILED')).toEqual([]);
});

test('Say it shows in Write, Watch and Reflect once this device was checked, and makes a recognition object only on a tap', async ({
  page,
}) => {
  const errors = watchErrors(page);
  await fakeSpeechRecognition(page, 'available');
  const none = { availableCalls: 0, installCalls: 0, constructed: 0, started: [] };

  // Not checked yet: no Say it, and nothing asked.
  await page.goto(L10.path('write'));
  const answer = page.getByRole('textbox', { name: 'Your answer' });
  await expect(answer).toBeVisible();
  await expect(page.getByRole('button', { name: 'Say it' })).toHaveCount(0);
  expect(await recognitionLog(page)).toEqual(none);

  // An educator checks the device in Settings.
  await page.goto('/settings#say-it');
  await page.getByRole('button', { name: 'Check this device' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'What learners say is not sent anywhere.' })).toBeVisible();

  await page.goto(L10.path('write'));
  const sayIt = page.getByRole('button', { name: 'Say it' });
  await expect(sayIt).toBeVisible();
  expect(await recognitionLog(page)).toEqual(none);

  // The tap makes the recognition object, told to stay on the device.
  await sayIt.click();
  const stop = page.getByRole('button', { name: 'Stop' });
  await expect(stop).toHaveAttribute('aria-pressed', 'true');
  expect(await recognitionLog(page)).toEqual({ availableCalls: 0, installCalls: 0, constructed: 1, started: [true] });
  await hear(page, 'people need water');
  await expect(answer).toHaveValue('People need water');
  await stop.click();
  await expect(sayIt).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

  await page.goto(L10.path('watch'));
  await page.locator('summary', { hasText: 'Write my idea' }).click();
  await expect(page.getByRole('button', { name: 'Say it' })).toHaveCount(2);
  expect(await recognitionLog(page)).toEqual(none);

  await page.goto(L10.path('reflect'));
  await expect(page.getByRole('button', { name: 'Say it' }).first()).toBeVisible();
  expect(await page.getByRole('button', { name: 'Say it' }).count()).toBe(await page.getByRole('textbox').count());
  expect(await recognitionLog(page)).toEqual(none);

  expect(errors).toEqual([]);
});
