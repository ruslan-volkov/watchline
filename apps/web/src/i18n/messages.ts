import type { Language } from '@watchline/i18n';

import { type HomeMessages, homeEn, homeFr } from './messages.home';
import { type EntryActionsMessages, entryActionsEn, entryActionsFr } from './messages.entryActions';
import { type LibraryMessages, libraryEn, libraryFr } from './messages.library';
import { type YourEntryMessages, yourEntryEn, yourEntryFr } from './messages.yourEntry';
import { type LastWatchedMessages, lastWatchedEn, lastWatchedFr } from './messages.lastWatched';
import { type SearchMessages, searchEn, searchFr } from './messages.search';
import {
  type MarkMessages,
  markEn,
  markFr,
  type ToastMessages,
  toastEn,
  toastFr,
} from './messages.toast';

export const WEB_NAMESPACE = 'web' as const;

export type WebMessages = {
  common: {
    brand: string;
    loading: string;
  };
  signIn: {
    tagline: string;
    email: string;
    emailPlaceholder: string;
    password: string;
    submit: string;
    submitting: string;
    noAccount: string;
    signUp: string;
    guestDropsTrial: string;
    error: {
      wrongCredentials: string;
      emailNotConfirmed: string;
      tooManyAttempts: string;
      unreachable: string;
      unknown: string;
    };
  };
  signUp: {
    title: string;
    guestHint: string;
    email: string;
    password: string;
    passwordHint: string;
    submit: string;
    submitting: string;
    checkEmail: string;
    haveAccount: string;
    signIn: string;
    error: {
      accountExists: string;
      weakPassword: string;
      invalidEmail: string;
      tooManyAttempts: string;
      unreachable: string;
      unknown: string;
    };
    guestDropsTrial: string;
  };
  confirm: {
    signingIn: string;
    failedTitle: string;
    failedBody: string;
    signIn: string;
  };
  accountSetup: {
    title: string;
    body: string;
    username: string;
    usernamePlaceholder: string;
    submit: string;
    submitting: string;
    error: {
      unknown: string;
    };
  };
  profileUnavailable: {
    title: string;
    body: string;
    retry: string;
  };
  crash: {
    title: string;
    body: string;
    retry: string;
    tellUs: string;
  };
  search: SearchMessages;
  home: HomeMessages;
  media: {
    notFound: string;
    failed: string;
    back: string;
    runtime: string;
    runtimeHours: string;
    runtimeMinutes: string;
    seasons_one: string;
    seasons_other: string;
    cancel: string;
    ratingTitle: string;
    notes: string;
    save: string;
    skip: string;
    readMore: string;
    readLess: string;
    similar: string;
    similarShowMore: string;
  };
  series: {
    seasons: string;
    openAll: string;
    closeAll: string;
    allOpen: string;
    allClosed: string;
    episodesMissing: string;
    episodesLoading: string;
    episode: string;
    numbered: string;
    airs: string;
    notDated: string;
    markSeason: string;
    unmarkSeason: string;
    markSpecials: string;
    unmarkSpecials: string;
    cascadeTitle: string;
    cascadeBody_one: string;
    cascadeBody_other: string;
    onlyThis: string;
    withEarlier: string;
    cascadeSeasonBody_one: string;
    cascadeSeasonBody_other: string;
    onlyThisSeason: string;
    seasonWithEarlier: string;
  };
  accountMenu: {
    open: string;
    language: string;
    languages: Record<Language, string>;
    theme: string;
    themes: { system: string; light: string; dark: string };
    settings: string;
    signOut: string;
    shortcuts: string;
  };
  deleteAccount: {
    button: string;
    confirmTitle: string;
    confirmBody: string;
    cancel: string;
    delete: string;
    deleting: string;
    failedTitle: string;
    failedBody: string;
  };
  analytics: {
    share: string;
    hint: string;
    ask: { question: string; body: string; refuse: string; accept: string };
  };
  guest: {
    name: string;
    banner: string;
    signIn: string;
    signUp: string;
    endTrial: string;
  };
  nav: {
    label: string;
    brandHome: string;
    pages: { home: string; library: string; friends: string; recommendations: string };
  };
  coming: {
    eyebrow: string;
    friends: string;
    recommendations: string;
    line: string;
  };
  library: LibraryMessages;
  entryActions: EntryActionsMessages;
  yourEntry: YourEntryMessages;
  lastWatched: LastWatchedMessages;
  notFound: {
    title: string;
    home: string;
  };
  toast: ToastMessages;
  mark: MarkMessages;
};

const fr: WebMessages = {
  common: {
    brand: 'Ostensibly',
    loading: 'Chargement…',
  },
  signIn: {
    tagline: 'Ce que tu regardes, suivi simplement.',
    email: 'E-mail',
    emailPlaceholder: 'toi@exemple.com',
    password: 'Mot de passe',
    submit: 'Se connecter',
    submitting: 'Connexion…',
    noAccount: 'Pas encore de compte ?',
    signUp: 'Créer un compte',
    guestDropsTrial:
      'Te connecter à un compte existant abandonne ton suivi d’essai : il n’est pas fusionné. Pour le garder, crée plutôt un compte.',
    error: {
      wrongCredentials: 'E-mail ou mot de passe incorrect.',
      emailNotConfirmed: 'Confirme d’abord ton adresse e-mail avec le lien reçu.',
      tooManyAttempts: 'Trop de tentatives. Réessaie dans quelques minutes.',
      unreachable: 'Ostensibly est injoignable. Vérifie ta connexion et réessaie.',
      unknown: 'La connexion a échoué. Réessaie.',
    },
  },
  signUp: {
    title: 'Créer un compte',
    guestHint: 'Ton suivi d’essai est gardé : il devient celui de ton compte.',
    email: 'E-mail',
    password: 'Mot de passe',
    passwordHint: '6 caractères minimum',
    submit: 'Continuer',
    submitting: 'Création…',
    checkEmail:
      'On t’a envoyé un e-mail de confirmation. Ouvre son lien dans ce navigateur : il te connecte directement.',
    haveAccount: 'Déjà un compte ?',
    signIn: 'Se connecter',
    error: {
      accountExists: 'Compte existant : cet e-mail a déjà un compte Ostensibly.',
      weakPassword: 'Choisis un mot de passe plus solide, de 6 caractères au moins.',
      invalidEmail: 'Cette adresse e-mail n’est pas valide.',
      tooManyAttempts: 'Trop de tentatives. Réessaie dans quelques minutes.',
      unreachable: 'Ostensibly est injoignable. Vérifie ta connexion et réessaie.',
      unknown: 'La création du compte a échoué. Réessaie.',
    },
    guestDropsTrial:
      'Te connecter à ce compte abandonne ton suivi d’essai : il n’est pas fusionné.',
  },
  confirm: {
    signingIn: 'Connexion…',
    failedTitle: 'Ce lien ne peut plus te connecter',
    failedBody:
      'Ton adresse est peut-être déjà confirmée : le lien a peut-être expiré ou déjà servi. Connecte-toi avec ton e-mail et ton mot de passe.',
    signIn: 'Se connecter',
  },
  accountSetup: {
    title: 'Comment veux-tu qu’on t’appelle ?',
    body: 'Un pseudo, c’est tout ce qu’il faut pour commencer.',
    username: 'Pseudo',
    usernamePlaceholder: 'ex. marin',
    submit: 'Continuer',
    submitting: 'Enregistrement…',
    error: {
      unknown: 'Ton pseudo n’a pas pu être enregistré. Réessaie.',
    },
  },
  profileUnavailable: {
    title: 'Profil indisponible',
    body: 'Vérifie ta connexion.',
    retry: 'Réessayer',
  },
  crash: {
    title: 'Une erreur est survenue',
    body: 'Cette page n’a pas pu s’afficher.',
    retry: 'Réessayer',
    tellUs: 'Raconter ce qui s’est passé',
  },
  search: searchFr,
  home: homeFr,
  media: {
    notFound: 'Titre introuvable',
    failed: 'La fiche de ce titre n’a pas pu être chargée.',
    back: 'Retour à la recherche',
    runtime: '{{hours}} h {{minutes}}',
    runtimeHours: '{{hours}} h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} saison',
    seasons_other: '{{count}} saisons',
    cancel: 'Annuler',
    ratingTitle: 'Noter {{title}}',
    notes: 'Commentaire',
    save: 'Enregistrer',
    skip: 'Passer',
    readMore: 'Lire la suite',
    readLess: 'Réduire',
    similar: 'Dans le même genre',
    similarShowMore: 'Voir plus',
  },
  series: {
    seasons: 'Saisons',
    openAll: 'Tout ouvrir',
    closeAll: 'Tout replier',
    allOpen: 'Toutes les saisons sont ouvertes',
    allClosed: 'Toutes les saisons sont repliées',
    episodesMissing: 'Épisodes indisponibles pour le moment.',
    episodesLoading: 'Chargement des épisodes…',
    episode: '{{number}}. {{title}}',
    numbered: 'Épisode {{number}}',
    airs: '{{date, longDate}}',
    notDated: 'Pas encore daté',
    markSeason: 'Marquer {{season}} vue',
    unmarkSeason: 'Décocher {{season}}',
    markSpecials: 'Marquer les épisodes spéciaux vus',
    unmarkSpecials: 'Décocher les épisodes spéciaux',
    cascadeTitle: 'Épisodes précédents non vus',
    cascadeBody_one:
      '{{count}} épisode avant S{{season}}E{{episode}} n’est pas vu. Que veux-tu marquer ?',
    cascadeBody_other:
      '{{count}} épisodes avant S{{season}}E{{episode}} ne sont pas vus. Que veux-tu marquer ?',
    onlyThis: 'Seulement celui-ci',
    withEarlier: 'Celui-ci + les précédents',
    cascadeSeasonBody_one:
      '{{count}} épisode avant la saison {{season}} n’est pas vu. Que veux-tu marquer ?',
    cascadeSeasonBody_other:
      '{{count}} épisodes avant la saison {{season}} ne sont pas vus. Que veux-tu marquer ?',
    onlyThisSeason: 'Seulement cette saison',
    seasonWithEarlier: 'Cette saison + les précédents',
  },
  accountMenu: {
    open: 'Compte',
    language: 'Langue',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Thème',
    themes: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    settings: 'Réglages',
    signOut: 'Se déconnecter',
    shortcuts: 'Raccourcis clavier',
  },
  deleteAccount: {
    button: 'Supprimer mon compte',
    confirmTitle: 'Supprimer ton compte ?',
    confirmBody:
      'Ton profil, ton suivi, tes notes, tes amis et tes recommandations seront effacés pour de bon. Rien ne pourra être récupéré.',
    cancel: 'Annuler',
    delete: 'Supprimer',
    deleting: 'Suppression…',
    failedTitle: 'Compte non supprimé',
    failedBody: 'Réessaie.',
  },
  analytics: {
    share: 'Partager les statistiques d’usage',
    hint: 'Des événements d’usage pour améliorer l’app. Jamais ton e-mail, tes recherches ni tes notes. Désactivé, les rapports d’erreur sont encore envoyés, mais sans ton nom.',
    ask: {
      question: 'Partager les statistiques d’usage ?',
      body: 'Elles aident à améliorer Ostensibly. Jamais ton e-mail, tes recherches ni tes notes. Tu peux changer d’avis à tout moment.',
      refuse: 'Refuser',
      accept: 'Accepter',
    },
  },
  guest: {
    name: 'Invité',
    banner: 'Tu essaies Ostensibly en invité. Crée un compte pour garder ton suivi.',
    signIn: 'Se connecter',
    signUp: 'Créer un compte',
    endTrial: 'Quitter l’essai',
  },
  nav: {
    label: 'Pages',
    brandHome: 'Ostensibly, accueil',
    pages: {
      home: 'Accueil',
      library: 'Bibliothèque',
      friends: 'Amis',
      recommendations: 'Recommandations',
    },
  },
  coming: {
    eyebrow: 'Bientôt sur le web',
    friends: 'Vois ce que regardent tes amis et suis leur activité.',
    recommendations: 'Les titres que tes amis te recommandent, et ceux que tu leur envoies.',
    line: 'Déjà sur l’app mobile.',
  },
  library: libraryFr,
  entryActions: entryActionsFr,
  yourEntry: yourEntryFr,
  lastWatched: lastWatchedFr,
  notFound: {
    title: 'Page introuvable',
    home: 'Revenir à l’accueil',
  },
  toast: toastFr,
  mark: markFr,
};

const en: WebMessages = {
  common: {
    brand: 'Ostensibly',
    loading: 'Loading…',
  },
  signIn: {
    tagline: 'What you watch, simply tracked.',
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    noAccount: 'No account yet?',
    signUp: 'Create an account',
    guestDropsTrial:
      'Signing in to an existing account leaves your trial list behind: it isn’t merged. To keep it, create an account instead.',
    error: {
      wrongCredentials: 'Wrong email or password.',
      emailNotConfirmed: 'Confirm your email address first, with the link we sent you.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      unreachable: 'Ostensibly can’t be reached. Check your connection and try again.',
      unknown: 'Signing in failed. Try again.',
    },
  },
  signUp: {
    title: 'Create an account',
    guestHint: 'Your trial list is kept: it becomes your account’s.',
    email: 'Email',
    password: 'Password',
    passwordHint: 'At least 6 characters',
    submit: 'Continue',
    submitting: 'Creating…',
    checkEmail:
      'We sent you a confirmation email. Open its link in this browser: it signs you in directly.',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
    error: {
      accountExists: 'Existing account: this email already has an Ostensibly account.',
      weakPassword: 'Choose a stronger password, at least 6 characters long.',
      invalidEmail: 'This email address isn’t valid.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      unreachable: 'Ostensibly can’t be reached. Check your connection and try again.',
      unknown: 'Creating the account failed. Try again.',
    },
    guestDropsTrial: 'Signing in to that account leaves your trial list behind: it isn’t merged.',
  },
  confirm: {
    signingIn: 'Signing in…',
    failedTitle: 'This link can’t sign you in any more',
    failedBody:
      'Your address may already be confirmed: the link may have expired or been used. Sign in with your email and password.',
    signIn: 'Sign in',
  },
  accountSetup: {
    title: 'What should we call you?',
    body: 'A username is all it takes to get started.',
    username: 'Username',
    usernamePlaceholder: 'e.g. marin',
    submit: 'Continue',
    submitting: 'Saving…',
    error: {
      unknown: 'Your username couldn’t be saved. Try again.',
    },
  },
  profileUnavailable: {
    title: 'Profile unavailable',
    body: 'Check your connection.',
    retry: 'Try again',
  },
  crash: {
    title: 'Something went wrong',
    body: 'This page couldn’t be shown.',
    retry: 'Try again',
    tellUs: 'Tell us what happened',
  },
  search: searchEn,
  home: homeEn,
  media: {
    notFound: 'Title not found',
    failed: 'This title’s page couldn’t be loaded.',
    back: 'Back to search',
    runtime: '{{hours}}h {{minutes}}m',
    runtimeHours: '{{hours}}h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} season',
    seasons_other: '{{count}} seasons',
    cancel: 'Cancel',
    ratingTitle: 'Rate {{title}}',
    notes: 'Notes',
    save: 'Save',
    skip: 'Skip',
    readMore: 'Read more',
    readLess: 'Show less',
    similar: 'More like this',
    similarShowMore: 'Show more',
  },
  series: {
    seasons: 'Seasons',
    openAll: 'Open all',
    closeAll: 'Close all',
    allOpen: 'All seasons open',
    allClosed: 'All seasons closed',
    episodesMissing: 'Episodes aren’t available right now.',
    episodesLoading: 'Loading the episodes…',
    episode: '{{number}}. {{title}}',
    numbered: 'Episode {{number}}',
    airs: '{{date, longDate}}',
    notDated: 'Not dated yet',
    markSeason: 'Mark {{season}} watched',
    unmarkSeason: 'Unmark {{season}}',
    markSpecials: 'Mark the specials watched',
    unmarkSpecials: 'Unmark the specials',
    cascadeTitle: 'Earlier episodes not watched',
    cascadeBody_one:
      '{{count}} episode before S{{season}}E{{episode}} isn’t watched. What do you want to mark?',
    cascadeBody_other:
      '{{count}} episodes before S{{season}}E{{episode}} aren’t watched. What do you want to mark?',
    onlyThis: 'Only this one',
    withEarlier: 'This one + the earlier ones',
    cascadeSeasonBody_one:
      '{{count}} episode before Season {{season}} isn’t watched. What do you want to mark?',
    cascadeSeasonBody_other:
      '{{count}} episodes before Season {{season}} aren’t watched. What do you want to mark?',
    onlyThisSeason: 'Only this season',
    seasonWithEarlier: 'This season + the earlier ones',
  },
  accountMenu: {
    open: 'Account',
    language: 'Language',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Theme',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    settings: 'Settings',
    signOut: 'Sign out',
    shortcuts: 'Keyboard shortcuts',
  },
  deleteAccount: {
    button: 'Delete my account',
    confirmTitle: 'Delete your account?',
    confirmBody:
      'Your profile, list, notes, friends and recommendations will be erased for good. Nothing can be recovered.',
    cancel: 'Cancel',
    delete: 'Delete',
    deleting: 'Deleting…',
    failedTitle: 'Account not deleted',
    failedBody: 'Try again.',
  },
  analytics: {
    share: 'Share usage statistics',
    hint: 'Usage events to improve the app. Never your email, your searches or your notes. When it’s off, error reports are still sent, but without your name.',
    ask: {
      question: 'Share usage statistics?',
      body: 'They help improve Ostensibly. Never your email, your searches or your notes. You can change your mind at any time.',
      refuse: 'Refuse',
      accept: 'Accept',
    },
  },
  guest: {
    name: 'Guest',
    banner: 'You’re trying Ostensibly as a guest. Create an account to keep your list.',
    signIn: 'Sign in',
    signUp: 'Create an account',
    endTrial: 'End the trial',
  },
  nav: {
    label: 'Pages',
    brandHome: 'Ostensibly, Home',
    pages: {
      home: 'Home',
      library: 'Library',
      friends: 'Friends',
      recommendations: 'Recommendations',
    },
  },
  coming: {
    eyebrow: 'Coming to the web',
    friends: 'See what your Friends watch, and follow their activity.',
    recommendations: 'The titles your Friends recommend to you, and the ones you send them.',
    line: 'Already on the phone app.',
  },
  library: libraryEn,
  entryActions: entryActionsEn,
  yourEntry: yourEntryEn,
  lastWatched: lastWatchedEn,
  notFound: {
    title: 'Page not found',
    home: 'Back to Home',
  },
  toast: toastEn,
  mark: markEn,
};

export const webResources = {
  fr: { [WEB_NAMESPACE]: fr },
  en: { [WEB_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof WEB_NAMESPACE, WebMessages>>;
