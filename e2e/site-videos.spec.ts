import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { storedSetting } from './storedSetting';

// Thinkerwell's own videos (src/pages/siteVideo/, docs/notes/site-videos.md):
// on About, For educators and For organisations, played from this site's
// own files. CLAUDE.md rule 2: nothing of a video downloads before the tap,
// every video has a written version, and Save data turns the videos off.
//
// Whether Playwright's Chromium can decode H.264 depends on the build (the
// one CI installs can, an older one can't), so no test relies on the real
// MP4 playing or failing. To check the player, a test answers the MP4
// request with a two-second VP9 clip (e2e/fixtures/clip.webm, made by
// ffmpeg from a plain colour and a tone), which every build plays; to check
// the fallback, it answers with bytes that aren't a video.

const CLIP = readFileSync(path.join(import.meta.dirname, 'fixtures', 'clip.webm'));

/** Serves the test clip for any of the site's video files, so the player can play here. */
async function playableVideos(page: Page): Promise<void> {
  await page.route(/\/video\/.*\.mp4$/, (route) => route.fulfill({ status: 200, contentType: 'video/webm', body: CLIP }));
}

function videoRequests(page: Page): string[] {
  const paths: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/video/')) paths.push(path);
  });
  return paths;
}

const PAGES = [
  { path: '/organisations', heading: 'Use Thinkerwell with your learners', title: 'Thinkerwell for your organisation', poster: 'for-organisations-v1' },
  { path: '/educators/setup', heading: 'Set up this device', title: 'Set up a device', poster: 'set-up-a-device-v3' },
];

for (const { path, heading, title, poster } of PAGES) {
  test(`${path} offers "${title}", and downloads nothing of it before the tap`, async ({ page }) => {
    const requested = videoRequests(page);
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    const card = page.locator('.tw-sitevideo').first();
    // Under the checklist's h1 the title is an h2; elsewhere it sits under a section's h2.
    await expect(card.getByRole('heading', { level: path === '/educators/setup' ? 2 : 3, name: title })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Watch the video' })).toBeVisible();
    await expect(card.getByRole('button', { name: 'Read instead' })).toBeVisible();
    await page.waitForLoadState('networkidle');
    expect(requested).toEqual([]);
    // The poster is a small still of its own.
    await expect(card.locator('.tw-video-poster img')).toHaveAttribute('src', `/images/posters/${poster}.webp`);
  });
}

for (const path of ['/educators', '/organisations']) {
  test(`${path} offers three short videos in a row, and downloads nothing of them before a tap`, async ({ page }) => {
    const requested = videoRequests(page);
    await page.goto(path);
    const row = page.getByRole('region', { name: 'Short videos' });
    await expect(row.getByRole('heading', { level: 3 })).toHaveText(['Run a session', 'Follow your class online', 'A tutor on the device']);
    await row.scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');
    expect(requested).toEqual([]);
    await row.getByRole('button', { name: 'Read instead' }).nth(1).click();
    await expect(row.getByText(/Your organisation gets a code for each class/)).toBeVisible();
    await playableVideos(page);
    await row.getByRole('button', { name: 'Play the video: Run a session' }).click();
    await expect(row.locator('video')).toHaveAttribute('src', '/video/run-a-session-v3.mp4');
  });
}

test('/about offers "Explore your world" as the picture alone, and downloads nothing of it before the tap', async ({ page }) => {
  const requested = videoRequests(page);
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('About Thinkerwell');
  const card = page.locator('.tw-sitevideo');
  const poster = card.getByRole('button', { name: 'Play the video: Explore your world' });
  await expect(poster).toBeVisible();
  await expect(card.getByRole('button', { name: 'Read instead' })).toBeVisible();
  await expect(card.getByText('Uses about 8 MB of data.')).toBeVisible();
  // No "Optional" tag, title, details or "Watch the video" button.
  await expect(card.getByText('Optional')).toHaveCount(0);
  await expect(card.getByRole('heading')).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Watch the video' })).toHaveCount(0);
  await expect(poster.locator('img')).toHaveAttribute('src', '/images/posters/explore-your-world-v6.webp');
  await page.waitForLoadState('networkidle');
  expect(requested).toEqual([]);
});

test('on About the video keeps its size when it plays, so nothing under it moves', async ({ page }) => {
  await playableVideos(page);
  await page.goto('/about');
  // Where each sits on the page (not in the window: focus moves to the player and may scroll it into view).
  const onPage = () =>
    page.evaluate(() => {
      const box = (element: Element | null) => {
        const r = element!.getBoundingClientRect();
        return [Math.round(r.left + window.scrollX), Math.round(r.top + window.scrollY), Math.round(r.width), Math.round(r.height)];
      };
      return { frame: box(document.querySelector('.tw-sitevideo-frame')), team: box(document.querySelector('.tw-about-team')) };
    });
  // Let the fonts and pictures settle first: on a slow runner the page above the video can still be growing or shrinking.
  await page.evaluate(() => document.fonts.ready);
  await page.waitForLoadState('networkidle');
  await expect.poll(async () => JSON.stringify(await onPage()), { intervals: [200, 200, 200], timeout: 5000 }).toBe(JSON.stringify(await onPage()));
  const before = await onPage();
  await page.getByRole('button', { name: 'Play the video: Explore your world' }).click();
  await expect(page.locator('.tw-sitevideo-frame video')).toHaveCount(1);
  expect(await onPage()).toEqual(before);
});

test('the setup checklist’s video is on screen only: the printed checklist leaves it out', async ({ page }) => {
  await page.goto('/educators/setup');
  const card = page.locator('.tw-sitevideo');
  await expect(card).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(card).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(card).toBeVisible();
});

test('the tap requests only the site’s own file and captions, into a player with controls and no autoplay', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? 'http://localhost').origin;
  await playableVideos(page);
  const all: string[] = [];
  page.on('request', (request) => all.push(request.url()));
  await page.goto('/about');
  await page.waitForLoadState('networkidle');
  const before = all.length;

  await page.locator('.tw-sitevideo').getByRole('button', { name: 'Play the video: Explore your world' }).click();
  const video = page.locator('.tw-sitevideo video');
  await expect(video).toHaveAttribute('src', '/video/explore-your-world-v6.mp4');
  await expect(video).toHaveAttribute('controls', '');
  await expect(video).not.toHaveAttribute('autoplay');
  await expect(video.locator('track[srclang="en"]')).toHaveAttribute('src', '/video/explore-your-world-v6.en.vtt');
  for (const code of ['id', 'ms', 'vi', 'th', 'km']) await expect(video.locator(`track[srclang="${code}"]`)).toHaveAttribute('src', `/video/explore-your-world-v6.${code}.vtt`);
  await expect(page.locator('.tw-sitevideo').getByRole('button', { name: 'Close the video' })).toBeVisible();
  // The tap started it (never by itself), with the English captions showing and the other languages' subtitles there to choose.
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  expect(await video.evaluate((v: HTMLVideoElement) => [...v.textTracks].map((t) => `${t.kind}:${t.language}:${t.mode}`))).toEqual([
    'captions:en:showing',
    'subtitles:id:disabled',
    'subtitles:ms:disabled',
    'subtitles:vi:disabled',
    'subtitles:th:disabled',
    'subtitles:km:disabled',
  ]);

  await expect.poll(() => all.slice(before).filter((url) => url.includes('/video/')).length).toBeGreaterThan(0);
  const after = all.slice(before);
  expect(after.filter((url) => !url.startsWith('blob:') && new URL(url).origin !== origin)).toEqual([]);
  expect(after.filter((url) => url.includes('/video/')).every((url) => /\/video\/explore-your-world-v6\.(mp4|(en|id|ms|vi|th|km)\.vtt)$/.test(new URL(url).pathname))).toBe(true);
});

test('"Read instead" shows every word of the video, and the video can be chosen again', async ({ page }) => {
  await playableVideos(page);
  await page.goto('/about');
  const card = page.locator('.tw-sitevideo');
  await card.getByRole('button', { name: 'Read instead' }).click();
  await expect(card.getByText('Written version')).toBeVisible();
  await expect(card.getByText(/Every learner deserves the chance to ask them/)).toBeVisible();
  await expect(card.getByText(/Sources: UNHCR Malaysia \(2026\)/)).toBeVisible();
  await expect(card.locator('video')).toHaveCount(0);
  await card.getByRole('button', { name: 'Watch the video instead' }).click();
  await expect(card.locator('video')).toHaveCount(1);
});

test('with Save data on, only the written version shows and no video is offered', async ({ page }) => {
  await page.goto('/settings');
  const saveData = page.getByRole('checkbox', { name: 'Save data' });
  await expect(saveData).toBeEnabled();
  await saveData.check();
  await expect(saveData).toBeChecked();
  await expect.poll(() => storedSetting(page, 'saveData')).toBe(true);

  const requested = videoRequests(page);
  await page.goto('/organisations');
  const card = page.locator('.tw-sitevideo').first();
  await expect(card.getByText('Videos are off to save data.')).toBeVisible();
  await expect(card.getByText(/That's enough to open up the world/)).toBeVisible();
  // The row stays small: a title and "Read instead" each, no picture and nothing to play.
  await expect(page.getByRole('region', { name: 'Short videos' }).getByRole('button', { name: 'Read instead' })).toHaveCount(3);
  await expect(page.getByRole('button', { name: /Play the video|Watch the video|Try the video again/ })).toHaveCount(0);
  await page.waitForLoadState('networkidle');
  expect(requested).toEqual([]);
});

test('offline, the written version shows with a way to try the video again', async ({ page, context }) => {
  await page.goto('/educators/setup');
  await expect(page.locator('.tw-sitevideo').getByRole('button', { name: 'Watch the video' })).toBeVisible();
  await context.setOffline(true);
  await page.locator('.tw-sitevideo').getByRole('button', { name: 'Watch the video' }).click();
  const card = page.locator('.tw-sitevideo');
  await expect(card.getByText("You're offline, so the video can't load now.")).toBeVisible();
  await expect(card.getByRole('button', { name: 'Try the video again' })).toBeVisible();
  await expect(card.locator('video')).toHaveCount(0);
  await context.setOffline(false);
});

test('a file that can’t play here gives way to the written version, with a way to try again', async ({ page }) => {
  // The file comes back broken (some Chromium builds can decode the real H.264 file and some can't, so the test makes the failure itself).
  await page.route(/\/video\/.*\.mp4$/, (route) => route.fulfill({ status: 200, contentType: 'video/mp4', body: Buffer.from('not a video') }));
  await page.goto('/educators/setup');
  const card = page.locator('.tw-sitevideo');
  await card.getByRole('button', { name: 'Watch the video' }).click();
  await expect(card.getByText("This video can't play here right now.")).toBeVisible();
  await expect(card.getByText(/Before your first session, set up each laptop or tablet once/)).toBeVisible();
  await expect(card.getByRole('button', { name: 'Try the video again' })).toBeVisible();
});

test('in Indonesian, the title, the note that the video is English and the written version are Indonesian', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: /^(Language|Bahasa): / }).click();
  await page.locator('.tw-language-switch-panel').getByRole('radio', { name: 'Bahasa Indonesia' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  const card = page.locator('.tw-sitevideo');
  await expect(card.getByText('Video ini berbahasa Inggris', { exact: false })).toBeVisible();
  // The tap turns the Indonesian subtitles on instead of the English captions.
  await playableVideos(page);
  await card.getByRole('button', { name: 'Putar video: Jelajahi duniamu' }).click();
  const video = card.locator('video');
  await expect(video.locator('track[srclang="id"]')).toHaveAttribute('default', '');
  await expect(video.locator('track[srclang="en"]')).not.toHaveAttribute('default');
  await card.getByRole('button', { name: 'Tutup video' }).click();
  await card.getByRole('button', { name: 'Baca saja' }).click();
  await expect(card.getByText(/Setiap pelajar berhak mendapat kesempatan/)).toBeVisible();
});
