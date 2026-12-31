import type { ReportReason } from '@watchline/domain';

export type ReportMessages = {
  report: {
    action: string;
    title: string;
    reasonLabel: string;
    reasons: Record<ReportReason, string>;
    explanationLabel: string;
    explanationPlaceholder: string;
    explanationCount: string;
    reasonMissing: string;
    explanationTooLong: string;
    whoReads: string;
    send: string;
    sendingFailed: string;
    limitReached: string;
    thanksTitle: string;
    thanksBody: string;
    alsoBlock: string;
    done: string;
  };
};

export const reportFr: ReportMessages = {
  report: {
    action: 'Signaler',
    title: 'Signaler {{name}}',
    reasonLabel: 'Pourquoi ?',
    reasons: {
      harassment: 'Harcèlement ou menaces',
      hateful_or_sexual: 'Contenu haineux ou sexuel',
      offensive_profile: 'Pseudo ou photo choquants',
      impersonation: 'Se fait passer pour quelqu’un d’autre',
      spam: 'Spam',
      other: 'Autre chose',
    },
    explanationLabel: 'Explication (facultative)',
    explanationPlaceholder: 'Raconte ce qui s’est passé',
    explanationCount: '{{count}} / {{limit}}',
    reasonMissing: 'Choisis un motif.',
    explanationTooLong: 'Pas plus de {{limit}} caractères.',
    whoReads:
      'Seul le responsable d’Ostensibly lit les signalements. {{name}} n’en saura rien. Sont envoyés : qui tu es, le motif, ton explication, le pseudo de {{name}} et les messages des recommandations que tu as reçues de {{name}}.',
    send: 'Envoyer le signalement',
    sendingFailed: 'L’envoi a échoué. Ton texte est gardé : réessaie.',
    limitReached: 'Tu as envoyé 5 signalements en 24 heures. Réessaie demain.',
    thanksTitle: 'Merci',
    thanksBody: 'Ton signalement est envoyé. Il sera lu au plus vite.',
    alsoBlock: 'Bloquer {{name}} aussi',
    done: 'Fermer',
  },
};

export const reportEn: ReportMessages = {
  report: {
    action: 'Report',
    title: 'Report {{name}}',
    reasonLabel: 'Why?',
    reasons: {
      harassment: 'Harassment or threats',
      hateful_or_sexual: 'Hateful or sexual content',
      offensive_profile: 'Offensive username or photo',
      impersonation: 'Pretending to be someone else',
      spam: 'Spam',
      other: 'Something else',
    },
    explanationLabel: 'Explanation (optional)',
    explanationPlaceholder: 'Say what happened',
    explanationCount: '{{count}} / {{limit}}',
    reasonMissing: 'Pick a reason.',
    explanationTooLong: 'No more than {{limit}} characters.',
    whoReads:
      'Only the person who runs Ostensibly reads reports. {{name}} won’t be told. What is sent: who you are, the reason, your explanation, {{name}}’s username and the messages of the recommendations {{name}} sent you.',
    send: 'Send report',
    sendingFailed: 'Sending failed. What you typed is kept: try again.',
    limitReached: 'You’ve sent 5 reports in 24 hours. Try again tomorrow.',
    thanksTitle: 'Thank you',
    thanksBody: 'Your report is sent. It will be read as soon as possible.',
    alsoBlock: 'Block {{name}} too',
    done: 'Close',
  },
};
