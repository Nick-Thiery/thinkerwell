/**
 * For organisations (/organisations): for a learning organisation thinking
 * of using Thinkerwell with its learners, now (October 2026, Justin's brief
 * "remove pilot framing": the page no longer presents the platform as a
 * pilot). What Thinkerwell offers, a short video of a session (the site's
 * own file, played only when tapped: ./siteVideo/), what you get and what
 * you need to run a group, using the course and its privacy, getting ready,
 * who runs Thinkerwell, and getting in touch (the contact form, /contact,
 * and the team's address), where one sentence says how the initial pilot
 * works (agreed directly with each organisation, Justin's brief of 11
 * November 2026). The optional learning study's section was removed then.
 * Linked from the Educators page and the footer.
 *
 * Honest about scope (CLAUDE.md rule 8): a student-led platform, not a
 * registered charity. Honest about data too: learners' work and progress
 * stay on the device, except what an online class shares. The wording follows docs/content/PUBLIC_COPY.md.
 */
import { useMemo } from 'react';
import { CONTACT_EMAIL } from '../app/contact';
import {
  codeCardsPath,
  contactPath,
  coursePath,
  sessionGuidePath,
  setupPath,
} from '../app/lessonUrls';
import { useFullPageTitle } from '../app/usePageTitle';
import { Button, Icon, type IconName } from '../components/ds';
import { courseSummaries } from '../content/catalog';
import { useContent } from '../content/useContent';
import { useI18n, withWords, type MessageKey } from '../i18n';
import words from 'virtual:thinkerwell/messages/organisationsPage';
import './OrganisationsPage.css';
import { SiteVideo } from './siteVideo/SiteVideo';
import { SiteVideoRow } from './siteVideo/SiteVideoRow';

const GET: readonly MessageKey[] = [
  'organisationsPage.get1',
  'organisationsPage.get2',
  'organisationsPage.get3',
  'organisationsPage.get4',
];

/** Using the course: what stays on the device, codes instead of names, and the optional videos. */
const PRIVACY: ReadonlyArray<{ icon: IconName; key: MessageKey }> = [
  { icon: 'User', key: 'organisationsPage.privacy1' },
  { icon: 'Lock', key: 'organisationsPage.privacy2' },
  { icon: 'Play', key: 'organisationsPage.privacy4' },
];

export function OrganisationsPage() {
  const parent = useI18n();
  // The page's own words, loaded with it (src/i18n/lazyGroups.ts), under the app's.
  const { t } = useMemo(() => withWords(parent, words), [parent]);
  const content = useContent();
  const title = t('organisationsPage.title');
  useFullPageTitle(t('seo.organisations.title'));
  const lessons = content.getLessons();
  // The same range the course and Educators pages show.
  const min = Math.min(...lessons.map((lesson) => lesson.estimatedMinutes[0]));
  const max = Math.max(...lessons.map((lesson) => lesson.estimatedMinutes[1]));
  const ask = [
    t('organisationsPage.ask1'),
    t('organisationsPage.ask2'),
    t('organisationsPage.ask3', { min, max }),
    t('organisationsPage.ask4'),
  ];

  return (
    <div className="tw-org-page">
      <header className="tw-org-hero">
        <span className="eyebrow">{t('organisationsPage.eyebrow')}</span>
        <h1 className="h1" tabIndex={-1}>
          {title}
        </h1>
        <p className="body-lg">{t('organisationsPage.intro')}</p>
        <div className="tw-org-hero-actions">
          <Button variant="primary" icon="Mail" href={contactPath()}>
            {t('organisationsPage.getInTouch')}
          </Button>
          <Button variant="secondary" icon="BookOpen" href={coursePath()}>
            {t('pages.educators.browseCourse')}
          </Button>
        </div>
      </header>

      <section aria-labelledby="org-what" className="tw-org-card">
        <h2 id="org-what" className="h2">
          {t('organisationsPage.whatTitle')}
        </h2>
        <p>{t('organisationsPage.whatBody', {
            ourWorld: lessons.length,
            digitalWorld: courseSummaries['digital-world']?.lessons ?? 0,
            southeastAsia: courseSummaries['southeast-asia-through-time']?.lessons ?? 0,
            art: courseSummaries['art-architecture-society']?.lessons ?? 0,
            worldHistory: courseSummaries['world-history']?.lessons ?? 0,
            eastAsianHistory: courseSummaries['east-asian-history']?.lessons ?? 0,
            geography: courseSummaries['world-geography']?.lessons ?? 0,
          })}</p>
      </section>

      {/* What an organisation gets, in under a minute. */}
      <SiteVideo video="organisation" wide />

      <div className="tw-org-pair">
        <section aria-labelledby="org-get" className="tw-org-card">
          <h2 id="org-get" className="h2">
            {t('organisationsPage.getTitle')}
          </h2>
          <ul className="tw-org-list" role="list">
            {GET.map((key) => (
              <li key={key}>
                <Icon name="Check" size={22} />
                <span>{t(key)}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="org-ask" className="tw-org-card">
          <h2 id="org-ask" className="h2">
            {t('organisationsPage.askTitle')}
          </h2>
          <ul className="tw-org-list" role="list">
            {ask.map((text) => (
              <li key={text}>
                <Icon name="ArrowRight" size={22} className="tw-org-direction" />
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <SiteVideoRow videos={['session', 'online', 'tutor']} className="tw-org-card" />

      <section aria-labelledby="org-privacy" className="tw-org-card">
        <h2 id="org-privacy" className="h2">
          {t('organisationsPage.privacyTitle')}
        </h2>
        <ul className="tw-org-list" role="list">
          {PRIVACY.map((item) => (
            <li key={item.key}>
              <Icon name={item.icon} size={22} />
              <span>{t(item.key)}</span>
            </li>
          ))}
        </ul>
        <p className="tw-org-now">{t('organisationsPage.privacyNow')}</p>
      </section>

      <section aria-labelledby="org-start" className="tw-org-card">
        <h2 id="org-start" className="h2">
          {t('organisationsPage.startTitle')}
        </h2>
        <p>{t('organisationsPage.startBody')}</p>
        <div className="tw-org-actions">
          <Button variant="secondary" icon="ListChecks" href={setupPath()}>
            {t('pages.educators.setupCta')}
          </Button>
          <Button variant="secondary" icon="User" href={codeCardsPath()}>
            {t('pages.educators.pilotCodesCta')}
          </Button>
          <Button variant="secondary" icon="GraduationCap" href={sessionGuidePath()}>
            {t('pages.educators.pilotDayCta')}
          </Button>
        </div>
      </section>

      <section aria-labelledby="org-who" className="tw-org-card tw-org-who">
        <h2 id="org-who" className="h2">
          {t('organisationsPage.whoTitle')}
        </h2>
        <p>{t('organisationsPage.honesty')}</p>
      </section>

      <section aria-labelledby="org-contact" className="tw-org-card tw-org-contact">
        <h2 id="org-contact" className="h2">
          {t('organisationsPage.contactTitle')}
        </h2>
        <p>{t('organisationsPage.pilotNote')}</p>
        <p>{t('organisationsPage.contactBody')}</p>
        <div className="tw-org-actions">
          <Button variant="secondary" icon="Mail" href={contactPath()}>
            {t('organisationsPage.getInTouch')}
          </Button>
          {CONTACT_EMAIL ? (
            <a href={`mailto:${CONTACT_EMAIL}`} className="tw-org-email" translate="no">
              {CONTACT_EMAIL}
            </a>
          ) : null}
        </div>
      </section>
    </div>
  );
}
