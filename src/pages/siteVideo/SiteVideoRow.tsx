import { useId, useMemo } from 'react';
import words from 'virtual:thinkerwell/messages/siteVideo';
import { useI18n, withWords } from '../../i18n';
import { SiteVideo } from './SiteVideo';
import type { SiteVideoId } from './siteVideos';

/** "Short videos": a few of Thinkerwell's own videos side by side (For educators, For organisations). Nothing of one downloads before its tap. */
export function SiteVideoRow({ videos, className }: { videos: readonly SiteVideoId[]; className?: string }) {
  const parent = useI18n();
  const { t } = useMemo(() => withWords(parent, words), [parent]);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={className ? `tw-sitevideo-section ${className}` : 'tw-sitevideo-section'}>
      <h2 id={titleId} className="h2">
        {t('siteVideo.rowTitle')}
      </h2>
      <p>{t('siteVideo.rowBody')}</p>
      <div className="tw-sitevideo-row">
        {videos.map((id) => (
          <SiteVideo key={id} video={id} compact titled />
        ))}
      </div>
    </section>
  );
}
