import { sharedNow } from '../../classes/sharing';
import { useI18n } from '../../i18n';
import { useLessonPlayer } from '../../lesson/LessonPlayerContext';

/** True while this learner shares their writing with an online class (they said yes on Home, and the class has it on). */
export function useTeacherReads(): boolean {
  const { mode, progress, settings } = useLessonPlayer();
  return mode === 'learner' && sharedNow(settings.classLinks?.[progress.learnerId]).includes('writing');
}

/** Under a writing box: a teacher can read this. Said where the learner writes, not only on Home when they agreed. */
export function TeacherReadsNote() {
  const { t } = useI18n();
  return useTeacherReads() ? <p className="tw-reflect-journal">{t('lessonPlayer.teacherReads')}</p> : null;
}
