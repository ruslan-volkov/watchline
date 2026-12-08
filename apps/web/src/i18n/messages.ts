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
  home: {
    line: string;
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
  home: {
    line: 'Cherche un film ou une série pour commencer.',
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
  home: {
    line: 'Search for a movie or a series to get started.',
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
    dismiss: 'Close',
  },
};

export const webResources = {
  fr: { [WEB_NAMESPACE]: fr },
  en: { [WEB_NAMESPACE]: en },
} satisfies Record<Language, Record<typeof WEB_NAMESPACE, WebMessages>>;
