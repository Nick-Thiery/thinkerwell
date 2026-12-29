import { Link, useLocation } from 'react-router';
import { useI18n } from '../i18n';
import { THINKERWELL_INSTAGRAM, THINKERWELL_LINKEDIN } from '../seo/site';
import { contactPath, creditsPath, organisationsPath, privacyPath } from './lessonUrls';
import './SiteFooter.css';

/**
 * The foot of every page: For organisations, for the adults deciding on a
 * pilot (the header already links For educators and About), Contact (the
 * contact form, /contact), Credits, Privacy & Child Safeguarding
 * (/privacy-and-safeguarding), then LinkedIn and Instagram.
 * Plain links only, with no social scripts or feeds. Never printed.
 */
export function SiteFooter() {
  const { t } = useI18n();
  const { pathname } = useLocation();
  const links = [
    { href: organisationsPath(), label: t('footer.organisations') },
    { href: contactPath(), label: t('footer.contact') },
    { href: creditsPath(), label: t('footer.credits') },
    { href: privacyPath(), label: t('footer.privacy') },
  ];
  const socialLinks = [
    { href: THINKERWELL_LINKEDIN, label: t('footer.linkedin') },
    { href: THINKERWELL_INSTAGRAM, label: t('footer.instagram') },
  ];
  return (
    <footer className="tw-site-footer">
      <nav aria-label={t('footer.label')}>
        <ul role="list">
          {links.map((link) => (
            <li key={link.href}>
              <Link to={link.href} aria-current={pathname === link.href ? 'page' : undefined}>
                {link.label}
              </Link>
            </li>
          ))}
          {socialLinks.map((link) => (
            <li key={link.href}>
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.label}
                <span className="tw-visually-hidden"> {t('pages.teacherTools.newTab')}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </footer>
  );
}
