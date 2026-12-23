// PROTOTYPE for issue #407, throwaway. Three variants of the Feedback form. Nothing is really sent.
import { useState, useSyncExternalStore } from 'react';

export const VARIANTS = ['A', 'B', 'C'] as const;
export type Variant = (typeof VARIANTS)[number];
export type Kind = 'problem' | 'idea';
export const MAX = 2000;

interface Proto {
  variant: Variant;
  open: boolean;
  fails: boolean;
  guest: boolean;
  errorScreen: boolean;
  thanksToast: boolean;
}
let state: Proto = {
  variant: 'A',
  open: false,
  fails: false,
  guest: false,
  errorScreen: false,
  thanksToast: false,
};
const listeners = new Set<() => void>();
export const setProto = (patch: Partial<Proto>) => {
  state = { ...state, ...patch };
  for (const listener of listeners) listener();
};
export const useProto = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );

export const openFeedback = () => setProto({ open: true, errorScreen: false });
export const closeFeedback = () => setProto({ open: false });

const fr = {
  wayIn: 'Donner mon avis',
  wayInHint: 'Signaler un problème ou proposer une idée',
  kindLabel: 'De quoi s’agit-il ?',
  problem: 'Un problème',
  idea: 'Une idée',
  problemHint: 'Quelque chose ne marche pas ou prête à confusion',
  ideaHint: 'Quelque chose manque ou pourrait être mieux',
  message: 'Ton message',
  problemPlaceholder: 'Que s’est-il passé ? À quoi t’attendais-tu ?',
  ideaPlaceholder: 'Qu’aimerais-tu pouvoir faire ?',
  placeholder: 'Dis-nous tout',
  replyUser: 'J’accepte qu’on me réponde par e-mail',
  replyGuest: 'E-mail (facultatif)',
  replyGuestHint: 'Seulement pour répondre à ce message.',
  context:
    'Envoyé avec ton compte, la version de l’app, ton appareil, ta langue et la page d’où tu viens. Ce n’est pas anonyme.',
  send: 'Envoyer',
  sending: 'Envoi…',
  cancel: 'Annuler',
  back: 'Retour',
  close: 'Fermer',
  sentTitle: 'Merci, c’est envoyé',
  sentBody: 'Chaque message est lu.',
  sentReply: 'Si une réponse est utile, elle arrivera à {{email}}.',
  another: 'Envoyer un autre message',
  failed: 'L’envoi a échoué. Ton message est toujours là : réessaie.',
  needKind: 'Choisis un problème ou une idée.',
  needMessage: 'Écris un message.',
  badEmail: 'Cette adresse n’a pas l’air valide.',
  errorTitle: 'Une erreur est survenue',
  errorBody: 'Cette page n’a pas pu s’afficher.',
  retry: 'Réessayer',
  errorWayIn: 'Raconter ce qui s’est passé',
};
const en: typeof fr = {
  wayIn: 'Send feedback',
  wayInHint: 'Report a problem or suggest an idea',
  kindLabel: 'What is it?',
  problem: 'A problem',
  idea: 'An idea',
  problemHint: 'Something is broken or confusing',
  ideaHint: 'Something is missing or could be better',
  message: 'Your message',
  problemPlaceholder: 'What happened? What did you expect?',
  ideaPlaceholder: 'What would you like to be able to do?',
  placeholder: 'Tell us everything',
  replyUser: 'You can reply to me by email',
  replyGuest: 'Email (optional)',
  replyGuestHint: 'Only used to reply to this message.',
  context:
    'Sent with your account, the app version, your device, your language and the page you came from. It is not anonymous.',
  send: 'Send',
  sending: 'Sending…',
  cancel: 'Cancel',
  back: 'Back',
  close: 'Close',
  sentTitle: 'Thanks, it’s sent',
  sentBody: 'Every message gets read.',
  sentReply: 'If a reply is useful, it will go to {{email}}.',
  another: 'Send another message',
  failed: 'It couldn’t be sent. Your message is still here: try again.',
  needKind: 'Choose a problem or an idea.',
  needMessage: 'Write a message.',
  badEmail: 'This address doesn’t look valid.',
  errorTitle: 'Something went wrong',
  errorBody: 'This page couldn’t be shown.',
  retry: 'Try again',
  errorWayIn: 'Tell us what happened',
};
export const copyIn = (language: string) => (language.startsWith('fr') ? fr : en);

export type Problem = 'needKind' | 'needMessage' | 'badEmail' | 'failed';

export function useDraft(accountEmail: string) {
  const { fails, guest } = useProto();
  const [kind, setKind] = useState<Kind | null>(null);
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'editing' | 'sending' | 'sent'>('editing');
  const [problem, setProblem] = useState<Problem | null>(null);
  const typedEmail = email.trim();

  const send = async () => {
    if (status === 'sending') return false;
    const found: Problem | null = !kind
      ? 'needKind'
      : !message.trim()
        ? 'needMessage'
        : guest && typedEmail && !/^\S+@\S+\.\S+$/.test(typedEmail)
          ? 'badEmail'
          : null;
    setProblem(found);
    if (found) return false;
    setStatus('sending');
    await new Promise((done) => setTimeout(done, 900));
    if (fails) {
      setStatus('editing');
      setProblem('failed');
      return false;
    }
    setStatus('sent');
    return true;
  };
  const reset = () => {
    setKind(null);
    setMessage('');
    setReply(false);
    setEmail('');
    setProblem(null);
    setStatus('editing');
  };
  return {
    kind,
    setKind,
    message,
    setMessage,
    reply,
    setReply,
    email,
    setEmail,
    status,
    problem,
    send,
    reset,
    guest,
    accountEmail,
    replyTo: guest ? typedEmail || null : reply ? accountEmail : null,
  };
}
export type Draft = ReturnType<typeof useDraft>;
