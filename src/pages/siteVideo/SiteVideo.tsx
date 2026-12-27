import { useEffect, useId, useMemo, useRef, useState, type SyntheticEvent } from 'react';
import words from 'virtual:thinkerwell/messages/siteVideo';
import { Badge, Button, Icon, StatusBanner, VideoCard } from '../../components/ds';
import { ENGLISH, findLocale, useI18n, withWords } from '../../i18n';
import { formatDuration } from '../../lesson/format';
import { isSaveDataOn } from '../../offline/saveData';
import { getStore } from '../../storage';
import { SITE_VIDEOS, type SiteVideoId } from './siteVideos';
import './SiteVideo.css';

/** How long the video may take to show its first frame before the written version takes its place. */
export const SITE_VIDEO_TIMEOUT_MS = 20_000;

const MASCOT_SRC = '/images/thinkerwell-mascot-transparent.png';

/**
 * What shows:
 * - 'poster': drawn here, nothing of the video downloaded yet;
 * - 'player': the video, created by the tap on "Watch the video";
 * - 'written': what the video says ("Read instead").
 */
type View = 'poster' | 'player' | 'written';

/** Why the written version is showing, for its message ('choice': the reader chose it). */
type WrittenReason = 'choice' | 'save-data' | 'timeout' | 'offline' | 'unavailable';

type FocusTarget = 'player' | 'written' | 'watch';

/**
 * The device's "Save data" choice (settings.saveData): null until read, and
 * where this browser window can't store anything. Read once; it changes only
 * on the Settings page.
 */
function useSaveDataChoice(): boolean | null {
  const [choice, setChoice] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    getStore()
      .then((store) => store.getSettings())
      .then(
        (settings) => {
          if (alive) setChoice(settings.saveData);
        },
        () => undefined,
      );
    return () => {
      alive = false;
    };
  }, []);
  return choice;
}

function deviceIsOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/** Whether focus is in the video's area (or nowhere), so moving it to the written version won't pull it from elsewhere on the page. */
function focusIsHere(root: HTMLElement | null): boolean {
  const active = document.activeElement;
  return !active || active === document.body || Boolean(root?.contains(active));
}

/**
 * The picture under the play button: a still from the video, a small file
 * of its own (under 25 kB, never precached, fetched only as it scrolls near).
 * Offline, or if it can't load, the mascot the site already has.
 */
function Poster({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <img className="tw-sitevideo-mascot" src={MASCOT_SRC} alt="" width={422} height={423} />
  ) : (
    <img className="tw-sitevideo-still" src={src} alt="" width={800} height={450} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}

export interface SiteVideoProps {
  video: SiteVideoId;
  /** 'secondary' where the page already has its one ink primary button. */
  watchVariant?: 'primary' | 'secondary';
  /** On a laptop, the picture and its details side by side (a video across the whole page). */
  wide?: boolean;
  /** The title's heading level: 3 under a section's h2 (the default), 2 where the card follows the page's h1. */
  headingLevel?: 2 | 3;
  /**
   * The picture alone as the card (About): no "Optional" tag, title or
   * details. The poster is the play button, named with the video's title;
   * "Read instead" and the data it uses sit in one quiet line under it, so
   * the written version is still one tap away.
   */
  compact?: boolean;
  /**
   * compact, with the title over the picture and one line about it under the
   * title: for several videos in a row (./SiteVideoRow.tsx). With Save data on
   * or offline it stays small, with "Read instead", rather than opening the
   * whole written version of every video on the page.
   */
  titled?: boolean;
}

/**
 * One of Thinkerwell's own videos (./siteVideos.ts), played from this site,
 * with the same promises as a lesson's Watch step (CLAUDE.md):
 *
 * - Nothing of the video downloads until "Watch the video" is tapped; the
 *   poster is a small still of its own (Poster above). The tap
 *   starts it (it never plays by itself), with captions on: the page's
 *   language's subtitles where there are some (Indonesian), else English.
 * - "Read instead" shows what the video says, in the reader's language.
 * - With "Save data" on (Settings, or the browser's data saver until
 *   someone chooses) the written version shows and the video isn't offered.
 * - Offline, or if the first frame hasn't arrived 20 seconds after the tap,
 *   or the file can't play, the written version shows with a kind message
 *   and "Try the video again".
 * - The files are never in the offline copy (vite.config.ts), so the video
 *   costs nothing to anyone who doesn't watch it. Its words are in the
 *   offline copy with this code, so "Read instead" works offline.
 */
export function SiteVideo({ video: id, watchVariant = 'primary', wide = false, headingLevel = 3, compact = false, titled = false }: SiteVideoProps) {
  const WrittenHeading = headingLevel === 2 ? 'h2' : 'h3';
  const TitleHeading = WrittenHeading;
  // The videos' words (`siteVideo` in en.json and id.json) load with this
  // code, not with the app (src/i18n/lazyGroups.ts): a first visit to the
  // home page never downloads the transcripts.
  const parent = useI18n();
  const { t, formatNumber, englishLang, locale } = useMemo(() => withWords(parent, words), [parent]);
  const saveData = isSaveDataOn(useSaveDataChoice());
  const video = SITE_VIDEOS[id];
  const title = t(video.title);

  const [view, setView] = useState<View>(() => (deviceIsOffline() && !titled ? 'written' : 'poster'));
  const [reason, setReason] = useState<WrittenReason | null>(() => (deviceIsOffline() && !titled ? 'offline' : null));
  /** Bumped on every tap of Watch, so a retry makes a fresh player and a fresh timer. */
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const writtenHeadingRef = useRef<HTMLHeadingElement>(null);
  const focusNext = useRef<FocusTarget | null>(null);
  const writtenId = useId();

  // Save data can't be overridden here: no player, whatever the state says.
  const shownView: View = saveData ? (titled && view !== 'written' ? 'poster' : 'written') : view;
  const shownReason: WrittenReason | null = saveData ? 'save-data' : reason;

  // Move focus after the view changes, so it never sits on a removed button.
  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === 'player') videoRef.current?.focus();
    else if (target === 'written') writtenHeadingRef.current?.focus();
    else if (target === 'watch') rootRef.current?.querySelector<HTMLButtonElement>('.tw-video-actions button, .tw-sitevideo-poster')?.focus();
  }, [shownView, attempt]);

  // The tap on "Watch the video" starts it. If the browser won't (some ask
  // for a tap on the video itself), its own play button is there.
  useEffect(() => {
    if (shownView !== 'player') return;
    const element = videoRef.current;
    if (!element || typeof element.play !== 'function') return;
    try {
      void Promise.resolve(element.play()).catch(() => undefined);
    } catch {
      // Not playable here (a test environment); the controls stay.
    }
  }, [shownView, attempt]);

  // Until the first frame arrives: the 20-second fallback, and going offline.
  useEffect(() => {
    if (shownView !== 'player' || loaded) return undefined;
    const fallBack = (why: WrittenReason) => {
      if (focusIsHere(rootRef.current)) focusNext.current = 'written';
      setAnnouncement('');
      setReason(why);
      setView('written');
    };
    const onOffline = () => fallBack('offline');
    window.addEventListener('offline', onOffline);
    const timer = setTimeout(() => fallBack('timeout'), SITE_VIDEO_TIMEOUT_MS);
    return () => {
      window.removeEventListener('offline', onOffline);
      clearTimeout(timer);
    };
  }, [shownView, loaded, attempt]);

  const watchVideo = () => {
    if (saveData) return;
    if (deviceIsOffline()) {
      focusNext.current = 'written';
      setReason('offline');
      setView('written');
      return;
    }
    focusNext.current = 'player';
    setLoaded(false);
    setReason(null);
    setAttempt((n) => n + 1);
    setView('player');
    setAnnouncement(t('siteVideo.playerOpened'));
  };

  const readInstead = () => {
    focusNext.current = 'written';
    setAnnouncement('');
    setReason('choice');
    setView('written');
  };

  const closeVideo = () => {
    focusNext.current = 'watch';
    setAnnouncement('');
    setView('poster');
  };

  const onVideoError = () => {
    if (focusIsHere(rootRef.current)) focusNext.current = 'written';
    setAnnouncement('');
    setReason('unavailable');
    setView('written');
  };

  // Safari ignores a track's `default` flag, so the captions would stay
  // off. Turn on the one that matches the page's language once the
  // video's details are known (a learner can still switch them off).
  const showDefaultTrack = (event: SyntheticEvent<HTMLVideoElement>) => {
    const wanted = locale in video.subtitles ? locale : 'en';
    for (const track of Array.from(event.currentTarget.textTracks)) {
      if (track.language === wanted && track.mode !== 'showing') track.mode = 'showing';
    }
  };

  const player =
    shownView === 'player' ? (
      <video
        key={attempt}
        ref={videoRef}
        src={video.src}
        controls
        playsInline
        // Focusable everywhere (most browsers make a video with
        // controls focusable; this makes sure), so focus can move
        // to it from the removed "Watch the video" button or poster.
        tabIndex={0}
        preload="auto"
        aria-label={title}
        onLoadedMetadata={showDefaultTrack}
        onLoadedData={() => setLoaded(true)}
        onError={onVideoError}
      >
        {/* Each track's name in the player's menu is the language's own name, as the header's switch shows it. The page's language's track is on; English captions otherwise. */}
        <track kind="captions" src={video.captions} srcLang="en" label={ENGLISH.definition.endonym} default={!(locale in video.subtitles)} />
        {Object.entries(video.subtitles).map(([code, src]) => (
          <track key={code} kind="subtitles" src={src} srcLang={code} label={findLocale(code)?.endonym ?? code} default={code === locale} />
        ))}
      </video>
    ) : null;

  const videoFailed = shownReason === 'timeout' || shownReason === 'offline' || shownReason === 'unavailable';
  const banner: { icon: 'WifiOff' | 'Clock' | 'Info'; title: string } | null =
    shownReason === 'save-data'
      ? { icon: 'WifiOff', title: t('siteVideo.saveDataTitle') }
      : shownReason === 'offline'
        ? { icon: 'WifiOff', title: t('siteVideo.offlineTitle') }
        : shownReason === 'timeout'
          ? { icon: 'Clock', title: t('siteVideo.timeoutTitle') }
          : shownReason === 'unavailable'
            ? { icon: 'Info', title: t('siteVideo.unavailableTitle') }
            : null;

  return (
    <div ref={rootRef} className={wide ? 'tw-sitevideo tw-sitevideo-wide' : 'tw-sitevideo'}>
      {shownView === 'written' ? (
        <div className="tw-sitevideo-written-wrap">
          {banner ? (
            <StatusBanner tone="info" icon={banner.icon} title={banner.title}>
              {t('siteVideo.sameWords')}
            </StatusBanner>
          ) : null}
          <article className="tw-sitevideo-written" aria-labelledby={writtenId}>
            <span className="eyebrow tw-sitevideo-written-part">{t('siteVideo.writtenPart')}</span>
            <WrittenHeading id={writtenId} ref={writtenHeadingRef} className="tw-sitevideo-written-h" tabIndex={-1}>
              {title}
            </WrittenHeading>
            <div className="tw-sitevideo-written-text">
              {video.words.map((key) => (
                <p key={key}>{t(key)}</p>
              ))}
            </div>
            {video.sources ? <p className="small tw-sitevideo-sources">{t(video.sources)}</p> : null}
            {saveData ? null : (
              <div className="tw-sitevideo-written-actions">
                <Button variant="secondary" icon={videoFailed ? 'RotateCcw' : 'Play'} onClick={watchVideo}>
                  {t(videoFailed ? 'siteVideo.tryAgain' : 'siteVideo.watchInstead')}
                </Button>
              </div>
            )}
          </article>
        </div>
      ) : compact ? (
        <div className="tw-sitevideo-compact">
          {titled ? (
            <>
              <TitleHeading className="tw-sitevideo-row-title">{title}</TitleHeading>
              <p className="tw-sitevideo-row-blurb">{t(video.blurb)}</p>
            </>
          ) : null}
          {/* With Save data on (only `titled` gets here then) the picture would offer a video that isn't there. */}
          {saveData ? null : <div className="tw-sitevideo-frame">
            {player ?? (
              <button type="button" className="tw-sitevideo-poster" onClick={watchVideo} aria-label={t('siteVideo.playLabel', { title })}>
                <Poster src={video.poster} />
                <span className="tw-video-play" aria-hidden="true">
                  <Icon name="Play" size={34} />
                </span>
                <span className="tw-video-len" aria-hidden="true">
                  <Badge tone="ink" icon="Clock">
                    {formatDuration(video.seconds, formatNumber)}
                  </Badge>
                </span>
              </button>
            )}
          </div>}
          <div className="tw-sitevideo-quiet">
            <button type="button" className="tw-sitevideo-link" onClick={readInstead}>
              <Icon name="BookOpen" size={20} />
              {t('ds.content.video.readInsteadDefault')}
            </button>
            {shownView === 'player' ? (
              <button type="button" className="tw-sitevideo-link" onClick={closeVideo}>
                <Icon name="X" size={20} />
                {t('siteVideo.closeVideo')}
              </button>
            ) : (
              <span className="small tw-sitevideo-data">{saveData ? t('siteVideo.saveDataTitle') : t('siteVideo.dataUse', { mb: video.megabytes })}</span>
            )}
          </div>
          {/* The video is in English; say so when the page isn't. */}
          {englishLang.lang ? <p className="small tw-sitevideo-data tw-sitevideo-compact-note">{t('siteVideo.inEnglish')}</p> : null}
        </div>
      ) : (
        <VideoCard
          title={title}
          titleInEnglish={false}
          headingLevel={headingLevel}
          duration={formatDuration(video.seconds, formatNumber)}
          captions={t('siteVideo.captions')}
          watchVariant={watchVariant}
          onWatch={watchVideo}
          onReadInstead={readInstead}
          watching={shownView === 'player'}
          posterArt={<Poster src={video.poster} />}
          // The still has words of its own in that corner, which the tag would cover.
          optionalTag={false}
          player={player ?? undefined}
          actions={
            shownView === 'player' ? (
              <Button variant="ghost" icon="X" onClick={closeVideo}>
                {t('siteVideo.closeVideo')}
              </Button>
            ) : undefined
          }
        >
          <p className="tw-sitevideo-blurb">{t(video.blurb)}</p>
          <p className="small tw-sitevideo-data">{t('siteVideo.dataUse', { mb: video.megabytes })}</p>
          {/* The video is in English; say so when the page isn't. */}
          {englishLang.lang ? (
            <p className="tw-sitevideo-language">
              <Icon name="Globe" size={20} />
              <span>{t('siteVideo.inEnglish')}</span>
            </p>
          ) : null}
        </VideoCard>
      )}
      <p className="tw-visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  );
}
