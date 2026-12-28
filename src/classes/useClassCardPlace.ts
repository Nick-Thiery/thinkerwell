import { useEffect, useState } from 'react';
import { getStore } from '../storage';
import { normaliseClassCode } from './protocol';
import { stillToAsk } from './sharing';

/**
 * Where "Your class" goes on the learner's Home:
 *
 * - 'first', above everything, when it has something to ask: a class to join
 *   (they gave its code with their profile) or something new it would like shared.
 * - 'top', after where to go next, for a learner in no class: on a phone the
 *   way in was almost four screens down (27 December 2026).
 * - 'aside', with the journal, once they are in one.
 *
 * Decided once for each visit, so the card doesn't move as it is answered.
 * Null until the device's settings are read, and without storage.
 */
export type ClassCardPlace = 'first' | 'top' | 'aside';

export interface ClassCardSpot {
  place: ClassCardPlace;
  /** The class code this learner gave and hasn't answered about, tidy; null if there is none to ask about. */
  givenCode: string | null;
}

export function useClassCardPlace(learnerId: string, storageAvailable: boolean): ClassCardSpot | null {
  const [decided, setDecided] = useState<(ClassCardSpot & { learnerId: string }) | null>(null);
  const known = decided?.learnerId === learnerId;
  useEffect(() => {
    if (!storageAvailable || known) return undefined;
    let alive = true;
    // Read from the device, not the session's copy of the learner: joining and "Not now" change the code there.
    void spotFor(learnerId)
      .catch((): ClassCardSpot => ({ place: 'top', givenCode: null }))
      .then((spot) => {
        if (alive) setDecided({ ...spot, learnerId });
      });
    return () => {
      alive = false;
    };
  }, [learnerId, known, storageAvailable]);
  return known ? decided : null;
}

async function spotFor(learnerId: string): Promise<ClassCardSpot> {
  const store = await getStore();
  const [settings, learners] = await Promise.all([store.getSettings(), store.listLearners()]);
  const link = settings.classLinks?.[learnerId];
  if (link) return { place: link.ended || stillToAsk(link).length > 0 ? 'first' : 'aside', givenCode: null };
  const givenCode = normaliseClassCode(learners.find((learner) => learner.id === learnerId)?.classCode ?? '');
  return { place: givenCode ? 'first' : 'top', givenCode };
}
