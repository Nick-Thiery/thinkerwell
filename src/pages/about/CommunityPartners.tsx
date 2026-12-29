import { Icon } from '../../components/ds';
import { useAboutWords } from './words';

const COMMUNITY_PARTNERS = [
  {
    key: 'pranakorn',
    logo: { src: '/images/community-pranakorn.webp', width: 100, height: 100 },
    maps: 'https://www.google.com/maps/search/?api=1&query=Pranakorn%2C+326+Serangoon+Ave+3%2C+Singapore+550326&query_place_id=ChIJ768PGxc82jER_MhC-hsOHdc',
  },
  {
    key: 'hannibal',
    logo: { src: '/images/community-hannibal.webp', width: 1194, height: 420 },
    maps: 'https://www.google.com/maps/search/?api=1&query=Hannibal+European+Grill+%26+Bar%2C+80+Mohamed+Sultan+Road%2C+Singapore+239013',
  },
] as const;

/** Local businesses supporting outreach, separate from organisations running lessons. */
export function CommunityPartners() {
  const { t } = useAboutWords();
  return (
    <section aria-labelledby="community-partners" className="tw-about-team tw-community">
      <div className="tw-about-partners-head">
        <h2 id="community-partners" className="h2">
          {t('aboutPage.community.title')}
        </h2>
        <p>{t('aboutPage.community.intro')}</p>
      </div>
      <div className="tw-community-grid">
        {COMMUNITY_PARTNERS.map(({ key, logo, maps }) => {
          const name = t(`aboutPage.community.${key}.name`);
          const headingId = `community-${key}`;
          return (
            <article key={key} className="tw-about-partner tw-community-card" aria-labelledby={headingId}>
              <div className="tw-about-partner-logo tw-community-tile">
                <img {...logo} alt={t('aboutPage.community.logo', { name })} loading="lazy" />
              </div>
              <div className="tw-about-partner-text">
                <h3 id={headingId} className="h2">{name}</h3>
                <p className="tw-about-partner-place">{t(`aboutPage.community.${key}.location`)}</p>
                <a
                  href={maps}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tw-about-linkedin tw-about-partner-link"
                  aria-label={t('aboutPage.community.mapLabel', { name })}
                >
                  {t('aboutPage.community.map')}
                  <Icon name="ArrowUpRight" size={20} />
                </a>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
