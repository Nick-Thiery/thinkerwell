import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page } from '@playwright/test';
import { COURSES } from '../src/content/courses';
import { FAKE_KEY, FAKE_ORG, standInForClasses } from './classesFake';
import { finishLessonViaReflect, L10, nextButton } from './lessonHelpers';
import { storedSetting } from './storedSetting';
import { uiPattern, uiText, type TestLocale, type UiParams, type UiText } from './uiText';
import { fakeVoices } from './voiceFake';

// Phase 8: one walk through every kind of page, shared by the checks that
// must hold everywhere (no sideways scroll, axe, right to left, tap sizes).
// Not a spec file itself: Playwright only runs *.spec.ts.
//
// The stops run in order in one page, because later ones build on earlier
// ones: a learner is added, Lesson 10 is worked through stage by stage, a
// section check is answered to the end, and the journal then has entries.
// Each stop leaves the page settled on what it names, so a check can run
// straight after it.
//
// Interface text is found by its key in en.json (`ui`), so the same walk
// works in the pseudo-languages too (e2e/languages.spec.ts). Course text
// (lesson titles, questions, answers) stays English in every language.

/** Interface text in the language the tour is walking in. */
export interface TourText {
  locale: TestLocale;
  ui: UiText;
  /** A message as a pattern, its {placeholders} matching anything. */
  pattern: (key: string, params?: UiParams) => RegExp;
}

export function tourText(locale: TestLocale = 'en'): TourText {
  return { locale, ui: uiText(locale), pattern: (key, params) => uiPattern(locale, key, params) };
}

export interface TourStop {
  name: string;
  go: (page: Page, text: TourText) => Promise<void>;
}

/** A long name, so every place that shows it (header, greeting, switcher) is tested at its widest. */
export const TOUR_LEARNER = 'Mohammed Abdirahman';

/** What the tour types in Write and Reflect: the learner's own words, in any language. */
export const TOUR_WRITING = 'I would build the town by the river because of the water.';
export const TOUR_REFLECTION = 'It has water and fertile land.';

const Q1_WRONG = 'The land by rivers was high, dry and rocky.';
const Q2_RIGHT = 'The river may flood the land.';

/** "Continue to Write" and the like: a stage's name inside the button's message. */
function continueTo(ui: UiText, stage: string): string {
  return ui('lessonPlayer.shell.continueTo', { stage: ui(`stages.${stage}`) });
}

async function openPath(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.goto(path);
  await expect(page.locator('h1')).toHaveText(heading);
}

/** Waits for fonts and images, so widths are measured as they will finally be. */
export async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images)
        .filter((img) => !img.complete)
        // A picture that loads only as it scrolls near (a video's still) would never finish down the page: ask for it now.
        .map((img) => Object.assign(img, { loading: 'eager' }))
        .map((img) => new Promise((resolve) => img.addEventListener('load', resolve, { once: true }))),
    );
  });
}

/** Opens a lesson's folded help by its summary's words, if it isn't open yet. */
async function openFolded(page: Page, summary: string): Promise<void> {
  const details = page.locator('details', { has: page.locator('summary', { hasText: summary }) }).first();
  if (!(await details.evaluate((element: HTMLDetailsElement) => element.open))) await details.locator('summary').first().click();
  await expect(details).toHaveAttribute('open', '');
}

/** Below about 1100px the five nav links sit behind a menu button; true when that button is showing. */
async function hasMenuButton(page: Page, { ui }: TourText): Promise<boolean> {
  return page.getByRole('button', { name: ui('ds.chrome.siteHeader.openMenu') }).isVisible();
}

export const pageTour: TourStop[] = [
  {
    name: 'home (nobody on this device yet)',
    go: (page, { ui }) => openPath(page, '/', ui('pages.home.title')),
  },
  {
    name: 'new learner form',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('pages.home.newLearnerTile') }).click();
      await expect(page.getByLabel(ui('pages.home.newLearner.nameLabel'))).toBeVisible();
    },
  },
  {
    name: 'learner home',
    go: async (page, { ui }) => {
      await page.getByLabel(ui('pages.home.newLearner.nameLabel')).fill(TOUR_LEARNER);
      await page.getByRole('button', { name: ui('pages.home.newLearner.submit') }).click();
      await expect(page.getByRole('heading', { level: 1, name: ui('pages.home.dashboard.greeting', { name: TOUR_LEARNER }) })).toBeVisible();
    },
  },
  {
    // Joining an online class (docs/notes/online-classes.md), against a stand-in for /api/classes: the
    // confirmation that says what the teacher will see. Nothing is joined, so nothing is sent.
    name: 'learner home: joining a class',
    go: async (page, { ui }) => {
      await standInForClasses(page, ['scores', 'answers', 'writing']);
      await page.getByRole('button', { name: ui('classJoin.open') }).click();
      await page.getByLabel(ui('classJoin.codeLabel')).fill('K7M-Q4P');
      await page.getByRole('button', { name: ui('classJoin.find') }).click();
      await expect(page.getByRole('button', { name: ui('classJoin.joinAll') })).toBeVisible();
    },
  },
  {
    name: 'learner switcher open',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('ds.chrome.siteHeader.switchLearner', { name: TOUR_LEARNER }) }).click();
      await expect(page.getByRole('dialog', { name: ui('header.switcherTitle') })).toBeVisible();
    },
  },
  {
    name: 'every course',
    go: (page, { ui }) => openPath(page, '/courses', ui('courseChoice.label')),
  },
  {
    name: 'course',
    go: (page) => openPath(page, '/course', 'Exploring Our World'),
  },
  {
    name: 'course switcher open',
    go: async (page, { ui }) => {
      const nav = page.getByRole('navigation', { name: ui('courseChoice.label') });
      await nav.getByRole('button', { name: ui('courseChoice.change'), expanded: false }).click();
      await expect(nav.locator('a[aria-current="page"]')).toBeVisible();
    },
  },
  {
    name: 'phone menu open (where there is one)',
    go: async (page, text) => {
      if (!(await hasMenuButton(page, text))) return;
      await page.getByRole('button', { name: text.ui('ds.chrome.siteHeader.openMenu') }).click();
      await expect(page.getByRole('navigation', { name: text.ui('nav.label') })).toBeVisible();
    },
  },
  {
    name: 'lesson: Read part 1 (warm-up and picture)',
    go: async (page) => {
      await openPath(page, L10.path('read'), L10.title);
      await expect(page.getByRole('heading', { name: 'Rivers give water and food' })).toBeVisible();
    },
  },
  {
    name: 'lesson: every step listed, About this lesson and the key words open',
    go: async (page, { ui }) => {
      // On a phone the five steps wait behind "All steps".
      const all = page.getByRole('button', { name: ui('lessonPlayer.shell.allSteps') });
      if (await all.isVisible()) await all.click();
      await expect(page.getByRole('navigation', { name: ui('ds.chrome.stagePath.navLabel') })).toBeVisible();
      await openFolded(page, ui('lessonPlayer.shell.aboutLesson'));
      await openFolded(page, ui('lessonPlayer.read.keyWords'));
      await expect(page.getByRole('region', { name: ui('lessonPlayer.read.keyWordsTitle') })).toBeVisible();
    },
  },
  {
    name: "lesson: the header's Menu, inside a lesson",
    go: async (page, { ui }) => {
      // Compact at every width inside a lesson: the other pages are behind a labelled Menu.
      await page.getByRole('button', { name: ui('ds.chrome.siteHeader.openMenu') }).click();
      await expect(page.getByRole('navigation', { name: ui('nav.label') })).toBeVisible();
    },
  },
  {
    name: 'lesson: the picture, bigger',
    go: async (page, { ui }) => {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('navigation', { name: ui('nav.label') })).toBeHidden();
      await page.getByRole('button', { name: ui('lessonPlayer.visual.seeBigger') }).click();
      await expect(page.getByRole('dialog', { name: ui('lessonPlayer.visual.title.map') })).toBeVisible();
    },
  },
  {
    name: 'lesson: Read part 2',
    go: async (page, { ui }) => {
      await page.getByRole('dialog', { name: ui('lessonPlayer.visual.title.map') }).getByRole('button', { name: ui('lessonPlayer.visual.close') }).click();
      await nextButton(page, ui('lessonPlayer.read.nextPart', { n: 2 })).click();
      await expect(page).toHaveURL(/\?part=2$/);
    },
  },
  {
    name: 'lesson: Read part 3',
    go: async (page, { ui }) => {
      await nextButton(page, ui('lessonPlayer.read.nextPart', { n: 3 })).click();
      await expect(page.getByRole('heading', { name: 'Rivers can also bring problems' })).toBeVisible();
    },
  },
  {
    name: 'lesson: quick check',
    go: async (page, { ui }) => {
      await nextButton(page, ui('lessonPlayer.read.nextCheck')).click();
      await expect(page.getByRole('heading', { name: ui('lessonPlayer.read.checkTitle') })).toBeVisible();
    },
  },
  {
    name: 'lesson: quick-check feedback',
    go: async (page) => {
      const questions = page.locator('.tw-question');
      await questions.nth(0).getByRole('radio', { name: Q1_WRONG }).click();
      await expect(questions.nth(0).locator('.tw-feedback-retry')).toBeVisible();
      await questions.nth(1).getByRole('radio', { name: Q2_RIGHT }).click();
      await expect(questions.nth(1).locator('.tw-feedback-correct')).toBeVisible();
    },
  },
  {
    name: 'lesson: Write (with the example answer open)',
    go: async (page, { ui }) => {
      await nextButton(page, continueTo(ui, 'write')).click();
      await expect(page).toHaveURL(/\/write$/);
      await page.getByRole('textbox', { name: ui('lessonPlayer.write.answerLabel') }).fill(TOUR_WRITING);
      await page.getByText(ui('lessonPlayer.write.compareExample')).click();
      await expect(page.getByText(ui('lessonPlayer.write.exampleNote'))).toBeVisible();
    },
  },
  {
    name: 'lesson: Write, with its help and self-check open',
    go: async (page, { ui }) => {
      await openFolded(page, ui('lessonPlayer.write.needHelp'));
      await openFolded(page, ui('lessonPlayer.write.selfCheckTitle'));
    },
  },
  {
    name: 'lesson: Speak',
    go: async (page, { ui }) => {
      await nextButton(page, continueTo(ui, 'speak')).click();
      await expect(page).toHaveURL(/\/speak$/);
    },
  },
  {
    name: 'lesson: Watch (before the tap)',
    go: async (page, { ui }) => {
      await nextButton(page, continueTo(ui, 'watch')).click();
      await expect(page.getByRole('button', { name: ui('ds.content.video.watchLabel') })).toBeVisible();
    },
  },
  {
    name: 'lesson: Watch, with the box for an idea open',
    go: async (page, { ui }) => {
      await openFolded(page, ui('lessonPlayer.watch.writeIdea'));
      await expect(page.getByRole('textbox', { name: new RegExp(ui('lessonPlayer.watch.ideaLabel')) })).toBeVisible();
    },
  },
  {
    name: 'lesson: Watch, read instead',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('lessonPlayer.watch.readInstead') }).click();
      await expect(page.getByRole('heading', { name: ui('lessonPlayer.watch.keyPoints') })).toBeVisible();
    },
  },
  {
    name: 'lesson: Reflect',
    go: async (page, { ui }) => {
      await nextButton(page, continueTo(ui, 'reflect')).click();
      await page.getByRole('textbox', { name: /good for a town/ }).fill(TOUR_REFLECTION);
      await openFolded(page, ui('lessonPlayer.reflect.addAnother'));
    },
  },
  {
    name: 'lesson: complete',
    go: async (page, { ui }) => {
      await nextButton(page, ui('lessonPlayer.shell.finishLesson')).click();
      await expect(page.locator('h1')).toHaveText(ui('lessonPlayer.complete.title', { number: 10 }));
    },
  },
  {
    name: 'certificate: lessons left',
    go: (page, { ui }) => openPath(page, '/certificate/section/geography', ui('certificates.sectionPageTitle', { section: sectionTitle('geography') })),
  },
  {
    // The rest of Geography, each finished through Reflect: the last one finishes the section.
    name: 'lesson: complete, finishing a section',
    go: async (page, { ui }) => {
      for (const lesson of courseLessons.filter((each) => each.number >= 11 && each.number <= 14)) {
        await finishLessonViaReflect(page, lesson, undefined, ui);
      }
      await expect(page.getByRole('link', { name: ui('certificates.offer.getCertificate') })).toBeVisible();
    },
  },
  {
    name: 'certificate',
    go: async (page, { ui }) => {
      await page.getByRole('link', { name: ui('certificates.offer.getCertificate') }).click();
      await expect(page.locator('h1')).toHaveText(ui('certificates.sheet.title'));
      await expect(page.locator('.tw-cert-name')).toHaveText(TOUR_LEARNER);
    },
  },
  {
    // Civics has the longest section name, which once made this page too wide (docs/notes/phase-7.md).
    name: 'section check: intro',
    go: (page, { ui }) => openPath(page, '/section/civics/check', ui('pages.sectionCheck.title', { section: sectionTitle('civics') })),
  },
  {
    name: 'section check: a question after answering',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('pages.sectionCheck.start') }).click();
      await page.getByRole('radio').first().click();
      await expect(page.locator('.tw-feedback-title')).toBeVisible();
    },
  },
  {
    name: 'section check: results',
    go: async (page, { ui, pattern }) => {
      for (let i = 1; i < 10; i++) {
        await nextButton(page, ui('pages.sectionCheck.nextQuestion')).click();
        await page.getByRole('radio').first().click();
        await expect(page.locator('.tw-feedback-title')).toBeVisible();
      }
      await nextButton(page, ui('pages.sectionCheck.seeResults')).click();
      await expect(page.getByRole('heading', { level: 1, name: pattern('pages.sectionCheck.scoreHeading', { total: 10 }) })).toBeVisible();
    },
  },
  {
    name: 'starting check: intro',
    go: (page, { ui }) => openPath(page, '/start-check', ui('suggestions.start.title')),
  },
  {
    name: 'starting check: a question, answered',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('suggestions.start.begin') }).click();
      await page.getByRole('radio').first().click();
      await expect(page.getByRole('heading', { level: 1, name: ui('suggestions.start.questionOf', { n: 1, total: 8 }) })).toBeAttached();
    },
  },
  {
    name: 'starting check: the end',
    go: async (page, { ui }) => {
      for (let i = 1; i < 8; i++) {
        await page.getByRole('button', { name: ui('suggestions.start.next') }).click();
        await page.getByRole('radio').first().click();
      }
      await page.getByRole('button', { name: ui('suggestions.start.finish') }).click();
      await expect(page.getByRole('heading', { level: 1, name: ui('suggestions.start.doneTitle') })).toBeVisible();
    },
  },
  {
    name: 'journal',
    go: async (page, { ui }) => {
      await openPath(page, '/journal', ui('pages.journal.title'));
      await expect(page.locator('article.tw-entry').first()).toBeVisible();
    },
  },
  {
    name: 'educators',
    go: (page, { ui }) => openPath(page, '/educators', ui('pages.educators.title')),
  },
  {
    // Every teacher guide, print view and answer key, from "Teaching materials"; Geography open.
    name: 'educators: teacher guides',
    go: async (page, { ui }) => {
      await page.getByRole('link', { name: ui('pages.educators.guidesCta') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.guides.title'));
      await page.locator('#our-world > summary').click();
      await page.locator('#our-world details.tw-guides-geography > summary').click();
      await expect(page.locator('#our-world').getByRole('link', { name: ui('pages.guides.teacherGuideLabel', { number: 10, title: L10.title }) })).toBeVisible();
    },
  },
  {
    name: 'educators: teacher guide',
    go: async (page, { ui }) => {
      await page.locator('#our-world').getByRole('link', { name: ui('pages.guides.teacherGuideLabel', { number: 10, title: L10.title }) }).click();
      await expect(page.locator('h1')).toHaveText(L10.title);
      await expect(page.getByRole('table')).toBeVisible();
    },
  },
  {
    // Civics has the longest section name.
    name: 'educators: answer key',
    go: (page, { ui }) => openPath(page, '/educators/section/civics/answers', ui('pages.answerKey.title', { section: sectionTitle('civics') })),
  },
  {
    // The setup checklist, with the steps for other devices open too.
    name: 'educators: set up this device',
    go: async (page, { ui }) => {
      await openPath(page, '/educators', ui('pages.educators.title'));
      await page.getByRole('link', { name: ui('pages.educators.setupDevice') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.setup.title'));
      await page.getByText(ui('pages.setup.homeScreen.otherDevices')).click();
      await expect(page.getByRole('heading', { level: 3, name: ui('pages.setup.homeScreen.android.name') })).toBeVisible();
      await expect(page.getByText(ui('pages.setup.learners.count', { count: 1 }))).toBeVisible();
    },
  },
  {
    name: 'educators: the class on this device',
    go: async (page, { ui }) => {
      await page.getByRole('link', { name: ui('pages.setup.learners.seeClass') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.classView.title'));
      await expect(page.getByRole('article', { name: TOUR_LEARNER })).toBeVisible();
    },
  },
  {
    // Geography is finished, so there is one certificate.
    name: 'educators: all certificates',
    go: async (page, { ui }) => {
      await page.getByRole('link', { name: ui('pages.classView.printAll') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.allCertificates.title'));
      await expect(page.locator('.tw-cert-name')).toHaveText(TOUR_LEARNER);
    },
  },
  {
    name: 'about',
    go: (page, { ui }) => openPath(page, '/about', ui('pages.about.title')),
  },
  {
    // Credits, from the link at the end of About: every lesson's sources and video, and the rest.
    name: 'credits',
    go: async (page, { ui }) => {
      await page.getByRole('link', { name: ui('pages.about.creditsLinkCta') }).click();
      await expect(page.locator('h1')).toHaveText(ui('creditsPage.title'));
    },
  },
  {
    // The contact form, from the footer, with every field's problem showing, so it is tested at its widest.
    name: 'contact',
    go: async (page, { ui }) => {
      await page.locator('.tw-site-footer').getByRole('link', { name: ui('footer.contact') }).click();
      await expect(page.locator('h1')).toHaveText(ui('contact.title'));
      await page.getByRole('button', { name: ui('contact.send') }).click();
      await expect(page.getByText(ui('contact.error.summary'))).toBeVisible();
    },
  },
  {
    // Privacy & Child Safeguarding, from the footer: public, one column, every section and the five sources.
    name: 'privacy and child safeguarding',
    go: async (page, { ui }) => {
      await page.locator('.tw-site-footer').getByRole('link', { name: ui('footer.privacy') }).click();
      await expect(page.locator('h1')).toHaveText(ui('privacy.title'));
      await expect(page.getByRole('heading', { level: 2 })).toHaveCount(8);
      await expect(page.locator('.tw-privacy-refs').getByRole('link')).toHaveCount(5);
    },
  },
  {
    // For organisations, from the footer: using Thinkerwell with a group.
    name: 'for organisations',
    go: async (page, { ui }) => {
      await page.locator('.tw-site-footer').getByRole('link', { name: ui('footer.organisations') }).click();
      await expect(page.locator('h1')).toHaveText(ui('organisationsPage.title'));
    },
  },
  {
    // Online classes' views, each opened with its secret link, against a stand-in for /api/classes.
    name: 'class view: a teacher\'s class, a learner opened',
    go: async (page, { ui }) => {
      await standInForClasses(page, ['scores', 'answers', 'writing']);
      await page.goto(`/teach#key=${FAKE_KEY}`);
      await expect(page.locator('.tw-cv-learner').first()).toBeVisible();
      await page.locator('.tw-cv-details summary').first().click();
      await expect(page.getByRole('button', { name: ui('classViews.learner.remove') }).first()).toBeVisible();
      // What the class shares besides progress: a switch asking first, and a learner's work open.
      await page.getByRole('switch', { name: ui('classViews.sharing.writing') }).click();
      // The second learner is the one who agreed; the first shows that they haven't.
      await page.locator('.tw-cv-details summary').nth(1).click();
      await page.getByRole('button', { name: ui('classViews.work.open') }).first().click();
      await expect(page.locator('.tw-cv-work-item').first()).toBeVisible();
    },
  },
  {
    name: 'class view: an organisation\'s classes',
    go: async (page, { ui }) => {
      await page.goto(`/program#key=${FAKE_KEY}`);
      await expect(page.getByRole('heading', { name: ui('classViews.program.addTitle') })).toBeVisible();
    },
  },
  {
    name: 'class view: the admin dashboard',
    go: async (page, { ui }) => {
      await page.goto(`/admin#key=${FAKE_KEY}`);
      await expect(page.getByRole('heading', { name: ui('classViews.admin.orgsTitle') })).toBeVisible();
    },
  },
  {
    // An organisation's pilot on the admin dashboard: the plan to edit, what we changed, its sessions and numbers.
    name: 'class view: a pilot on the admin dashboard',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('classViews.pilot.openLabel', { name: FAKE_ORG }) }).click();
      await expect(page.getByRole('heading', { name: ui('classViews.pilot.editTitle') })).toBeVisible();
    },
  },
  {
    name: 'class view: a pilot report',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('classViews.report.open') }).click();
      await expect(page.getByRole('heading', { level: 1, name: ui('classViews.report.title', { name: FAKE_ORG }) })).toBeVisible();
    },
  },
  {
    // The staff's one-page guide: its words load with the page (the lazily loaded `pilotDay` group).
    name: 'educators: session guide',
    go: async (page, { ui }) => {
      await openPath(page, '/educators', ui('pages.educators.title'));
      await page.locator('.tw-edu-tools').getByRole('link', { name: ui('pages.educators.pilotDayCta') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pilotDay.title'));
      await expect(page.getByRole('heading', { level: 3, name: ui('pilotDay.wrongTitle') })).toBeVisible();
      // The six parts, and who to contact (src/app/contact.ts).
      await expect(page.getByRole('heading', { level: 3 })).toHaveCount(7);
    },
  },
  {
    // The session record and feedback sheet: paper only, its words load with the page (the lazily loaded `feedbackSheet` group).
    name: 'educators: session record and feedback sheet',
    go: async (page, { ui }) => {
      await openPath(page, '/educators', ui('pages.educators.title'));
      await page.locator('.tw-edu-tools').getByRole('link', { name: ui('pages.educators.feedbackSheetCta') }).click();
      await expect(page.locator('h1')).toHaveText(ui('feedbackSheet.title'));
      // A row for Our World and each other course.
      await expect(page.locator('.tw-fb-table tbody tr')).toHaveCount(COURSES.length);
    },
  },
  {
    name: 'educators: code cards',
    go: async (page, { ui }) => {
      await openPath(page, '/educators', ui('pages.educators.title'));
      await page.locator('.tw-edu-tools').getByRole('link', { name: ui('pages.educators.pilotCodesCta') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.codeCards.title'));
      await page.getByRole('textbox', { name: ui('pages.codeCards.prefixLabel') }).fill('ABC');
      await page.getByRole('textbox', { name: ui('pages.codeCards.countLabel') }).fill('12');
      await expect(page.locator('.tw-code-card')).toHaveCount(12);
    },
  },
  {
    name: 'settings',
    go: async (page, { ui }) => {
      await openPath(page, '/settings', ui('pages.settings.title'));
      // With what educators set up opened, so everything on the page is looked at.
      await page.locator('details.tw-settings-more > summary').click();
    },
  },
  {
    // "Load my work" with a file chosen: what it holds, before anything changes.
    // A different learner with the tour learner's (long) name, so the longest
    // preview text shows. Nothing is loaded.
    name: 'settings: a work file to load',
    go: async (page, { ui }) => {
      const file = {
        format: 'thinkerwell-work',
        version: 1,
        savedAt: '2026-09-28T09:00:00.000Z',
        learners: [
          {
            learner: { id: 'tour-other-learner', name: TOUR_LEARNER, colour: 'civics', createdAt: '2026-09-01T08:00:00.000Z' },
            progress: [],
            quizAttempts: [],
          },
        ],
      };
      await page
        .locator('input[type="file"]')
        .setInputFiles({ name: 'thinkerwell-all-learners-2026-09-28.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
      await expect(page.getByRole('group', { name: ui('pages.settings.transfer.load.previewTitle') })).toBeVisible();
      await expect(page.getByRole('button', { name: ui('pages.settings.transfer.load.loadIt') })).toBeVisible();
    },
  },
  {
    // Listen's voice with voices on the device (an iPad's, with Indonesian):
    // both lists, the line saying what Automatic uses, and how to get a
    // clearer voice. From here on the tour's pages have these voices.
    name: 'settings: Listen voice',
    go: async (page, { ui }) => {
      await fakeVoices(page);
      // Settings is open already, so only the address's #part would change: reload, so the voices are there.
      await page.goto('/settings#listen-voice');
      await page.reload();
      await expect(page.locator('h1')).toHaveText(ui('pages.settings.title'));
      await expect(page.getByRole('combobox', { name: ui('pages.settings.listenVoice.voiceFor.id') })).toBeEnabled();
      await expect(page.getByRole('combobox', { name: ui('pages.settings.listenVoice.voiceFor.en') })).toBeEnabled();
    },
  },
  {
    name: 'print: lesson',
    go: async (page, { ui }) => {
      await page.goto('/lesson/towns-near-rivers/print');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('button', { name: ui('print.print') })).toBeVisible();
    },
  },
  {
    name: 'print: journal',
    go: async (page) => {
      await page.goto('/journal/print');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.getByRole('heading', { level: 2, name: L10.title })).toBeVisible();
    },
  },
  {
    name: 'not found',
    go: (page, { ui }) => openPath(page, '/whatever', ui('notFound.title')),
  },
  {
    name: "home (who's learning, with a learner)",
    go: async (page, { ui }) => {
      await openPath(page, '/', ui('pages.home.dashboard.greeting', { name: TOUR_LEARNER }));
      await page.getByRole('button', { name: ui('ds.chrome.siteHeader.switchLearner', { name: TOUR_LEARNER }) }).click();
      await page.getByRole('button', { name: ui('header.backToPicker') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.home.title'));
      await expect(page.getByRole('button', { name: ui('pages.home.remove.label', { name: TOUR_LEARNER }) })).toBeVisible();
    },
  },
  {
    name: 'looking around (guest home)',
    go: async (page, { ui }) => {
      await page.getByRole('button', { name: ui('pages.home.lookAround') }).click();
      await expect(page.locator('h1')).toHaveText(ui('pages.home.guest.title'));
    },
  },
  {
    name: 'certificate, with nobody chosen',
    go: async (page, { ui }) => {
      await openPath(page, '/certificate/course', ui('certificates.coursePageTitle'));
      await expect(page.getByText(ui('certificates.guest'))).toBeVisible();
    },
  },
  {
    // Last, because it turns Suggestions on for the device: "Give me a hint", both steps open.
    name: 'lesson: quick check with hints (Suggestions on)',
    go: async (page, { ui }) => {
      await openPath(page, '/settings#suggestions', ui('pages.settings.title'));
      await page.getByLabel(ui('suggestions.settings.show')).check();
      await expect.poll(() => storedSetting(page, 'suggestions')).toBe(true);
      await page.goto('/lesson/towns-near-rivers/read?part=check');
      const question = page.locator('.tw-question').first();
      await question.getByRole('button', { name: ui('suggestions.hint.first') }).click();
      await question.getByRole('button', { name: ui('suggestions.hint.next') }).click();
      await expect(question.getByText(ui('suggestions.hint.step', { n: 2, total: 2 }))).toBeVisible();
    },
  },
];

/** Every lesson and section, straight from content/, for checks that go through all of them. */
const contentDir = path.join(import.meta.dirname, '..', 'content');
export const courseSections = (
  JSON.parse(readFileSync(path.join(contentDir, 'course.json'), 'utf8')) as {
    sections: Array<{ id: string; title: string; lessons: number[] }>;
  }
).sections;
export const courseLessons = readdirSync(path.join(contentDir, 'lessons'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(path.join(contentDir, 'lessons', name), 'utf8')) as { id: string; number: number; title: string })
  .sort((a, b) => a.number - b.number);

/** A section's title, as the content (not the interface) names it. */
export function sectionTitle(id: string): string {
  const section = courseSections.find((each) => each.id === id);
  if (!section) throw new Error(`No section ${id}`);
  return section.title;
}

/** Walks the whole tour, running `check` at every stop. Interface text is found in `text`'s language (English unless given). */
export async function walkTour(page: Page, check: (stop: TourStop) => Promise<void>, text: TourText = tourText()): Promise<void> {
  for (const stop of pageTour) {
    await stop.go(page, text);
    await settle(page);
    await check(stop);
  }
}
