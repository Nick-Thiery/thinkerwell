import type { MessageKey } from '../../i18n';

/**
 * Thinkerwell's own videos about Thinkerwell (docs/notes/site-videos.md),
 * shown on About, For educators, For organisations and the setup checklist. They are files on
 * this site (public/video/), not YouTube embeds, so nothing loads from
 * another server. Each file name carries a version: the files are cached
 * for a year (vercel.json), so a changed video gets a new name.
 *
 * The words of each video are in the messages (`siteVideo.<id>`), so the
 * written version ("Read instead") is in the reader's language even though
 * the video is in English.
 */
export interface SiteVideo {
  /** The MP4 (H.264 and AAC, 1280×720, "fast start"). */
  src: string;
  /** English captions (WebVTT), made from the narration's word timings. */
  captions: string;
  /**
   * Subtitles in every other language offered (WebVTT), by language code: the
   * written version's words on the English lines' timings. AI-drafted and
   * flagged for the native reviewers like the rest of the interface
   * (docs/translation/README.md).
   */
  subtitles: Readonly<Record<string, string>>;
  /** A still from the video, under the play button (WebP, 800×450, under 25 kB; never precached). */
  poster: string;
  /** Length in seconds, shown on the poster. */
  seconds: number;
  /** About how many megabytes it downloads, rounded up, said under the title. */
  megabytes: number;
  title: MessageKey;
  /** One line on what it shows, under the title. */
  blurb: MessageKey;
  /** What the narration says, a paragraph per message: the written version. */
  words: readonly MessageKey[];
  /** The sources of any figures it quotes, under the written version. */
  sources?: MessageKey;
}

export type SiteVideoId = 'explore' | 'organisation' | 'session' | 'setup' | 'online' | 'tutor';

/** The files of one version of a video, all named after it. */
function files(name: string): Pick<SiteVideo, 'src' | 'captions' | 'subtitles' | 'poster'> {
  const subtitles = Object.fromEntries(['id', 'ms', 'vi', 'th', 'km'].map((code) => [code, `/video/${name}.${code}.vtt`]));
  return { src: `/video/${name}.mp4`, captions: `/video/${name}.en.vtt`, subtitles, poster: `/images/posters/${name}.webp` };
}

export const SITE_VIDEOS: Record<SiteVideoId, SiteVideo> = {
  // "Explore your world" (v6): what Thinkerwell is and why. On About.
  explore: {
    ...files('explore-your-world-v6'),
    seconds: 67,
    megabytes: 8,
    title: 'siteVideo.explore.title',
    blurb: 'siteVideo.explore.blurb',
    words: ['siteVideo.explore.p1', 'siteVideo.explore.p2', 'siteVideo.explore.p3', 'siteVideo.explore.p4', 'siteVideo.explore.p5', 'siteVideo.explore.p6'],
    sources: 'siteVideo.explore.sources',
  },
  // What an organisation gets, and what its dashboard can show. On For organisations.
  organisation: {
    ...files('for-organisations-v1'),
    seconds: 55,
    megabytes: 5,
    title: 'siteVideo.organisation.title',
    blurb: 'siteVideo.organisation.blurb',
    words: ['siteVideo.organisation.p1', 'siteVideo.organisation.p2', 'siteVideo.organisation.p3', 'siteVideo.organisation.p4', 'siteVideo.organisation.p5', 'siteVideo.organisation.p6'],
  },
  // "Run a session": a session from start to finish. On For educators and For organisations.
  session: {
    ...files('run-a-session-v3'),
    seconds: 50,
    megabytes: 4,
    title: 'siteVideo.session.title',
    blurb: 'siteVideo.session.blurb',
    words: ['siteVideo.session.p1', 'siteVideo.session.p2', 'siteVideo.session.p3', 'siteVideo.session.p4', 'siteVideo.session.p5', 'siteVideo.session.p6'],
  },
  // "Set up a device": the checklist, step by step. On "Set up this device".
  setup: {
    ...files('set-up-a-device-v3'),
    seconds: 56,
    megabytes: 5,
    title: 'siteVideo.setup.title',
    blurb: 'siteVideo.setup.blurb',
    words: ['siteVideo.setup.p1', 'siteVideo.setup.p2', 'siteVideo.setup.p3', 'siteVideo.setup.p4', 'siteVideo.setup.p5', 'siteVideo.setup.p6'],
  },
  // "Follow your class online": the class code, the dashboard and the switches (docs/notes/online-classes.md). On For educators and For organisations.
  online: {
    ...files('follow-your-class-v1'),
    seconds: 44,
    megabytes: 4,
    title: 'siteVideo.online.title',
    blurb: 'siteVideo.online.blurb',
    words: ['siteVideo.online.p1', 'siteVideo.online.p2', 'siteVideo.online.p3', 'siteVideo.online.p4', 'siteVideo.online.p5', 'siteVideo.online.p6'],
  },
  // "A tutor on the device": Suggestions (docs/content/PERSONALIZATION_SPEC.md). On For educators and For organisations.
  tutor: {
    ...files('adaptive-tutor-v1'),
    seconds: 62,
    megabytes: 6,
    title: 'siteVideo.tutor.title',
    blurb: 'siteVideo.tutor.blurb',
    words: ['siteVideo.tutor.p1', 'siteVideo.tutor.p2', 'siteVideo.tutor.p3', 'siteVideo.tutor.p4', 'siteVideo.tutor.p5', 'siteVideo.tutor.p6'],
    sources: 'siteVideo.tutor.sources',
  },
};
