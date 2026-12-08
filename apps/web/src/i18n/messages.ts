import type { Language } from '@watchline/i18n';

/** The namespace of the web's screen copy, beside the `shared` one of @watchline/i18n. */
export const WEB_NAMESPACE = 'web' as const;

/** The web's screen copy. A key missing from one Language is a type error. */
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
    error: {
      wrongCredentials: string;
      emailNotConfirmed: string;
      tooManyAttempts: string;
      unreachable: string;
      unknown: string;
    };
  };
  accountSetup: {
    title: string;
    body: string;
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
    comingSoon: string;
    back: string;
  };
  accountMenu: {
    open: string;
    language: string;
    languages: Record<Language, string>;
    theme: string;
    themes: { system: string; light: string; dark: string };
    signOut: string;
  };
  toast: {
    changeFailed: string;
    removed: string;
    undo: string;
    undoFailed: string;
    dismiss: string;
  };
};

const fr: WebMessages = {
  common: {
    brand: 'Watchline',
    loading: 'Chargement…',
  },
  signIn: {
    tagline: 'Ce que tu regardes, suivi simplement.',
    email: 'E-mail',
    emailPlaceholder: 'toi@exemple.com',
    password: 'Mot de passe',
    submit: 'Se connecter',
    submitting: 'Connexion…',
    error: {
      wrongCredentials: 'E-mail ou mot de passe incorrect.',
      emailNotConfirmed: 'Confirme d’abord ton adresse e-mail avec le lien reçu.',
      tooManyAttempts: 'Trop de tentatives. Réessaie dans quelques minutes.',
      unreachable: 'Watchline est injoignable. Vérifie ta connexion et réessaie.',
      unknown: 'La connexion a échoué. Réessaie.',
    },
  },
  accountSetup: {
    title: 'Termine la création de ton compte',
    body: 'Choisis ton nom d’utilisateur dans l’application Watchline sur ton téléphone, puis reviens ici.',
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
    notFound: 'Ce titre est introuvable.',
    comingSoon: 'La fiche de ce titre arrive bientôt sur le web.',
    back: 'Retour à la recherche',
  },
  accountMenu: {
    open: 'Compte',
    language: 'Langue',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Thème',
    themes: { system: 'Système', light: 'Clair', dark: 'Sombre' },
    signOut: 'Se déconnecter',
  },
  toast: {
    changeFailed: 'La modification n’a pas pu être enregistrée. Réessaie.',
    removed: 'Retiré de ton suivi',
    undo: 'Annuler',
    undoFailed: 'Le titre n’a pas pu être remis dans ton suivi.',
    dismiss: 'Fermer',
  },
};

const en: WebMessages = {
  common: {
    brand: 'Watchline',
    loading: 'Loading…',
  },
  signIn: {
    tagline: 'What you watch, simply tracked.',
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    submit: 'Sign in',
    submitting: 'Signing in…',
    error: {
      wrongCredentials: 'Wrong email or password.',
      emailNotConfirmed: 'Confirm your email address first, with the link we sent you.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      unreachable: 'Watchline can’t be reached. Check your connection and try again.',
      unknown: 'Signing in failed. Try again.',
    },
  },
  accountSetup: {
    title: 'Finish setting up your account',
    body: 'Choose your username in the Watchline app on your phone, then come back here.',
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
    notFound: 'This title can’t be found.',
    comingSoon: 'This title’s page is coming to the web soon.',
    back: 'Back to search',
  },
  accountMenu: {
    open: 'Account',
    language: 'Language',
    languages: { fr: 'Français', en: 'English' },
    theme: 'Theme',
    themes: { system: 'System', light: 'Light', dark: 'Dark' },
    signOut: 'Sign out',
  },
  toast: {
    changeFailed: 'Your change couldn’t be saved. Try again.',
    removed: 'Removed from your lists',
    undo: 'Undo',
    undoFailed: 'The title couldn’t be put back on your lists.',
    dismiss: 'Close',
  },
};

export const webResources = {
  fr: { [WEB_NAMESPACE]: fr },
  en: { [WEB_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof WEB_NAMESPACE, WebMessages>>;
