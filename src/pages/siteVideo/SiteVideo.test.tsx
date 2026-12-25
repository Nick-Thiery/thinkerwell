import { existsSync } from 'node:fs';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../../i18n';
import { LOCALES } from '../../i18n/locales';
import en from '../../i18n/messages/en.json';
import { deleteAllData, getStore } from '../../storage';
import { SiteVideo, SITE_VIDEO_TIMEOUT_MS } from './SiteVideo';
import { SITE_VIDEOS } from './siteVideos';

let play: ReturnType<typeof vi.spyOn>;

beforeEach(async () => {
  await deleteAllData();
  // jsdom can't play media.
  play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'connection');
  Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
});

/** Lets the component's one read of the device settings finish, so fake timers can't hold IndexedDB up. */
async function settingsRead(): Promise<void> {
  await act(async () => {
    await (await getStore()).getSettings();
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Fakes only the clock the 20-second fallback uses. */
function fakeClock(): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
}

/** The <video> element, if there is one. */
function videoElement(container: HTMLElement): HTMLVideoElement | null {
  return container.querySelector('video');
}

describe('SiteVideo', () => {
  it('shows a poster drawn here, and downloads nothing of the video before the tap', () => {
    const { container } = render(<SiteVideo video="explore" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Explore your world' })).toBeInTheDocument();
    expect(screen.getByText('1:07')).toBeInTheDocument();
    expect(screen.getByText('English captions')).toBeInTheDocument();
    expect(screen.getByText('Uses about 8 MB of data.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Watch the video' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read instead' })).toBeInTheDocument();
    expect(videoElement(container)).toBeNull();
    // Only the still, a small picture of its own; nothing from /video/.
    expect(container.innerHTML).not.toContain('/video/');
    expect(container.querySelector('.tw-video-poster img')).toHaveAttribute('src', '/images/posters/explore-your-world-v6.webp');
  });

  it('plays the site’s own file on the tap, with English captions on, and closes again', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteVideo video="session" />);
    await user.click(screen.getByRole('button', { name: 'Watch the video' }));

    const video = videoElement(container)!;
    expect(video).toHaveAttribute('src', SITE_VIDEOS.session.src);
    expect(video).toHaveAttribute('controls');
    expect(video).not.toHaveAttribute('autoplay');
    expect(video).toHaveAccessibleName('Run a session');
    const [captions, indonesian] = [...video.querySelectorAll('track')];
    expect(captions).toHaveAttribute('kind', 'captions');
    expect(captions).toHaveAttribute('src', SITE_VIDEOS.session.captions);
    expect(captions).toHaveAttribute('srclang', 'en');
    expect(captions).toHaveAttribute('label', 'English');
    expect(captions).toHaveAttribute('default');
    expect(indonesian).toHaveAttribute('kind', 'subtitles');
    expect(indonesian).toHaveAttribute('src', SITE_VIDEOS.session.subtitles.id);
    expect(indonesian).toHaveAttribute('srclang', 'id');
    expect(indonesian).toHaveAttribute('label', 'Bahasa Indonesia');
    expect(indonesian).not.toHaveAttribute('default');
    expect(play).toHaveBeenCalledTimes(1);
    expect(video).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Watch the video' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close the video' }));
    expect(videoElement(container)).toBeNull();
    expect(screen.getByRole('button', { name: 'Watch the video' })).toHaveFocus();
  });

  it('shows every word of the video, and its sources, on "Read instead"', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteVideo video="explore" />);
    await user.click(screen.getByRole('button', { name: 'Read instead' }));

    const heading = screen.getByRole('heading', { level: 3, name: 'Explore your world' });
    expect(heading).toHaveFocus();
    expect(screen.getByText('Written version')).toBeInTheDocument();
    for (const paragraph of Object.entries(en.siteVideo.explore).filter(([key]) => /^p\d$/.test(key))) {
      expect(screen.getByText(paragraph[1])).toBeInTheDocument();
    }
    expect(screen.getByText(en.siteVideo.explore.sources)).toBeInTheDocument();
    expect(videoElement(container)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Watch the video instead' }));
    expect(videoElement(container)).not.toBeNull();
  });

  it('gives every video a paragraph for each of its messages, and names its files after one version', () => {
    for (const video of Object.values(SITE_VIDEOS)) {
      expect(video.words.length).toBeGreaterThan(0);
      expect(video.src).toMatch(/^\/video\/[a-z0-9-]+-v\d+\.mp4$/);
      expect(video.captions).toBe(video.src.replace(/\.mp4$/, '.en.vtt'));
    }
  });

  it('turns the Indonesian subtitles on, instead of the English captions, when the page is Indonesian', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <I18nProvider locale="id">
        <SiteVideo video="session" />
      </I18nProvider>,
    );
    await user.click(await screen.findByRole('button', { name: 'Tonton video' }));
    const [captions, indonesian] = [...videoElement(container)!.querySelectorAll('track')];
    expect(captions).toHaveAttribute('srclang', 'en');
    expect(captions).not.toHaveAttribute('default');
    expect(indonesian).toHaveAttribute('srclang', 'id');
    expect(indonesian).toHaveAttribute('default');
    expect(screen.getByRole('heading', { level: 3, name: 'Menjalankan satu sesi' })).toBeInTheDocument();
  });

  it('turns the Malay subtitles on, instead of the English captions, when the page is Malay', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <I18nProvider locale="ms">
        <SiteVideo video="session" />
      </I18nProvider>,
    );
    await user.click(await screen.findByRole('button', { name: 'Tonton video' }));
    const tracks = [...videoElement(container)!.querySelectorAll('track')];
    const malay = tracks.find((track) => track.getAttribute('srclang') === 'ms');
    expect(tracks[0]).toHaveAttribute('srclang', 'en');
    expect(tracks[0]).not.toHaveAttribute('default');
    expect(malay).toHaveAttribute('src', SITE_VIDEOS.session.subtitles.ms);
    expect(malay).toHaveAttribute('default');
    expect(screen.getByRole('heading', { level: 3, name: 'Jalankan sesi' })).toBeInTheDocument();
  });

  it('shows only the written version when Save data is on', async () => {
    const store = await getStore();
    await store.updateSettings({ saveData: true });
    const { container } = render(<SiteVideo video="explore" />);
    expect(await screen.findByText('Videos are off to save data.')).toBeInTheDocument();
    expect(screen.getByText(en.siteVideo.explore.p1)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Watch the video|Try the video again/ })).not.toBeInTheDocument();
    expect(videoElement(container)).toBeNull();
  });

  it("follows the browser's data saver until someone chooses", () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    render(<SiteVideo video="session" />);
    expect(screen.getByText('Videos are off to save data.')).toBeInTheDocument();
  });

  it('switches to the written version if the file can’t play, with a way to try again', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteVideo video="session" />);
    await user.click(screen.getByRole('button', { name: 'Watch the video' }));
    fireEvent.error(videoElement(container)!);
    expect(screen.getByText("This video can't play here right now.")).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Run a session' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Try the video again' }));
    expect(videoElement(container)).not.toBeNull();
  });

  it('switches to the written version if the first frame takes more than 20 seconds', async () => {
    const { container } = render(<SiteVideo video="session" />);
    await settingsRead();
    fakeClock();
    fireEvent.click(screen.getByRole('button', { name: 'Watch the video' }));
    act(() => {
      vi.advanceTimersByTime(SITE_VIDEO_TIMEOUT_MS - 1);
    });
    expect(videoElement(container)).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText('The video is taking a long time to load.')).toBeInTheDocument();
    expect(videoElement(container)).toBeNull();
  });

  it('keeps playing once the first frame is there, however long it takes', async () => {
    const { container } = render(<SiteVideo video="session" />);
    await settingsRead();
    fakeClock();
    fireEvent.click(screen.getByRole('button', { name: 'Watch the video' }));
    fireEvent.loadedData(videoElement(container)!);
    act(() => {
      vi.advanceTimersByTime(SITE_VIDEO_TIMEOUT_MS * 3);
    });
    expect(videoElement(container)).not.toBeNull();
  });

  it('says the video can’t load when the device is offline', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    render(<SiteVideo video="explore" />);
    expect(screen.getByText("You're offline, so the video can't load now.")).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try the video again' })).toBeInTheDocument();
  });

  it('falls back when the connection goes while the video is loading', async () => {
    const { container } = render(<SiteVideo video="explore" />);
    fireEvent.click(screen.getByRole('button', { name: 'Watch the video' }));
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    await waitFor(() => expect(videoElement(container)).toBeNull());
    expect(screen.getByText("You're offline, so the video can't load now.")).toBeInTheDocument();
  });
});

describe('SiteVideo compact (About)', () => {
  it('is the picture alone: a play button named with the title, the length, and one quiet line', () => {
    const { container } = render(<SiteVideo video="explore" compact />);
    const poster = screen.getByRole('button', { name: 'Play the video: Explore your world' });
    expect(poster.querySelector('img')).toHaveAttribute('src', '/images/posters/explore-your-world-v6.webp');
    expect(screen.getByText('1:07')).toBeInTheDocument();
    // No "Optional" tag, title, captions line, blurb or "Watch the video" button.
    expect(screen.queryByText('Optional')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading')).not.toBeInTheDocument();
    expect(screen.queryByText('English captions')).not.toBeInTheDocument();
    expect(screen.queryByText(en.siteVideo.explore.blurb)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Watch the video' })).not.toBeInTheDocument();
    // "Read instead" and the data it uses are still there.
    expect(screen.getByRole('button', { name: 'Read instead' })).toBeInTheDocument();
    expect(screen.getByText('Uses about 8 MB of data.')).toBeInTheDocument();
    expect(videoElement(container)).toBeNull();
    expect(container.innerHTML).not.toContain('/video/');
  });

  it('plays on a tap on the picture, in the same frame, and closes back to it', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteVideo video="explore" compact />);
    const frame = container.querySelector('.tw-sitevideo-frame');
    await user.click(screen.getByRole('button', { name: 'Play the video: Explore your world' }));
    const video = videoElement(container)!;
    expect(frame).toContainElement(video);
    expect(video).toHaveAttribute('src', SITE_VIDEOS.explore.src);
    expect(video).toHaveAttribute('controls');
    expect(video.querySelector('track[kind="captions"]')).toHaveAttribute('default');
    expect(play).toHaveBeenCalledTimes(1);
    expect(video).toHaveFocus();
    expect(screen.queryByText('Uses about 8 MB of data.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Close the video' }));
    expect(videoElement(container)).toBeNull();
    expect(screen.getByRole('button', { name: 'Play the video: Explore your world' })).toHaveFocus();
  });

  it('shows every word of the video on "Read instead", and can go back to the video', async () => {
    const user = userEvent.setup();
    const { container } = render(<SiteVideo video="explore" compact />);
    await user.click(screen.getByRole('button', { name: 'Read instead' }));
    expect(screen.getByText(en.siteVideo.explore.p1)).toBeInTheDocument();
    expect(screen.getByText(en.siteVideo.explore.sources)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Watch the video instead' }));
    expect(videoElement(container)).not.toBeNull();
  });

  it('with Save data on, shows the written version and offers no video', async () => {
    Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true });
    render(<SiteVideo video="explore" compact />);
    await settingsRead();
    expect(screen.getByText('Videos are off to save data.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Play the video/ })).not.toBeInTheDocument();
  });

  it('shows the mascot where the still can’t load (offline)', () => {
    const { container } = render(<SiteVideo video="session" />);
    fireEvent.error(container.querySelector('.tw-sitevideo-still')!);
    expect(container.querySelector('.tw-video-poster img')).toHaveAttribute('src', '/images/thinkerwell-mascot-transparent.png');
  });

  it('in a row, stays small with Save data on: its title, that videos are off, and "Read instead"', async () => {
    await (await getStore()).updateSettings({ saveData: true });
    const { container } = render(<SiteVideo video="tutor" compact titled />);
    expect(await screen.findByText('Videos are off to save data.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'A tutor on the device' })).toBeInTheDocument();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByRole('button', { name: /Play the video|Watch the video/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Read instead' }));
    expect(screen.getByText(en.siteVideo.tutor.p1)).toBeInTheDocument();
    expect(screen.getByText(en.siteVideo.tutor.sources)).toBeInTheDocument();
  });

  it('has subtitles in every language offered besides English, and a poster and captions of the same version', () => {
    for (const video of Object.values(SITE_VIDEOS)) {
      expect(Object.keys(video.subtitles).sort()).toEqual(LOCALES.filter((l) => l.ready && l.code !== 'en').map((l) => l.code).sort());
      const name = /^\/video\/(.+)\.mp4$/.exec(video.src)![1]!;
      expect([video.captions, ...Object.values(video.subtitles)].every((file) => file.startsWith(`/video/${name}.`))).toBe(true);
      for (const file of [video.src, video.captions, ...Object.values(video.subtitles), video.poster]) expect(existsSync(`public${file}`), file).toBe(true);
    }
  });
});
