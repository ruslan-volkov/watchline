import type { Language } from '@watchline/i18n';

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
  search: {
    label: string;
    placeholder: string;
    trending: string;
    results: string;
    loading: string;
    failed: string;
    retry: string;
    noResults: string;
    noResultsHint: string;
    movie: string;
    series: string;
    track: string;
    trackAs: string;
    remove: string;
  };
  media: {
    notFound: string;
    notFoundHint: string;
    failed: string;
    back: string;
    runtime: string;
    runtimeHours: string;
    runtimeMinutes: string;
    seasons_one: string;
    seasons_other: string;
    status: string;
    trackHint: string;
    paused: string;
    pause: string;
    unpause: string;
    remove: string;
    removeTitle: string;
    removeBody: string;
    removeConfirm: string;
    cancel: string;
    yourRating: string;
    notRated: string;
    rate: string;
    editRating: string;
    ratingOutOf: string;
    ratingTitle: string;
    ratingLabel: string;
    noRating: string;
    notes: string;
    save: string;
    skip: string;
  };
  series: {
    seasons: string;
    episodesMissing: string;
    episodesLoading: string;
    episode: string;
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
  };
  accountMenu: {
    open: string;
    language: string;
    languages: Record<Language, string>;
    theme: string;
    themes: { system: string; light: string; dark: string };
    settings: string;
    signOut: string;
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
  library: {
    title: string;
  };
  notFound: {
    title: string;
    body: string;
    home: string;
  };
  toast: {
    changeFailed: string;
    removed: string;
    undo: string;
    undoFailed: string;
    cascaded_one: string;
    cascaded_other: string;
    dismiss: string;
    region: string;
  };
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
      'Te connecter à un compte existant abandonne ta liste d’essai : elle n’est pas fusionnée. Pour la garder, crée plutôt un compte.',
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
    guestHint: 'Ta liste d’essai est gardée : elle devient celle de ton compte.',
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
      'Te connecter à ce compte abandonne ta liste d’essai : elle n’est pas fusionnée.',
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
    body: 'Ton profil n’a pas pu être chargé. Vérifie ta connexion.',
    retry: 'Réessayer',
  },
  search: {
    label: 'Rechercher',
    placeholder: 'Rechercher un film ou une série',
    trending: 'Tendances cette semaine',
    results: 'Résultats pour « {{query}} »',
    loading: 'Recherche…',
    failed: 'La recherche n’a pas abouti.',
    retry: 'Réessayer',
    noResults: 'Aucun résultat',
    noResultsHint: 'Essaie un autre nom : orthographe ou titre original.',
    movie: 'Film',
    series: 'Série',
    track: 'Ajouter',
    trackAs: 'Ajouter {{title}} comme…',
    remove: 'Retirer {{title}} de ton suivi',
  },
  media: {
    notFound: 'Titre introuvable',
    notFoundHint: 'Ce titre n’est pas au catalogue.',
    failed: 'La fiche de ce titre n’a pas pu être chargée.',
    back: 'Retour à la recherche',
    runtime: '{{hours}} h {{minutes}}',
    runtimeHours: '{{hours}} h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} saison',
    seasons_other: '{{count}} saisons',
    status: 'Statut',
    trackHint: 'Choisis un statut pour ajouter ce titre à ton suivi.',
    paused: 'En pause',
    pause: 'Mettre en pause',
    unpause: 'Reprendre',
    remove: 'Retirer de mon suivi',
    removeTitle: 'Retirer ce titre ?',
    removeBody: 'Il sera retiré de ton suivi et de ta watchlist.',
    removeConfirm: 'Retirer',
    cancel: 'Annuler',
    yourRating: 'Ta note',
    notRated: 'Pas encore notée',
    rate: 'Noter',
    editRating: 'Modifier',
    ratingOutOf: '{{rating}} / 5',
    ratingTitle: 'Noter {{title}}',
    ratingLabel: 'Note',
    noRating: 'Sans note',
    notes: 'Commentaire',
    save: 'Enregistrer',
    skip: 'Passer',
  },
  series: {
    seasons: 'Saisons',
    episodesMissing: 'Épisodes indisponibles pour le moment.',
    episodesLoading: 'Chargement des épisodes…',
    episode: '{{number}}. {{title}}',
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
  },
  accountMenu: {
    open: 'Compte',
    language: 'Langue',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Thème',
    themes: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    settings: 'Réglages',
    signOut: 'Se déconnecter',
  },
  deleteAccount: {
    button: 'Supprimer mon compte',
    confirmTitle: 'Supprimer ton compte ?',
    confirmBody:
      'Ton profil, ta liste, tes notes, tes amis et tes recommandations seront effacés pour de bon. Rien ne pourra être récupéré.',
    cancel: 'Annuler',
    delete: 'Supprimer',
    deleting: 'Suppression…',
    failedTitle: 'Compte non supprimé',
    failedBody: 'La suppression a échoué. Réessaie.',
  },
  analytics: {
    share: 'Partager les statistiques d’usage',
    hint: 'Des événements d’usage pour améliorer l’app. Jamais ton e-mail, tes recherches ni tes notes. Décoché, les rapports d’erreur sont encore envoyés, mais sans ton nom.',
    ask: {
      question: 'Partager les statistiques d’usage ?',
      body: 'Elles aident à améliorer Ostensibly. Jamais ton e-mail, tes recherches ni tes notes. Tu peux changer d’avis à tout moment.',
      refuse: 'Refuser',
      accept: 'Accepter',
    },
  },
  guest: {
    name: 'Invité',
    banner: 'Tu essaies Ostensibly en invité. Crée un compte pour garder ta liste.',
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
    line: 'Sur l’app mobile pour l’instant, et bientôt sur le web.',
  },
  library: {
    title: 'Bibliothèque',
  },
  notFound: {
    title: 'Page introuvable',
    body: 'Il n’y a rien à cette adresse.',
    home: 'Revenir à l’accueil',
  },
  toast: {
    changeFailed: 'La modification n’a pas pu être enregistrée. Réessaie.',
    removed: 'Retiré de ton suivi',
    undo: 'Annuler',
    undoFailed: 'Le titre n’a pas pu être remis dans ton suivi.',
    cascaded_one: '{{count}} épisode marqué vu',
    cascaded_other: '{{count}} épisodes marqués vus',
    dismiss: 'Fermer',
    region: 'Notifications',
  },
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
    body: 'Your profile couldn’t be loaded. Check your connection.',
    retry: 'Try again',
  },
  search: {
    label: 'Search',
    placeholder: 'Search for a movie or a series',
    trending: 'Trending this week',
    results: 'Results for “{{query}}”',
    loading: 'Searching…',
    failed: 'The search didn’t go through.',
    retry: 'Try again',
    noResults: 'No results',
    noResultsHint: 'Try another name: check the spelling, or use the original title.',
    movie: 'Movie',
    series: 'Series',
    track: 'Add',
    trackAs: 'Add {{title}} as…',
    remove: 'Remove {{title}} from your lists',
  },
  media: {
    notFound: 'Title not found',
    notFoundHint: 'This title isn’t in the catalog.',
    failed: 'This title’s page couldn’t be loaded.',
    back: 'Back to search',
    runtime: '{{hours}}h {{minutes}}m',
    runtimeHours: '{{hours}}h',
    runtimeMinutes: '{{minutes}} min',
    seasons_one: '{{count}} season',
    seasons_other: '{{count}} seasons',
    status: 'Status',
    trackHint: 'Pick a status to add this title to your lists.',
    paused: 'Paused',
    pause: 'Pause',
    unpause: 'Unpause',
    remove: 'Remove from my lists',
    removeTitle: 'Remove this title?',
    removeBody: 'It will be removed from your lists and your watchlist.',
    removeConfirm: 'Remove',
    cancel: 'Cancel',
    yourRating: 'Your rating',
    notRated: 'Not rated yet',
    rate: 'Rate',
    editRating: 'Edit',
    ratingOutOf: '{{rating}} / 5',
    ratingTitle: 'Rate {{title}}',
    ratingLabel: 'Rating',
    noRating: 'No rating',
    notes: 'Notes',
    save: 'Save',
    skip: 'Skip',
  },
  series: {
    seasons: 'Seasons',
    episodesMissing: 'Episodes aren’t available right now.',
    episodesLoading: 'Loading the episodes…',
    episode: '{{number}}. {{title}}',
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
  },
  accountMenu: {
    open: 'Account',
    language: 'Language',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Theme',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    settings: 'Settings',
    signOut: 'Sign out',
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
    failedBody: 'Deleting failed. Try again.',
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
    line: 'On the phone app for now, and coming to the web.',
  },
  library: {
    title: 'Library',
  },
  notFound: {
    title: 'Page not found',
    body: 'There’s nothing at this address.',
    home: 'Back to Home',
  },
  toast: {
    changeFailed: 'Your change couldn’t be saved. Try again.',
    removed: 'Removed from your lists',
    undo: 'Undo',
    undoFailed: 'The title couldn’t be put back on your lists.',
    cascaded_one: '{{count}} episode marked watched',
    cascaded_other: '{{count}} episodes marked watched',
    dismiss: 'Close',
    region: 'Notifications',
  },
};

export const webResources = {
  fr: { [WEB_NAMESPACE]: fr },
  en: { [WEB_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof WEB_NAMESPACE, WebMessages>>;
