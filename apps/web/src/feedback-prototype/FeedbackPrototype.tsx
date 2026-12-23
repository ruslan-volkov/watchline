// PROTOTYPE for issue #407, throwaway. Three variants, switchable with ?variant=A|B|C and the
// bar at the bottom: A dialog from the account menu, B its own two-step page, C corner button
// and a side panel that leaves the page usable.
import { useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@watchline/client';
import { usePreferences } from '../account/usePreferences';
import { Dialog, DialogActions, DialogButton } from '../media/Dialog';
import {
  closeFeedback,
  copyIn,
  type Draft,
  type Kind,
  MAX,
  openFeedback,
  setProto,
  useDraft,
  useProto,
  VARIANTS,
  type Variant,
} from './shared';

const KINDS: Kind[] = ['problem', 'idea'];
const field = 'w-full rounded border border-controlBorder bg-bg px-sm py-sm';
const secondary = 'rounded border border-border px-md py-sm font-semibold';
const primary = 'rounded bg-accent px-md py-sm font-bold text-accentText disabled:opacity-50';

const useCopy = () => copyIn(useTranslation().i18n.language);
const useAccountEmail = () => useAuth().session?.user.email ?? 'camille@exemple.com';

export function FeedbackMenuItem() {
  const copy = useCopy();
  const { variant } = useProto();
  if (variant === 'C') return null;
  return (
    <button type="button" onClick={openFeedback} className={`${secondary} text-left`}>
      {copy.wayIn}
    </button>
  );
}

function Message({ draft, rows }: { draft: Draft; rows: number }) {
  const copy = useCopy();
  const id = useId();
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={id} className="text-sm font-semibold text-textSecondary">
        {copy.message}
      </label>
      <textarea
        id={id}
        rows={rows}
        maxLength={MAX}
        value={draft.message}
        onChange={(event) => draft.setMessage(event.target.value)}
        placeholder={draft.kind ? copy[`${draft.kind}Placeholder`] : copy.placeholder}
        className={`${field} placeholder:text-textMeta`}
      />
      {draft.message.length > MAX - 200 ? (
        <p className="text-right text-sm text-textMeta">
          {draft.message.length} / {MAX}
        </p>
      ) : null}
    </div>
  );
}

function Reply({ draft }: { draft: Draft }) {
  const copy = useCopy();
  const id = useId();
  if (draft.guest) {
    return (
      <div className="flex flex-col gap-xs">
        <label htmlFor={id} className="text-sm font-semibold text-textSecondary">
          {copy.replyGuest}
        </label>
        <input
          id={id}
          type="email"
          value={draft.email}
          onChange={(event) => draft.setEmail(event.target.value)}
          className={field}
        />
        <p className="text-sm text-textMeta">{copy.replyGuestHint}</p>
      </div>
    );
  }
  return (
    <label className="flex items-start gap-sm">
      <input
        type="checkbox"
        className="mt-1"
        checked={draft.reply}
        onChange={(event) => draft.setReply(event.target.checked)}
      />
      <span>
        {copy.replyUser}
        <span className="block text-sm text-textMeta">{draft.accountEmail}</span>
      </span>
    </label>
  );
}

function Context() {
  return <p className="text-sm text-textMeta">{useCopy().context}</p>;
}

function Problem({ draft }: { draft: Draft }) {
  const copy = useCopy();
  if (!draft.problem) return null;
  return (
    <p role="alert" className="font-semibold text-danger">
      {copy[draft.problem]}
    </p>
  );
}

function SentLines({ draft }: { draft: Draft }) {
  const copy = useCopy();
  return (
    <p className="text-textSecondary">
      {copy.sentBody} {draft.replyTo ? copy.sentReply.replace('{{email}}', draft.replyTo) : null}
    </p>
  );
}

function VariantA() {
  const copy = useCopy();
  const { open } = useProto();
  const draft = useDraft(useAccountEmail());
  const sent = draft.status === 'sent';
  const close = () => {
    closeFeedback();
    if (sent) draft.reset();
  };
  return (
    <Dialog open={open} title={sent ? copy.sentTitle : copy.wayIn} onClose={close}>
      {sent ? (
        <>
          <SentLines draft={draft} />
          <DialogActions>
            <DialogButton variant="primary" onClick={close}>
              {copy.close}
            </DialogButton>
          </DialogActions>
        </>
      ) : (
        <div className="flex flex-col gap-md">
          <fieldset>
            <legend className="mb-xs text-sm font-semibold text-textSecondary">
              {copy.kindLabel}
            </legend>
            <div className="flex gap-lg">
              {KINDS.map((kind) => (
                <label key={kind} className="flex items-center gap-sm">
                  <input
                    type="radio"
                    name="kind"
                    checked={draft.kind === kind}
                    onChange={() => draft.setKind(kind)}
                  />
                  {copy[kind]}
                </label>
              ))}
            </div>
          </fieldset>
          <Message draft={draft} rows={5} />
          <Reply draft={draft} />
          <Context />
          <Problem draft={draft} />
          <DialogActions>
            <DialogButton onClick={close}>{copy.cancel}</DialogButton>
            <DialogButton
              variant="primary"
              disabled={draft.status === 'sending'}
              onClick={() => void draft.send()}
            >
              {draft.status === 'sending' ? copy.sending : copy.send}
            </DialogButton>
          </DialogActions>
        </div>
      )}
    </Dialog>
  );
}

function VariantB() {
  const copy = useCopy();
  const draft = useDraft(useAccountEmail());
  return (
    <main className="mx-auto flex max-w-[40rem] flex-col gap-lg px-screenPadding pt-xl pb-28">
      <button
        type="button"
        onClick={closeFeedback}
        className="self-start font-semibold text-accentInk"
      >
        ← {copy.back}
      </button>
      {draft.status === 'sent' ? (
        <div role="status" className="flex flex-col items-start gap-md">
          <h1 className="text-2xl font-bold">{copy.sentTitle}</h1>
          <SentLines draft={draft} />
          <button type="button" onClick={draft.reset} className={secondary}>
            {copy.another}
          </button>
        </div>
      ) : (
        <>
          <h1 className="text-2xl font-bold">{copy.wayIn}</h1>
          <div className="grid gap-md sm:grid-cols-2">
            {KINDS.map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={draft.kind === kind}
                onClick={() => draft.setKind(kind)}
                className={`rounded border p-lg text-left ${
                  draft.kind === kind
                    ? 'border-accentInk bg-surfaceAlt'
                    : 'border-controlBorder bg-surface'
                }`}
              >
                <span className="block text-lg font-bold">{copy[kind]}</span>
                <span className="text-sm text-textSecondary">{copy[`${kind}Hint`]}</span>
              </button>
            ))}
          </div>
          {draft.kind ? (
            <>
              <Message draft={draft} rows={9} />
              <Reply draft={draft} />
              <Context />
              <Problem draft={draft} />
              <button
                type="button"
                disabled={draft.status === 'sending'}
                onClick={() => void draft.send()}
                className={`${primary} self-start`}
              >
                {draft.status === 'sending' ? copy.sending : copy.send}
              </button>
            </>
          ) : null}
        </>
      )}
    </main>
  );
}

function VariantC() {
  const copy = useCopy();
  const { open, thanksToast } = useProto();
  const draft = useDraft(useAccountEmail());
  const send = async () => {
    if (!(await draft.send())) return;
    draft.reset();
    setProto({ open: false, thanksToast: true });
    setTimeout(() => setProto({ thanksToast: false }), 5000);
  };
  if (!open) {
    return (
      <>
        {thanksToast ? (
          <p
            role="status"
            className="fixed bottom-20 right-4 z-40 rounded border border-border bg-surface p-md shadow-lg"
          >
            {copy.sentTitle}. {copy.sentBody}
          </p>
        ) : null}
        <button
          type="button"
          onClick={openFeedback}
          className="fixed bottom-4 right-4 z-40 rounded-full border border-controlBorder bg-surface px-md py-sm font-semibold shadow-lg"
        >
          {copy.wayIn}
        </button>
      </>
    );
  }
  return (
    <aside
      aria-label={copy.wayIn}
      className="fixed bottom-4 right-4 z-40 flex max-h-[calc(100dvh-6rem)] w-[22rem] max-w-[calc(100vw-2rem)] flex-col gap-md overflow-y-auto rounded border border-border bg-surface p-md shadow-lg"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{copy.wayIn}</h2>
        <button type="button" onClick={closeFeedback} className="font-semibold text-accentInk">
          {copy.close}
        </button>
      </div>
      <Message draft={draft} rows={4} />
      <div className="flex gap-sm">
        {KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            aria-pressed={draft.kind === kind}
            onClick={() => draft.setKind(kind)}
            className={`flex-1 rounded-full border px-md py-xs font-semibold ${
              draft.kind === kind
                ? 'border-accent bg-accent text-accentText'
                : 'border-controlBorder'
            }`}
          >
            {copy[kind]}
          </button>
        ))}
      </div>
      <Reply draft={draft} />
      <Context />
      <Problem draft={draft} />
      <button
        type="button"
        disabled={draft.status === 'sending'}
        onClick={() => void send()}
        className={primary}
      >
        {draft.status === 'sending' ? copy.sending : copy.send}
      </button>
    </aside>
  );
}

function ErrorScreen() {
  const copy = useCopy();
  return (
    <main role="alert" className="mx-auto flex max-w-[28rem] flex-col items-start gap-sm py-xl">
      <h1 className="text-2xl font-bold">{copy.errorTitle}</h1>
      <p className="text-textSecondary">{copy.errorBody}</p>
      <div className="flex flex-wrap gap-sm">
        <button type="button" onClick={() => setProto({ errorScreen: false })} className={primary}>
          {copy.retry}
        </button>
        <button type="button" onClick={openFeedback} className={secondary}>
          {copy.errorWayIn}
        </button>
      </div>
    </main>
  );
}

const NAMES: Record<Variant, string> = { A: 'Dialog', B: 'Page', C: 'Corner panel' };

function Switcher() {
  const { variant, fails, guest, errorScreen } = useProto();
  const { language, chooseLanguage } = usePreferences();
  const step = (by: number) => {
    const next = VARIANTS[(VARIANTS.indexOf(variant) + by + VARIANTS.length) % VARIANTS.length];
    const url = new URL(window.location.href);
    url.searchParams.set('variant', next);
    window.history.replaceState(window.history.state, '', url);
    setProto({ variant: next, open: false });
  };
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get('variant');
    const found = VARIANTS.find((option) => option === wanted?.replaceAll('"', ''));
    if (found) setProto({ variant: found });
  }, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.target as HTMLElement).closest('input, textarea, dialog')) return;
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const chip = 'rounded-full bg-white/15 px-2 py-1';
  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-wrap items-center gap-2 rounded-2xl bg-fuchsia-900 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <button type="button" aria-label="Previous variant" onClick={() => step(-1)} className={chip}>
        ←
      </button>
      <span>
        {variant} ({NAMES[variant]})
      </span>
      <button type="button" aria-label="Next variant" onClick={() => step(1)} className={chip}>
        →
      </button>
      <button type="button" onClick={() => setProto({ guest: !guest })} className={chip}>
        {guest ? 'Guest' : 'User'}
      </button>
      <button type="button" onClick={() => setProto({ fails: !fails })} className={chip}>
        Send: {fails ? 'fails' : 'works'}
      </button>
      <button
        type="button"
        onClick={() => chooseLanguage(language === 'fr' ? 'en' : 'fr')}
        className={chip}
      >
        {language.toUpperCase()}
      </button>
      <button
        type="button"
        onClick={() => setProto({ errorScreen: !errorScreen, open: false })}
        className={chip}
      >
        Error screen: {errorScreen ? 'on' : 'off'}
      </button>
    </div>
  );
}

export function FeedbackPrototype({ children }: { children: React.ReactNode }) {
  const { variant, open, errorScreen } = useProto();
  if (!import.meta.env.DEV) return children;
  return (
    <>
      {errorScreen ? <ErrorScreen /> : variant === 'B' && open ? <VariantB /> : children}
      {variant === 'A' ? <VariantA /> : null}
      {variant === 'C' ? <VariantC /> : null}
      <Switcher />
    </>
  );
}
