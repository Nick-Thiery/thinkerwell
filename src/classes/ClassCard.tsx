import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import words from 'virtual:thinkerwell/messages/classJoin';
import { Button, TextField } from '../components/ds';
import { useI18n, withWords } from '../i18n';
import { useLearnerSession } from '../session';
import { getStore, onSettingsSaved, type ClassLink, type Learner } from '../storage';
import { ApiError, lookupClass, type ApiProblem } from './client';
import { answerSharing, declineSharing, forgetClassCode, joinClass, leaveClass } from './links';
import { normaliseClassCode } from './protocol';
import { sharedNow, stillToAsk, type ShareKind } from './sharing';

type Step = { kind: 'idle' } | { kind: 'looking' } | { kind: 'found'; code: string; className: string; orgName: string; shares: ShareKind[] } | { kind: 'problem'; problem: ApiProblem | 'bad-code' };

interface ClassCardProps {
  learner: Learner;
  /** A class code to ask about at once (./useClassCardPlace.ts). */
  givenCode?: string | null;
  /** Across the page rather than beside the journal. */
  prominent?: boolean;
}

/**
 * "Your class" on the learner's Home (docs/notes/online-classes.md): join
 * an online class with the code a teacher gave, see that you're sharing and
 * stop, or learn that the class has ended. Nothing is sent until the learner
 * has seen what their teacher will see and tapped "Join this class". Loaded after
 * the first paint, with its own words.
 *
 * A learner who typed their class's code as they made their profile is asked
 * straight away: the card opens on that class, found with the code alone (27
 * December 2026: typing it there looked like joining, but didn't join).
 */
export default function ClassCard({ learner, givenCode: given = null, prominent = false }: ClassCardProps) {
  const parent = useI18n();
  const { t, tx } = useMemo(() => withWords(parent, words), [parent]);
  const { storageAvailable } = useLearnerSession();
  const [link, setLink] = useState<ClassLink | null | undefined>(undefined);
  // The code to ask about without a tap, until it is answered once.
  const [givenCode, setGivenCode] = useState(given);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const fieldId = useId();

  useEffect(() => {
    if (!storageAvailable) return undefined;
    let alive = true;
    void getStore()
      .then((store) => store.getSettings())
      .then(
        (settings) => alive && setLink(settings.classLinks?.[learner.id] ?? null),
        () => alive && setLink(null),
      );
    const stop = onSettingsSaved((settings) => setLink(settings.classLinks?.[learner.id] ?? null));
    return () => {
      alive = false;
      stop();
    };
  }, [learner.id, storageAvailable]);

  if (!storageAvailable || link === undefined) return null;

  // The buttons that answered are gone, so the keyboard goes on from the card's title.
  const answered = () => {
    setGivenCode(null);
    titleRef.current?.focus();
  };

  return (
    <section className={prominent ? 'tw-class-card tw-class-card-prominent' : 'tw-class-card'} aria-labelledby={titleId}>
      <h2 id={titleId} ref={titleRef} className="h3" tabIndex={-1}>
        {t('classJoin.title')}
      </h2>
      {link?.ended ? (
        <Ended link={link} learnerId={learner.id} t={t} tx={tx} />
      ) : link ? (
        <Sharing link={link} learnerId={learner.id} t={t} />
      ) : (
        <Join learner={learner} givenCode={givenCode} onAnswered={answered} fieldId={fieldId} t={t} />
      )}
    </section>
  );
}

type T = ReturnType<typeof useI18n>['t'];

/** Looks a tidy code up: the class to ask about, or what went wrong. Sends the code and nothing about the learner. */
async function findClass(code: string): Promise<Step> {
  try {
    const found = await lookupClass(code);
    return { kind: 'found', code, ...found, shares: found.shares ?? [] };
  } catch (error) {
    return { kind: 'problem', problem: error instanceof ApiError ? error.problem : 'failed' };
  }
}

/** What a class shares besides progress, in the learner's words, one line each. */
function KindList({ kinds, t }: { kinds: readonly ShareKind[]; t: T }) {
  return (
    <ul className="tw-class-kinds">
      {kinds.map((kind) => (
        <li key={kind}>{t(`classJoin.kind.${kind}`)}</li>
      ))}
    </ul>
  );
}

interface JoinProps {
  learner: Learner;
  givenCode: string | null;
  onAnswered: () => void;
  fieldId: string;
  t: T;
}

function Join({ learner, givenCode, onAnswered, fieldId, t }: JoinProps) {
  const [open, setOpen] = useState(givenCode !== null);
  const [code, setCode] = useState(givenCode ?? '');
  const [step, setStep] = useState<Step>(givenCode ? { kind: 'looking' } : { kind: 'idle' });
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!givenCode) return undefined;
    let alive = true;
    void findClass(givenCode).then((next) => alive && setStep(next));
    return () => {
      alive = false;
    };
  }, [givenCode]);

  async function find(event: FormEvent) {
    event.preventDefault();
    const normal = normaliseClassCode(code);
    if (!normal) {
      setStep({ kind: 'problem', problem: 'bad-code' });
      return;
    }
    setStep({ kind: 'looking' });
    setStep(await findClass(normal));
  }

  async function join(agreed: readonly ShareKind[]) {
    if (step.kind !== 'found') return;
    setJoining(true);
    try {
      const store = await getStore();
      onAnswered();
      await joinClass(store, learner.id, step, new Date(), agreed);
    } finally {
      setJoining(false);
    }
  }

  async function notNow() {
    setStep({ kind: 'idle' });
    // Saved before the card changes, so leaving straight after can't lose the answer and ask again.
    try {
      await forgetClassCode(await getStore(), learner.id);
    } finally {
      setOpen(false);
      setCode('');
      onAnswered();
    }
  }

  if (!open) {
    return (
      <>
        <p className="small">{t('classJoin.intro')}</p>
        <Button variant="secondary" icon="Users" onClick={() => setOpen(true)}>
          {t('classJoin.open')}
        </Button>
      </>
    );
  }

  if (step.kind === 'found') {
    return (
      <div className="tw-class-confirm">
        <p className="tw-class-name">
          <strong translate="no">{step.className}</strong>
          <span className="small" translate="no">
            {step.orgName}
          </span>
        </p>
        <p>{t('classJoin.whatTeacherSees', { name: learner.name })}</p>
        {step.shares.length > 0 ? (
          <>
            <p>{t('classJoin.alsoShares')}</p>
            <KindList kinds={step.shares} t={t} />
            <p className="small">{t('classJoin.yourChoice')}</p>
          </>
        ) : (
          <p className="small">{t('classJoin.whatTheyDontSee')}</p>
        )}
        <div className="tw-class-actions">
          {step.shares.length > 0 ? (
            <Button variant="secondary" icon="Check" onClick={() => void join(step.shares)} disabled={joining}>
              {t('classJoin.joinAll')}
            </Button>
          ) : null}
          <Button variant="secondary" icon={step.shares.length > 0 ? undefined : 'Check'} onClick={() => void join([])} disabled={joining}>
            {step.shares.length > 0 ? t('classJoin.joinProgress') : t('classJoin.join')}
          </Button>
          <Button variant="ghost" onClick={() => void notNow()}>
            {t('classJoin.cancel')}
          </Button>
        </div>
      </div>
    );
  }

  const problem = step.kind === 'problem' ? t(`classJoin.problem.${step.problem}`) : undefined;
  return (
    <form className="tw-class-form" onSubmit={(event) => void find(event)} noValidate>
      <TextField
        id={fieldId}
        label={t('classJoin.codeLabel')}
        placeholder={t('classJoin.codePlaceholder')}
        helper={problem ?? t('classJoin.codeHelper')}
        invalid={step.kind === 'problem'}
        value={code}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        onValueChange={(value) => {
          setCode(value);
          if (step.kind === 'problem') setStep({ kind: 'idle' });
        }}
      />
      <Button variant="secondary" type="submit" icon="Search" disabled={step.kind === 'looking'}>
        {step.kind === 'looking' ? t('classJoin.looking') : t('classJoin.find')}
      </Button>
    </form>
  );
}

function Sharing({ link, learnerId, t }: { link: ClassLink; learnerId: string; t: T }) {
  const [asking, setAsking] = useState(false);
  const shared = sharedNow(link);
  const wanted = stillToAsk(link);
  // Said "Not now", or only progress: they can still change their mind.
  const refused = (link.shares ?? []).filter((kind) => link.declined?.includes(kind) && !shared.includes(kind));
  return (
    <>
      <p className="tw-class-name">
        <strong translate="no">{link.className}</strong>
        <span className="small" translate="no">
          {link.orgName}
        </span>
      </p>
      {shared.length > 0 ? (
        <>
          <p className="small">{t('classJoin.sharingProgress')}</p>
          <p className="small">{t('classJoin.sharingMore')}</p>
          <KindList kinds={shared} t={t} />
          <p className="small">{t('classJoin.neverRecordings')}</p>
        </>
      ) : (
        <p className="small">{t('classJoin.sharing')}</p>
      )}
      {wanted.length > 0 ? (
        // The class has something on that this learner hasn't been asked about: nothing of it is sent until they say yes.
        <div className="tw-class-confirm" role="group" aria-label={t('classJoin.askMore')}>
          <p>
            <strong>{t('classJoin.askMore')}</strong>
          </p>
          <KindList kinds={wanted} t={t} />
          <p className="small">{t('classJoin.yourChoice')}</p>
          <div className="tw-class-actions">
            <Button variant="secondary" icon="Check" onClick={() => void getStore().then((store) => answerSharing(store, learnerId, 'all'))}>
              {t('classJoin.shareThese')}
            </Button>
            <Button variant="ghost" onClick={() => void getStore().then((store) => declineSharing(store, learnerId))}>
              {t('classJoin.cancel')}
            </Button>
          </div>
        </div>
      ) : refused.length > 0 && !asking ? (
        <div className="tw-class-confirm">
          <p className="small">{t('classJoin.notShared')}</p>
          <KindList kinds={refused} t={t} />
          <Button variant="ghost" onClick={() => void getStore().then((store) => answerSharing(store, learnerId, 'all'))}>
            {t('classJoin.shareThese')}
          </Button>
        </div>
      ) : null}
      {shared.length > 0 && !asking ? (
        <Button variant="ghost" onClick={() => void getStore().then((store) => answerSharing(store, learnerId, 'progress'))}>
          {t('classJoin.onlyProgress')}
        </Button>
      ) : null}
      {asking ? (
        <div className="tw-class-confirm">
          <p>{t('classJoin.stopQuestion')}</p>
          <div className="tw-class-actions">
            <Button
              variant="secondary"
              onClick={() => {
                void getStore().then((store) => leaveClass(store, learnerId));
              }}
            >
              {t('classJoin.stop')}
            </Button>
            <Button variant="ghost" onClick={() => setAsking(false)}>
              {t('classJoin.keep')}
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="ghost" onClick={() => setAsking(true)}>
          {t('classJoin.stopOpen')}
        </Button>
      )}
    </>
  );
}

function Ended({ link, learnerId, t, tx }: { link: ClassLink; learnerId: string; t: T; tx: ReturnType<typeof useI18n>['tx'] }) {
  return (
    <>
      <p>
        {tx('classJoin.ended', {
          className: <span translate="no">{link.className}</span>,
        })}
      </p>
      <Button variant="secondary" onClick={() => void getStore().then((store) => leaveClass(store, learnerId))}>
        {t('classJoin.endedOk')}
      </Button>
    </>
  );
}
