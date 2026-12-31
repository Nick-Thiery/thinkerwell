import { Icon } from '../../components/ds';
import { useAboutWords } from './words';
import { PARTNERS, type Partner } from './partners';

/** One organisation: its logo on a white tile, then its badge, name, place, description, date line and link. */
function PartnerCard({ partner }: { partner: Partner }) {
  const { t, formatDate } = useAboutWords();
  const words = (part: 'name' | 'location' | 'description') => t(`aboutPage.partners.${partner.key}.${part}`);
  const name = words('name');
  const headingId = `about-partner-${partner.key}`;
  return (
    <article aria-labelledby={headingId} className="tw-about-partner">
      <div className="tw-about-partner-logo">
        {partner.logo ? (
          <img src={partner.logo.src} alt={t(partner.logo.altKey)} width={partner.logo.width} height={partner.logo.height} />
        ) : (
          <Icon name="GraduationCap" size={72} strokeWidth={1.5} />
        )}
      </div>
      <div className="tw-about-partner-text">
        {partner.relationship ? <span className="tw-about-partner-badge">{t(`aboutPage.partnerBadge.${partner.relationship}`)}</span> : null}
        <h3 id={headingId} className="h2">
          {name}
        </h3>
        <p className="tw-about-partner-place">{words('location')}</p>
        <p>{words('description')}</p>
        {partner.startsOn ? (
          <p className="tw-about-partner-date">
            <Icon name="Calendar" size={20} />
            {t('aboutPage.partnerStarting', { date: formatDate(partner.startsOn, { month: 'long', year: 'numeric' }) })}
          </p>
        ) : null}
        <a
          href={partner.website}
          target="_blank"
          rel="noopener noreferrer"
          className="tw-about-linkedin tw-about-partner-link"
          aria-label={t('aboutPage.partnerVisitLabel', { name })}
        >
          {t('aboutPage.partnerVisit')}
          <Icon name="ArrowUpRight" size={20} />
        </a>
      </div>
    </article>
  );
}

/**
 * "Partner organisations" on About, under the team (Justin's brief of
 * 5 December 2026): one wide card per organisation in ./partners.ts. Nothing
 * is shown when the list is empty.
 */
export function PartnerOrganisations() {
  const { t } = useAboutWords();
  if (PARTNERS.length === 0) return null;
  return (
    <section aria-labelledby="about-partners" className="tw-about-team tw-about-partners">
      <div className="tw-about-partners-head">
        <h2 id="about-partners" className="h2">
          {t('aboutPage.partnersTitle')}
        </h2>
        <p>{t('aboutPage.partnersIntro')}</p>
      </div>
      <div className="tw-about-partner-list">
        {PARTNERS.map((partner) => (
          <PartnerCard key={partner.key} partner={partner} />
        ))}
      </div>
    </section>
  );
}
