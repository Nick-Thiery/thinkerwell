/**
 * The organisations shown under "Partner organisations" on About (Justin's
 * brief of 5 December 2026). One entry per organisation that is actually
 * working with Thinkerwell, never one that has only been contacted, and only
 * once it has agreed to be named with its logo.
 *
 * The words (name, location, description, logo's alt text) are in en.json
 * under `aboutPage.partners.<key>`; the badge and the date line are
 * optional. Keep `startsOn` as the planned start until sessions begin, then
 * change the wording to what is true (never "working together since" before
 * it is).
 *
 * Logos are the organisation's own files, kept whole in
 * docs/design-system/assets/ and made small by scripts/optimise_images.py.
 */
/** Each partner's words in en.json (aboutPage.partners.<key>); add a key with its words. */
export type PartnerKey = 'ftd' | 'agape';

export type PartnerRelationship = 'pilot';

export type Partner = {
  /** Its words: aboutPage.partners.<key>.name, .location, .description and .logoAlt. */
  key: PartnerKey;
  logo: { src: string; width: number; height: number };
  website: string;
  relationship?: PartnerRelationship;
  /** The planned first session, shown as "Pilot starting <month year>" until it has happened. */
  startsOn?: Date;
};

export const PARTNERS: readonly Partner[] = [
  {
    key: 'ftd',
    logo: { src: '/images/partner-friends-of-thai-daughters.png', width: 400, height: 282 },
    website: 'https://friendsofthaidaughters.org/',
    relationship: 'pilot',
    startsOn: new Date(2027, 0, 1),
  },
  {
    // Signed its pilot agreement on 31 December 2026, with its name and logo for announcing the pilot.
    key: 'agape',
    logo: { src: '/images/partner-agape-mission-school.png', width: 363, height: 224 },
    website: 'https://stmaryscathedral.org.my/newsletters/st-marys-agape-mission-school/',
    relationship: 'pilot',
    startsOn: new Date(2027, 1, 1),
  },
];
