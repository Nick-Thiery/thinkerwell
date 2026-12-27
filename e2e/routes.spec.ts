import { expect, test, type Page } from '@playwright/test';

// Every route and three lessons (the first, lesson 10 and the last) against a
// production build: one h1, English left to right, and no sideways scroll at
// any of the three widths.
// [path, the page's h1, its document title (defaults to "<h1> | Thinkerwell")].
// The public pages' titles are their search titles (en.json seo.*,
// docs/notes/seo.md); so is a lesson's Read step. A lesson
// stage's h1 is the lesson's title; the completion screen's h1 is "You
// finished Lesson N." once finished, else "You're partway through Lesson N."
// (phase 4).
const pages: Array<[path: string, heading: string, title?: string]> = [
  ['/', "Who's learning today?", 'Thinkerwell | Free Social Studies Learning for Youth'],
  ['/courses', 'Courses', 'Courses | Free Social Studies Lessons | Thinkerwell'],
  ['/course', 'Exploring Our World', 'Exploring Our World | Free Social Studies Course'],
  ['/journal', 'My journal'],
  ['/educators', 'For educators', 'For Educators | Thinkerwell'],
  ['/about', 'About Thinkerwell', 'About Thinkerwell | Our Mission'],
  ['/credits', 'Credits and sources', 'Credits and Sources | Thinkerwell'],
  ['/contact', 'Contact Thinkerwell', 'Contact Us | Thinkerwell'],
  ['/section/history/check', 'Section check: History & Human Stories'],
  ['/lesson/finding-out-about-the-past/read', 'How can we find out about the past?', 'Lesson 1: How can we find out about the past? | Thinkerwell'],
  ['/lesson/towns-near-rivers/read', 'Why do people build towns near rivers?', 'Lesson 10: Why do people build towns near rivers? | Thinkerwell'],
  ['/lesson/towns-near-rivers/watch', 'Why do people build towns near rivers?', 'Lesson 10: Watch | Thinkerwell'],
  // Opened directly by a guest who did nothing: never told they finished.
  ['/lesson/towns-near-rivers/complete', "You're partway through Lesson 10.", 'Lesson 10: Lesson complete | Thinkerwell'],
  ['/lesson/young-people-contribute/reflect', 'How can young people contribute to their communities?', 'Lesson 24: Reflect | Thinkerwell'],
  // The teacher tools: a lesson's teacher guide and a section check's answer key.
  ['/educators/lesson/towns-near-rivers', 'Why do people build towns near rivers?', 'Lesson 10: teacher guide | Thinkerwell'],
  ['/educators/section/history/answers', 'Answer key: History & Human Stories'],
];

async function horizontalOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/**
 * Below about 1100px wide, SiteHeader hides the five nav links behind a menu
 * button (see src/app/useIsCompactHeader.ts) and shows them inside the phone
 * navigation sheet instead. Open it first when it's there, so the tests below
 * work the same way at every width Playwright runs them at.
 */
async function openMobileNavIfPresent(page: Page): Promise<void> {
  const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
  if (await menuButton.isVisible()) await menuButton.click();
}

for (const [path, heading, title] of pages) {
  test(`${path} has one h1, lang and dir, and no horizontal scroll`, async ({ page }) => {
    await page.goto(path);
    const h1 = page.locator('h1');
    await expect(h1).toHaveCount(1);
    await expect(h1).toHaveText(heading);
    await expect(page).toHaveTitle(title ?? `${heading} | Thinkerwell`);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  });
}

test.describe('old Base44 URLs', () => {
  test('/lesson/l6 redirects to /lesson/towns-near-rivers/read', async ({ page }) => {
    await page.goto('/lesson/l6');
    await expect(page).toHaveURL(/\/lesson\/towns-near-rivers\/read$/);
    await expect(page.locator('h1')).toHaveText('Why do people build towns near rivers?');
    await expect(page).toHaveTitle('Lesson 10: Why do people build towns near rivers? | Thinkerwell');
  });

  test('/lesson/history-scale/watch redirects keeping the stage', async ({ page }) => {
    await page.goto('/lesson/history-scale/watch');
    await expect(page).toHaveURL(/\/lesson\/changing-scale\/watch$/);
    await expect(page.locator('h1')).toHaveText('How does changing scale change the story?');
    await expect(page).toHaveTitle('Lesson 3: Watch | Thinkerwell');
  });

  test('/lesson/l6?preview=true keeps the query', async ({ page }) => {
    await page.goto('/lesson/l6?preview=true');
    await expect(page).toHaveURL(/\/lesson\/towns-near-rivers\/read\?preview=true$/);
    await expect(page.locator('h1')).toHaveText('Why do people build towns near rivers?');
    await expect(page).toHaveTitle('Lesson 10: Why do people build towns near rivers? | Thinkerwell');
  });

  test('/lesson/:id redirects to Read', async ({ page }) => {
    await page.goto('/lesson/young-people-contribute');
    await expect(page).toHaveURL(/\/lesson\/young-people-contribute\/read$/);
  });

  test('/courses lists every course, and /onboarding redirects', async ({ page }) => {
    await page.goto('/courses');
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.locator('h1')).toHaveText('Courses');
    await expect(page.locator('main a.tw-course-row')).toHaveCount(7);
    await page.goto('/onboarding');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('h1')).toHaveText("Who's learning today?");
  });

  test('Back after a redirect does not bounce into it again', async ({ page }) => {
    await page.goto('/about');
    await page.goto('/lesson/l6');
    await expect(page).toHaveURL(/\/lesson\/towns-near-rivers\/read$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/about$/);
  });
});

test.describe('not found', () => {
  for (const path of ['/whatever', '/lesson/nope/read', '/lesson/towns-near-rivers/quiz', '/section/nope/check', '/educators/lesson/nope', '/educators/section/nope/answers']) {
    test(`${path} shows the friendly 404 with ways back`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h1')).toHaveText("This page isn't here");
      const main = page.locator('main');
      await expect(main.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/');
      await expect(main.getByRole('link', { name: 'See the course' })).toHaveAttribute('href', '/course');
      expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);

      await main.getByRole('link', { name: 'See the course' }).click();
      await expect(page).toHaveURL(/\/course$/);
      await expect(page.locator('h1')).toHaveText('Exploring Our World');
    });
  }
});

test.describe('keyboard', () => {
  test('Tab first reaches the skip link, and Enter moves focus into main', async ({ page }) => {
    await page.goto('/course');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    // Visible while focused (it slides in from above the page).
    await expect(skip).toBeInViewport();

    await page.keyboard.press('Enter');
    const focusInMain = await page.evaluate(() => {
      const main = document.querySelector('main');
      return !!main && !!document.activeElement && main.contains(document.activeElement);
    });
    expect(focusInMain).toBe(true);

    // The next Tab goes on from main, not back to the top of the page.
    await page.keyboard.press('Tab');
    const inHeader = await page.evaluate(() => {
      const header = document.querySelector('header');
      const active = document.activeElement;
      return !!header && !!active && header.contains(active);
    });
    expect(inHeader).toBe(false);
  });

  test('every nav link shows a visible outline when focused with the keyboard', async ({ page }) => {
    await page.goto('/');
    await openMobileNavIfPresent(page);
    const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
    const count = await links.count();
    expect(count).toBe(5);

    // Tab forward until the first nav link has focus (right after the skip
    // link and logo on the full header; right after the sheet's own close
    // button on the phone one), then step through the rest of them.
    for (let i = 0; i < 20; i++) {
      if (await links.first().evaluate((el) => el === document.activeElement)) break;
      await page.keyboard.press('Tab');
    }
    for (let i = 0; i < count; i++) {
      const link = links.nth(i);
      await expect(link).toBeFocused();
      const outline = await link.evaluate((el) => {
        const style = getComputedStyle(el);
        return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
      });
      expect(outline.style).not.toBe('none');
      expect(outline.width).toBeGreaterThanOrEqual(2);
      await page.keyboard.press('Tab');
    }
  });

  test('following a nav link moves focus to the new page heading', async ({ page }) => {
    await page.goto('/');
    await openMobileNavIfPresent(page);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About' }).click();
    await expect(page).toHaveURL(/\/about$/);
    await expect(page.locator('h1')).toBeFocused();
    await expect(page.locator('h1')).toHaveText('About Thinkerwell');
  });

  test('nav links are at least 44px tall', async ({ page }) => {
    await page.goto('/');
    await openMobileNavIfPresent(page);
    const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
    for (const box of await links.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
      expect(box).toBeGreaterThanOrEqual(44);
    }
  });
});

test('the dev right-to-left switch does nothing in a production build', async ({ page }) => {
  await page.goto('/?dir=rtl');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
});
