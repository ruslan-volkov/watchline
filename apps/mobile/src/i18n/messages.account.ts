import type { Language } from '@watchline/i18n';

const LANGUAGE_NAMES: Record<Language, string> = { fr: 'Français', en: 'English' };

export type AccountMessages = {
  common: {
    brand: string;
    loading: string;
    retry: string;
    cancel: string;
  };
  tabs: {
    home: string;
    watchlist: string;
    library: string;
    profile: string;
  };
  alerts: {
    changeFailed: { title: string; body: string };
    markFailed: string;
    statusNotSaved: string;
    trackFailed: string;
    addedButNotMarked: { title: string; body: string };
    qualityProfile: { title: string; body: string; default: string };
    languageNotSaved: { title: string; body: string };
  };
  toast: {
    undo: string;
  };
  profileUnavailable: {
    title: string;
    body: string;
  };
  errorFallback: {
    title: string;
    body: string;
  };
  signIn: {
    tagline: string;
    email: string;
    emailPlaceholder: string;
    password: string;
    submit: string;
    noAccount: string;
    signUp: string;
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
    passwordHint: string;
    submit: string;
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
  };
  confirm: {
    failedTitle: string;
    failedBody: string;
    signIn: string;
  };
  usernameField: {
    label: string;
    placeholder: string;
  };
  analyticsQuestion: {
    title: string;
    body: string;
    refuse: string;
    accept: string;
  };
  onboarding: {
    title: string;
    body: string;
    continue: string;
    welcome: string;
    addFirst: string;
    addTitle: string;
  };
  profile: {
    title: string;
    edit: string;
    friends: {
      section: string;
      recommendations: string;
      recommendationsHint: string;
      count_one: string;
      count_other: string;
      add: string;
      hint: string;
      blocked: string;
      blockedHint: string;
    };
    myList: {
      section: string;
      paused: string;
      pausedCount_one: string;
      pausedCount_other: string;
      hint: string;
    };
    feedback: { hint: string };
    nas: {
      section: string;
      title: string;
      configured: string;
      hint: string;
    };
    display: {
      section: string;
      theme: string;
      system: string;
      light: string;
      dark: string;
      density: string;
      comfortable: string;
      compact: string;
      language: string;
      languages: Record<Language, string>;
    };
    notifications: {
      section: string;
      digest: string;
      'permission-denied': string;
      'not-a-device': string;
      'no-project-id': string;
      'write-failed': string;
      error: string;
      openSettings: string;
      friendRequests: string;
      friendRequestsHint: string;
      recommendations: string;
      recommendationsHint: string;
      downloads: string;
      downloadsHint: string;
      activityVisible: string;
      activityVisibleHint: string;
    };
    privacy: {
      section: string;
      analytics: string;
      analyticsHint: string;
    };
    account: {
      section: string;
      signOut: string;
    };
  };
  editProfile: {
    title: string;
    changePhoto: string;
    save: string;
    photosDenied: { title: string; body: string };
    uploadFailed: { title: string; body: string };
  };
  deleteAccount: {
    button: string;
    confirmTitle: string;
    confirmBody: string;
    delete: string;
    failedTitle: string;
    failedBody: string;
  };
};

export const accountFr: AccountMessages = {
  common: {
    brand: 'Ostensibly',
    loading: 'Chargement…',
    retry: 'Réessayer',
    cancel: 'Annuler',
  },
  tabs: {
    home: 'Accueil',
    watchlist: 'Watchlist',
    library: 'Bibliothèque',
    profile: 'Profil',
  },
  alerts: {
    changeFailed: {
      title: 'Action impossible',
      body: 'La modification n’a pas pu être enregistrée. Réessaie.',
    },
    markFailed: 'Épisode non marqué',
    statusNotSaved: 'Statut non enregistré',
    trackFailed: '« {{title}} » non ajouté',
    addedButNotMarked: {
      title: '« {{title}} » ajouté à ta liste',
      body: 'Ton ami n’a pas pu en être prévenu.',
    },
    qualityProfile: {
      title: 'Profil de qualité',
      body: 'Pour ce téléchargement uniquement.',
      default: '{{name}} (défaut)',
    },
    languageNotSaved: {
      title: 'Langue non modifiée',
      body: 'Ta langue n’a pas pu être enregistrée. L’app reste en français. Réessaie.',
    },
  },
  toast: {
    undo: 'Annuler',
  },
  profileUnavailable: {
    title: 'Profil indisponible',
    body: 'Ton profil n’a pas pu être chargé. Vérifie ta connexion.',
  },
  errorFallback: {
    title: 'Cet écran n’a pas pu s’afficher',
    body: 'Quelque chose s’est mal passé. Réessaie, ou reviens plus tard.',
  },
  signIn: {
    tagline: 'Ce que tu regardes, suivi simplement.',
    email: 'E-mail',
    emailPlaceholder: 'toi@exemple.com',
    password: 'Mot de passe',
    submit: 'Se connecter',
    noAccount: 'Pas encore de compte ?',
    signUp: 'Créer un compte',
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
    passwordHint: '6 caractères minimum',
    submit: 'Continuer',
    checkEmail:
      'On t’a envoyé un e-mail de confirmation. Ouvre son lien sur ce téléphone : il te connecte directement.',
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
  },
  confirm: {
    failedTitle: 'Ce lien ne peut plus te connecter',
    failedBody:
      'Ton adresse est peut-être déjà confirmée : le lien a peut-être expiré ou déjà servi. Connecte-toi avec ton e-mail et ton mot de passe.',
    signIn: 'Se connecter',
  },
  usernameField: {
    label: 'Pseudo',
    placeholder: 'ex. marin',
  },
  analyticsQuestion: {
    title: 'Partager les statistiques d’usage ?',
    body: 'Elles aident à améliorer Ostensibly. Jamais ton e-mail, tes recherches ni tes notes. Tu peux changer d’avis à tout moment.',
    refuse: 'Refuser',
    accept: 'Accepter',
  },
  onboarding: {
    title: 'Comment veux-tu qu’on t’appelle ?',
    body: 'Un pseudo, c’est tout ce qu’il faut pour commencer.',
    continue: 'Continuer',
    welcome: 'Bienvenue, {{username}} 👋',
    addFirst: 'Ajoute un premier titre : une série que tu suis ou un film que tu veux voir.',
    addTitle: 'Ajouter un titre',
  },
  profile: {
    title: 'Profil',
    edit: 'Modifier',
    friends: {
      section: 'Amis',
      recommendations: 'Recommandations',
      recommendationsHint: 'Les titres que tes amis et toi vous conseillez.',
      count_one: '{{count}} ami',
      count_other: '{{count}} amis',
      add: 'Ajouter des amis',
      hint: 'Vois l’activité passive de tes proches.',
      blocked: 'Personnes bloquées',
      blockedHint: 'Elles ne peuvent plus te trouver ni t’ajouter.',
    },
    myList: {
      section: 'Ma liste',
      paused: 'En pause',
      pausedCount_one: '{{count}} en pause',
      pausedCount_other: '{{count}} en pause',
      hint: 'Les titres que tu as mis de côté.',
    },
    feedback: { hint: 'Signaler un problème ou proposer une idée' },
    nas: {
      section: 'NAS',
      title: 'Téléchargements',
      configured: 'Configuré : {{services}}',
      hint: 'Branche Radarr et Sonarr pour télécharger depuis l’app.',
    },
    display: {
      section: 'Affichage',
      theme: 'Thème',
      system: 'Système',
      light: 'Clair',
      dark: 'Sombre',
      density: 'Densité',
      comfortable: 'Confort',
      compact: 'Dense',
      language: 'Langue',
      languages: LANGUAGE_NAMES,
    },
    notifications: {
      section: 'Notifications',
      digest: 'Digest quotidien',
      'permission-denied':
        'Les notifications sont refusées pour Ostensibly. Autorise-les pour recevoir le digest.',
      'not-a-device':
        'Un simulateur ne reçoit pas de notifications. Le digest arrivera sur ton téléphone.',
      'no-project-id': 'Cette version de l’app ne peut pas recevoir de notifications.',
      'write-failed': 'Cet appareil n’a pas pu être enregistré. Réessaie en rouvrant l’app.',
      error: 'Impossible d’enregistrer cet appareil pour l’instant. Réessaie en rouvrant l’app.',
      openSettings: 'Ouvrir les Réglages',
      friendRequests: 'Amis',
      friendRequestsHint: 'Être prévenu quand quelqu’un t’ajoute ou accepte ta demande.',
      recommendations: 'Recommandations',
      recommendationsHint: 'Être prévenu quand un ami te conseille un titre ou te relance.',
      downloads: 'Téléchargements terminés',
      downloadsHint: 'Être prévenu quand un téléchargement du NAS est terminé.',
      activityVisible: 'Activité visible',
      activityVisibleHint: 'Autorise tes amis à voir ce que tu regardes.',
    },
    privacy: {
      section: 'Confidentialité',
      analytics: 'Partager les statistiques d’usage',
      analyticsHint:
        'Des événements d’usage pour améliorer l’app. Jamais ton e-mail, tes recherches ni tes notes. Désactivé, les rapports d’erreur partent encore, sans ton nom, mais certains rapports de plantage ne sont pas envoyés du tout.',
    },
    account: {
      section: 'Compte',
      signOut: 'Se déconnecter',
    },
  },
  editProfile: {
    title: 'Modifier le profil',
    changePhoto: 'Changer la photo',
    save: 'Enregistrer',
    photosDenied: {
      title: 'Accès refusé',
      body: 'Autorise l’accès aux photos pour changer ton avatar.',
    },
    uploadFailed: { title: 'Oups', body: 'L’envoi de la photo a échoué. Réessaie.' },
  },
  deleteAccount: {
    button: 'Supprimer mon compte',
    confirmTitle: 'Supprimer ton compte ?',
    confirmBody:
      'Ton profil, ta liste, tes notes, tes amis et tes recommandations seront effacés pour de bon. Rien ne pourra être récupéré.',
    delete: 'Supprimer',
    failedTitle: 'Compte non supprimé',
    failedBody: 'La suppression a échoué. Réessaie.',
  },
};

export const accountEn: AccountMessages = {
  common: {
    brand: 'Ostensibly',
    loading: 'Loading…',
    retry: 'Try again',
    cancel: 'Cancel',
  },
  tabs: {
    home: 'Home',
    watchlist: 'Watchlist',
    library: 'Library',
    profile: 'Profile',
  },
  alerts: {
    changeFailed: {
      title: 'Couldn’t save',
      body: 'Your change couldn’t be saved. Try again.',
    },
    markFailed: 'Episode not marked',
    statusNotSaved: 'Status not saved',
    trackFailed: '“{{title}}” wasn’t added',
    addedButNotMarked: {
      title: '“{{title}}” added to your list',
      body: 'Your friend couldn’t be told.',
    },
    qualityProfile: {
      title: 'Quality profile',
      body: 'For this download only.',
      default: '{{name}} (default)',
    },
    languageNotSaved: {
      title: 'Language not changed',
      body: 'Your language couldn’t be saved. The app stays in English. Try again.',
    },
  },
  toast: {
    undo: 'Undo',
  },
  profileUnavailable: {
    title: 'Profile unavailable',
    body: 'Your profile couldn’t be loaded. Check your connection.',
  },
  errorFallback: {
    title: 'This screen couldn’t be shown',
    body: 'Something went wrong. Try again, or come back later.',
  },
  signIn: {
    tagline: 'What you watch, simply tracked.',
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    password: 'Password',
    submit: 'Sign in',
    noAccount: 'No account yet?',
    signUp: 'Create an account',
    error: {
      wrongCredentials: 'Wrong email or password.',
      emailNotConfirmed: 'Confirm your email address first, with the link you received.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      unreachable: 'Ostensibly can’t be reached. Check your connection and try again.',
      unknown: 'Sign-in failed. Try again.',
    },
  },
  signUp: {
    title: 'Create an account',
    passwordHint: 'At least 6 characters',
    submit: 'Continue',
    checkEmail:
      'We’ve sent you a confirmation email. Open its link on this phone: it signs you in directly.',
    haveAccount: 'Already have an account?',
    signIn: 'Sign in',
    error: {
      accountExists: 'Account exists: this email already has an Ostensibly account.',
      weakPassword: 'Choose a stronger password, at least 6 characters long.',
      invalidEmail: 'This email address isn’t valid.',
      tooManyAttempts: 'Too many attempts. Try again in a few minutes.',
      unreachable: 'Ostensibly can’t be reached. Check your connection and try again.',
      unknown: 'The account couldn’t be created. Try again.',
    },
  },
  confirm: {
    failedTitle: 'This link can’t sign you in anymore',
    failedBody:
      'Your address may already be confirmed: the link may have expired or already been used. Sign in with your email and password.',
    signIn: 'Sign in',
  },
  usernameField: {
    label: 'Username',
    placeholder: 'e.g. marin',
  },
  analyticsQuestion: {
    title: 'Share usage statistics?',
    body: 'They help improve Ostensibly. Never your email, your searches or your notes. You can change your mind at any time.',
    refuse: 'Refuse',
    accept: 'Accept',
  },
  onboarding: {
    title: 'What should we call you?',
    body: 'A username is all you need to get started.',
    continue: 'Continue',
    welcome: 'Welcome, {{username}} 👋',
    addFirst: 'Add a first title: a series you follow or a movie you want to see.',
    addTitle: 'Add a title',
  },
  profile: {
    title: 'Profile',
    edit: 'Edit',
    friends: {
      section: 'Friends',
      recommendations: 'Recommendations',
      recommendationsHint: 'The titles you and your friends recommend to each other.',
      count_one: '{{count}} friend',
      count_other: '{{count}} friends',
      add: 'Add friends',
      hint: 'See what the people close to you are watching.',
      blocked: 'Blocked people',
      blockedHint: 'They can no longer find or add you.',
    },
    myList: {
      section: 'My list',
      paused: 'Paused',
      pausedCount_one: '{{count}} paused',
      pausedCount_other: '{{count}} paused',
      hint: 'The titles you’ve set aside.',
    },
    feedback: { hint: 'Report a problem or suggest an idea' },
    nas: {
      section: 'NAS',
      title: 'Downloads',
      configured: 'Set up: {{services}}',
      hint: 'Connect Radarr and Sonarr to download from the app.',
    },
    display: {
      section: 'Display',
      theme: 'Theme',
      system: 'System',
      light: 'Light',
      dark: 'Dark',
      density: 'Density',
      comfortable: 'Comfortable',
      compact: 'Compact',
      language: 'Language',
      languages: LANGUAGE_NAMES,
    },
    notifications: {
      section: 'Notifications',
      digest: 'Daily digest',
      'permission-denied':
        'Notifications are turned off for Ostensibly. Allow them to receive the digest.',
      'not-a-device':
        'A simulator doesn’t receive notifications. The digest will arrive on your phone.',
      'no-project-id': 'This version of the app can’t receive notifications.',
      'write-failed': 'This device couldn’t be registered. Try again by reopening the app.',
      error: 'This device can’t be registered right now. Try again by reopening the app.',
      openSettings: 'Open Settings',
      friendRequests: 'Friends',
      friendRequestsHint: 'Be notified when someone adds you or accepts your request.',
      recommendations: 'Recommendations',
      recommendationsHint: 'Be notified when a friend recommends a title or nudges you.',
      downloads: 'Finished downloads',
      downloadsHint: 'Be notified when a NAS download finishes.',
      activityVisible: 'Visible activity',
      activityVisibleHint: 'Let your friends see what you’re watching.',
    },
    privacy: {
      section: 'Privacy',
      analytics: 'Share usage statistics',
      analyticsHint:
        'Usage events to improve the app. Never your email, your searches or your notes. When it’s off, error reports are still sent without your name, but some crash reports aren’t sent at all.',
    },
    account: {
      section: 'Account',
      signOut: 'Sign out',
    },
  },
  editProfile: {
    title: 'Edit profile',
    changePhoto: 'Change photo',
    save: 'Save',
    photosDenied: {
      title: 'Access denied',
      body: 'Allow access to your photos to change your avatar.',
    },
    uploadFailed: { title: 'Oops', body: 'The photo couldn’t be uploaded. Try again.' },
  },
  deleteAccount: {
    button: 'Delete my account',
    confirmTitle: 'Delete your account?',
    confirmBody:
      'Your profile, list, notes, friends and recommendations will be erased for good. Nothing can be recovered.',
    delete: 'Delete',
    failedTitle: 'Account not deleted',
    failedBody: 'Deleting failed. Try again.',
  },
};
