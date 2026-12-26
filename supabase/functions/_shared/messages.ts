import type { Language, Localised, PushText } from './notify.ts';

export interface Copy {
  someone: string;
  digest: { title(count: number): string; newEpisode(title: string): string };
  friendRequest: { title: string; body(who: string): string };
  friendAccepted: { title: string; body(who: string): string };
  recommendation: { title(who: string, media: string): string; body: string };
  nudge: { title(who: string, media: string): string; body: string };
  download: {
    title: string;
    onNas(what: string): string;
    episodesOnNas(series: string, count: number): string;
  };
  nasConnected: PushText;
}

const COPY: Record<Language, Copy> = {
  fr: {
    someone: 'Quelqu’un',
    digest: {
      title: (count) => (count > 1 ? `${count} sorties aujourd'hui` : 'Une sortie aujourd’hui'),
      newEpisode: (title) => `${title} (nouvel épisode)`,
    },
    friendRequest: {
      title: 'Nouvelle demande d’ami',
      body: (who) => `${who} veut t’ajouter sur Ostensibly.`,
    },
    friendAccepted: {
      title: 'Demande d’ami acceptée',
      body: (who) => `${who} fait maintenant partie de tes amis sur Ostensibly.`,
    },
    recommendation: {
      title: (who, media) => `${who} te recommande ${media}`,
      body: 'Un titre à ajouter à ta liste ?',
    },
    nudge: {
      title: (who, media) => `${who} te relance pour ${media}`,
      body: 'Tu y as jeté un œil ?',
    },
    download: {
      title: 'Téléchargement terminé',
      onNas: (what) => `${what} est sur le NAS.`,
      episodesOnNas: (series, count) => `${series} : ${count} épisodes sont sur le NAS.`,
    },
    nasConnected: {
      title: 'NAS connecté',
      body: 'Tu seras prévenu ici quand un téléchargement est terminé.',
    },
  },
  en: {
    someone: 'Someone',
    digest: {
      title: (count) => (count > 1 ? `${count} releases today` : 'One release today'),
      newEpisode: (title) => `${title} (new episode)`,
    },
    friendRequest: {
      title: 'New friend request',
      body: (who) => `${who} wants to add you on Ostensibly.`,
    },
    friendAccepted: {
      title: 'Friend request accepted',
      body: (who) => `${who} is now your friend on Ostensibly.`,
    },
    recommendation: {
      title: (who, media) => `${who} recommends ${media}`,
      body: 'Something to add to your list?',
    },
    nudge: {
      title: (who, media) => `${who} nudged you about ${media}`,
      body: 'Did you take a look?',
    },
    download: {
      title: 'Download complete',
      onNas: (what) => `${what} is on the NAS.`,
      episodesOnNas: (series, count) => `${series}: ${count} episodes are on the NAS.`,
    },
    nasConnected: {
      title: 'NAS connected',
      body: 'You’ll be notified here when a download is complete.',
    },
  },
};

export function inEachLanguage(write: (copy: Copy, language: Language) => PushText): Localised {
  return { fr: write(COPY.fr, 'fr'), en: write(COPY.en, 'en') };
}

export function who(copy: Copy, username: string | null | undefined): string {
  return username ? `@${username}` : copy.someone;
}

export function titleIn(
  language: Language,
  media: { title: string; title_en?: string | null },
): string {
  return language === 'en' ? (media.title_en ?? media.title) : media.title;
}
