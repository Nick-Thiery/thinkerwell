import { expect, test, type Page } from '@playwright/test';
import { addLearnerViaUi as addLearner, horizontalOverflow, nextButton, pdfPages, storedProgress, watchErrors } from './lessonHelpers';

// The Advanced reading level (docs/notes/advanced-reading.md), against a build
// that offers it: every build except the live site's, until it is released
// (src/content/advancedRelease.ts). Every lesson has one in English; none has one
// in another language yet.

const L01 = { id: 'finding-out-about-the-past', read: '/lesson/finding-out-about-the-past/read' };
const MELAKA = '/lesson/sat-03-melaka-crossroads/read';

const levels = (page: Page) => page.getByRole('group', { name: 'Reading level' });
const level = (page: Page, name: 'Standard' | 'Simpler' | 'Advanced') => levels(page).getByRole('button', { name, exact: true });
/** Chooses a level and waits until it shows as chosen, which is once it is saved. */
async function choose(page: Page, name: 'Standard' | 'Simpler' | 'Advanced'): Promise<void> {
  await level(page, name).click();
  await expect(level(page, name)).toHaveAttribute('aria-pressed', 'true');
}
const reading = (page: Page) => page.locator('.tw-reading-text');

/** A new learner in Lesson 1, once the page knows who it is: a tap before then is a guest's. */
async function addLearnerViaUi(page: Page, name: string): Promise<void> {
  await addLearner(page, name);
  await expect(page.getByRole('button', { name: `Switch learner, current: ${name}` })).toBeVisible();
}

test('the middle part of a lesson is read at all three levels by keyboard, in the same place', async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto(`${MELAKA}?part=2`);
  await expect(level(page, 'Standard')).toHaveAttribute('aria-pressed', 'true');
  const heading = page.getByRole('heading', { name: 'What a heritage record tells us' });
  const texts = new Set<string>();
  for (const name of ['Standard', 'Simpler', 'Advanced'] as const) {
    await level(page, name).focus();
    await page.keyboard.press('Enter');
    await expect(level(page, name)).toHaveAttribute('aria-pressed', 'true');
    await expect(level(page, name)).toBeFocused();
    await expect(heading).toBeVisible();
    texts.add(await reading(page).innerText());
    const box = (await level(page, name).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  expect(texts.size).toBe(3);
  await expect(page.getByText('Read · 2 of 3 · Advanced')).toBeVisible();
  await expect(page).toHaveURL(/part=2/);
  await expect(page.locator('.tw-reading .tw-term').first()).toBeVisible();
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});

test('the three levels fit at 320px, in every language with its own long words', { tag: '@own-size' }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(`${MELAKA}?part=2`);
  await expect(level(page, 'Advanced')).toBeVisible();
  const box = (await level(page, 'Advanced').boundingBox())!;
  expect(box.x + box.width).toBeLessThanOrEqual(320);
  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  // The same control in Settings, where Advanced is offered in every language.
  const fits = async (name: string) => {
    for (const button of await page.locator('.tw-seg').filter({ has: page.getByRole('button').nth(2) }).first().getByRole('button').all()) {
      const edge = (await button.boundingBox())!;
      expect(edge.x, name).toBeGreaterThanOrEqual(0);
      expect(edge.x + edge.width, name).toBeLessThanOrEqual(320);
      expect(edge.height, name).toBeGreaterThanOrEqual(44);
    }
    expect(await horizontalOverflow(page), name).toBeLessThanOrEqual(0);
  };
  // The test languages first: they show only while nobody has chosen a language.
  for (const locale of ['en-XA', 'ar-XB']) {
    await page.goto(`/settings?locale=${locale}`);
    await expect(page.locator('html')).toHaveAttribute('lang', locale);
    await fits(locale);
  }
  await page.goto('/settings?locale=en'); // turns the test language off
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  for (const [code, name] of [['id', 'Bahasa Indonesia'], ['ms', 'Bahasa Melayu'], ['vi', 'Tiếng Việt'], ['th', 'ไทย'], ['km', 'ខ្មែរ']] as const) {
    await page.goto('/settings');
    await page.locator('main').getByRole('radio', { name }).or(page.locator('main').getByRole('button', { name, exact: true })).first().click();
    await expect(page.locator('html')).toHaveAttribute('lang', code);
    await page.evaluate(() => document.fonts.ready);
    await fits(name);
  }
});

test('each learner on a shared device keeps their own level, and a guest changes nobody else\'s', async ({ page }) => {
  await addLearnerViaUi(page, 'Amina');
  await choose(page, 'Advanced');

  const switchTo = async (name: string) => {
    await page.goto('/');
    await page.getByRole('button', { name: /^Switch learner/ }).click();
    await page.getByRole('dialog', { name: 'Switch learner' }).getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('button', { name: `Switch learner, current: ${name}` })).toBeVisible();
  };
  await page.goto('/');
  await page.getByRole('button', { name: /^Switch learner/ }).click();
  await page.getByRole('dialog', { name: 'Switch learner' }).getByRole('button', { name: "I'm new here" }).click();
  await page.getByLabel('First name or nickname').fill('Reza');
  await page.getByRole('button', { name: 'Create profile' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Hi Reza' })).toBeVisible();
  await page.goto(L01.read);
  await expect(level(page, 'Standard')).toHaveAttribute('aria-pressed', 'true');
  await choose(page, 'Simpler');

  // A guest, in the same lesson: the choice is for this visit only.
  await page.getByRole('button', { name: /^Switch learner/ }).click();
  await page.getByRole('dialog', { name: 'Switch learner' }).getByRole('button', { name: 'Just look around' }).click();
  await expect(page.getByRole('button', { name: /current: (Amina|Reza)/ })).toHaveCount(0);
  if (!page.url().includes(L01.id)) await page.goBack();
  await choose(page, 'Standard');

  // Nobody is chosen after a guest, so Home asks who is learning.
  await page.goto('/');
  await page.getByRole('button', { name: /^Amina/ }).first().click();
  await expect(page.getByRole('button', { name: 'Switch learner, current: Amina' })).toBeVisible();
  await page.goto(L01.read);
  await expect(level(page, 'Advanced')).toHaveAttribute('aria-pressed', 'true');
  await switchTo('Reza');
  await page.goto(L01.read);
  await expect(level(page, 'Simpler')).toHaveAttribute('aria-pressed', 'true');
});

test('a language without Advanced opens in Standard, called Standard, and the choice is kept for one that has it', async ({ page }) => {
  await addLearnerViaUi(page, 'Amina');
  await choose(page, 'Advanced');
  await page.goto(MELAKA);
  await expect(level(page, 'Advanced')).toHaveAttribute('aria-pressed', 'true');
  // A translation that has no Advanced text shows its own Standard, never the English.
  const english = await reading(page).innerText();
  await page.getByRole('button', { name: /^Language: / }).click();
  await page.locator('.tw-language-switch-panel').getByRole('radio', { name: 'Bahasa Indonesia' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  const control = page.getByRole('group', { name: 'Tingkat bacaan' });
  await expect(control.getByRole('button')).toHaveCount(2);
  await expect(control.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
  expect(await reading(page).innerText()).not.toBe(english);
  await expect(reading(page)).toContainText('Melaka');
  // Back in English, the learner's choice is still there.
  await page.getByRole('button', { name: /^Bahasa: / }).click();
  await page.locator('.tw-language-switch-panel').getByRole('radio', { name: 'English' }).click();
  await expect(level(page, 'Advanced')).toHaveAttribute('aria-pressed', 'true');
  expect(await reading(page).innerText()).toBe(english);
});

test('finishing Read at Advanced is remembered, and reading Standard later takes nothing away', async ({ page }) => {
  await addLearnerViaUi(page, 'Amina');
  await choose(page, 'Advanced');
  await nextButton(page, 'Next: Part 2').click();
  await nextButton(page, 'Next: Part 3').click();
  await nextButton(page, 'Next: Quick check').click();
  await page.locator('.tw-question').nth(0).getByRole('radio', { name: 'The shop receipt' }).click();
  await page.locator('.tw-question').nth(1).getByRole('radio', { name: 'One source rarely tells the whole story' }).click();
  await nextButton(page, 'Continue to Write').click();
  await expect.poll(async () => (await storedProgress(page, L01.id))?.stagesDone).toContain('read');
  const first = (await storedProgress(page, L01.id)) as unknown as { readLevel?: string; checkAnswers?: unknown };
  expect(first.readLevel).toBe('advanced');

  await page.goto(`${L01.read}?part=1`);
  await level(page, 'Standard').click();
  await nextButton(page, 'Next: Part 2').click();
  await page.reload();
  const later = (await storedProgress(page, L01.id)) as unknown as { readLevel?: string; checkAnswers?: unknown };
  expect(later.readLevel).toBe('advanced');
  expect(later.checkAnswers).toEqual(first.checkAnswers);
});

test('Advanced prints on its own, in black on white, on A4 and Letter', { tag: '@own-size' }, async ({ page }) => {
  await page.goto('/lesson/sat-03-melaka-crossroads/print');
  const choice = page.getByRole('group', { name: 'Reading to print' });
  await choice.getByRole('button', { name: 'Advanced' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^Reading:/ })).toHaveText(['Reading: Advanced']);
  await page.emulateMedia({ media: 'print' });
  await expect(choice).toBeHidden();
  for (const format of ['A4', 'Letter'] as const) expect(pdfPages(await page.pdf({ format })).pages).toBeGreaterThan(1);
  await page.emulateMedia({ media: 'screen' });
  await choice.getByRole('button', { name: 'Standard and Simpler' }).click();
  await expect(page.getByRole('heading', { level: 2, name: /^Reading:/ })).toHaveCount(2);
});

test.describe('offline', () => {
  test.use({ serviceWorkers: 'allow' });

  test('an Advanced reading opens offline, at the level the learner chose', { tag: '@chromium-only' }, async ({ page, context }) => {
    test.setTimeout(90_000);
    await addLearnerViaUi(page, 'Amina');
    await choose(page, 'Advanced');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
    });
    const online = await reading(page).innerText();
    await context.setOffline(true);
    await page.reload();
    await expect(level(page, 'Advanced')).toHaveAttribute('aria-pressed', 'true');
    expect(await reading(page).innerText()).toBe(online);
  });
});
