export type SocialMessages = {
  friends: {
    title: string;
    searchPlaceholder: string;
    results: string;
    noMatch: string;
    friend: string;
    sent: string;
    accept: string;
    add: string;
    incoming: string;
    mine: string;
    noneYet: string;
    outgoing: string;
    pending: string;
    unknownUser: string;
  };
  activity: {
    watching: string;
    hidden: string;
    idle: string;
    stranger: { title: string; message: string };
    pending: { title: string; message: string };
    hiddenEmpty: { title: string; message: string };
    nothingYet: { title: string; message: string };
  };
  friend: {
    fallbackName: string;
    watching: string;
    completed: string;
    more: string;
    block: string;
    blockTitle: string;
    blockEndsFriendship: string;
    blockBody: string;
  };
  blocked: {
    title: string;
    unblock: string;
    emptyTitle: string;
    emptyBody: string;
  };
  recommendations: {
    title: string;
    all: string;
    received: string;
    sent: string;
    emptyTitle: string;
    emptyAll: string;
    emptyReceived: string;
    nudgeSent: string;
  };
  recommendationRow: {
    someone: string;
    from: string;
    to: string;
    new: string;
    inList: string;
    add: string;
    notForMe: string;
    added: string;
    nudged_one: string;
    nudged_other: string;
    sent: string;
    nudge: string;
    cooldown: string;
  };
  recommendSheet: {
    title: string;
    noFriends: string;
    addFriends: string;
    already: string;
    placeholder: string;
    send: string;
  };
  nudgeSheet: {
    title: string;
    placeholder: string;
    send: string;
  };
};

export const socialFr: SocialMessages = {
  friends: {
    title: 'Amis',
    searchPlaceholder: 'Ajouter par pseudo',
    results: 'Résultats',
    noMatch: 'Aucun pseudo ne correspond.',
    friend: 'Ami',
    sent: 'Envoyée',
    accept: 'Accepter',
    add: 'Ajouter',
    incoming: 'Demandes reçues',
    mine: 'Mes amis',
    noneYet: 'Personne pour l’instant. Ajoute un ami par son pseudo ci-dessus.',
    outgoing: 'Demandes envoyées',
    pending: 'En attente',
    unknownUser: 'Utilisateur',
  },
  activity: {
    watching: 'Regarde {{title}}',
    hidden: 'Activité masquée',
    idle: 'Rien en cours',
    stranger: {
      title: 'Pas encore ami',
      message: 'Ajoute {{name}} pour voir son activité.',
    },
    pending: {
      title: 'Demande en attente',
      message: 'Son activité apparaîtra dès que la demande sera acceptée.',
    },
    hiddenEmpty: {
      title: 'Activité masquée',
      message: '{{name}} ne partage pas son activité.',
    },
    nothingYet: {
      title: 'Rien pour l’instant',
      message: '{{name}} n’a encore rien ajouté à son suivi.',
    },
  },
  friend: {
    fallbackName: 'Ami',
    watching: 'En ce moment',
    completed: 'Vus',
    more: 'Plus d’options',
    block: 'Bloquer',
    blockTitle: 'Bloquer {{name}} ?',
    blockEndsFriendship: 'Vous ne serez plus amis.',
    blockBody:
      'Aucun de vous deux ne pourra trouver l’autre, l’ajouter ni lui recommander un titre, ni voir son activité. {{name}} n’en saura rien.',
  },
  blocked: {
    title: 'Personnes bloquées',
    unblock: 'Débloquer',
    emptyTitle: 'Personne de bloqué',
    emptyBody: 'Les personnes que tu bloques depuis leur profil apparaîtront ici.',
  },
  recommendations: {
    title: 'Recommandations',
    all: 'Tout',
    received: 'Reçues',
    sent: 'Envoyées',
    emptyTitle: 'Rien pour l’instant',
    emptyAll: 'Ouvre un film ou une série et touche l’avion en papier pour le conseiller à un ami.',
    emptyReceived: 'Les titres que tes amis te conseillent arriveront ici.',
    nudgeSent: 'Relance envoyée',
  },
  recommendationRow: {
    someone: 'Un ami',
    from: '↙ De {{name}} · {{type}}',
    to: '↗ À {{name}} · {{type}}',
    new: 'Nouveau',
    inList: 'Dans ta liste',
    add: 'Ajouter à ma liste',
    notForMe: 'Pas pour moi',
    added: 'Ajouté à sa liste',
    nudged_one: 'Relancé {{count}} fois',
    nudged_other: 'Relancé {{count}} fois',
    sent: 'Envoyé',
    nudge: 'Relancer',
    cooldown: '· Relance possible demain',
  },
  recommendSheet: {
    title: 'Recommander {{title}}',
    noFriends: 'Ajoute un ami pour lui conseiller ce titre.',
    addFriends: 'Ajouter des amis',
    already: 'Déjà recommandé',
    placeholder: 'Un mot ? (optionnel)',
    send: 'Envoyer',
  },
  nudgeSheet: {
    title: 'Relancer pour {{title}}',
    placeholder: 'Ajoute un mot… (optionnel)',
    send: 'Envoyer la relance',
  },
};

export const socialEn: SocialMessages = {
  friends: {
    title: 'Friends',
    searchPlaceholder: 'Add by username',
    results: 'Results',
    noMatch: 'No username matches.',
    friend: 'Friend',
    sent: 'Sent',
    accept: 'Accept',
    add: 'Add',
    incoming: 'Requests received',
    mine: 'My friends',
    noneYet: 'No one yet. Add a friend by their username above.',
    outgoing: 'Requests sent',
    pending: 'Pending',
    unknownUser: 'User',
  },
  activity: {
    watching: 'Watching {{title}}',
    hidden: 'Activity hidden',
    idle: 'Not watching anything',
    stranger: {
      title: 'Not a friend yet',
      message: 'Add {{name}} to see their activity.',
    },
    pending: {
      title: 'Friend request pending',
      message: 'Their activity will show once the request is accepted.',
    },
    hiddenEmpty: {
      title: 'Activity hidden',
      message: '{{name}} doesn’t share their activity.',
    },
    nothingYet: {
      title: 'Nothing yet',
      message: '{{name}} hasn’t added anything yet.',
    },
  },
  friend: {
    fallbackName: 'Friend',
    watching: 'Right now',
    completed: 'Watched',
    more: 'More options',
    block: 'Block',
    blockTitle: 'Block {{name}}?',
    blockEndsFriendship: 'You’ll no longer be friends.',
    blockBody:
      'Neither of you will be able to find the other, add them, recommend them a title or see their activity. {{name}} won’t be told.',
  },
  blocked: {
    title: 'Blocked people',
    unblock: 'Unblock',
    emptyTitle: 'No one blocked',
    emptyBody: 'The people you block from their profile will show up here.',
  },
  recommendations: {
    title: 'Recommendations',
    all: 'All',
    received: 'Received',
    sent: 'Sent',
    emptyTitle: 'Nothing yet',
    emptyAll: 'Open a movie or a series and tap the paper plane to recommend it to a friend.',
    emptyReceived: 'The titles your friends recommend to you will show up here.',
    nudgeSent: 'Nudge sent',
  },
  recommendationRow: {
    someone: 'A friend',
    from: '↙ From {{name}} · {{type}}',
    to: '↗ To {{name}} · {{type}}',
    new: 'New',
    inList: 'In your list',
    add: 'Add to watchlist',
    notForMe: 'Not for me',
    added: 'Added to their list',
    nudged_one: 'Nudged once',
    nudged_other: 'Nudged {{count}} times',
    sent: 'Sent',
    nudge: 'Nudge',
    cooldown: '· Can nudge again tomorrow',
  },
  recommendSheet: {
    title: 'Recommend {{title}}',
    noFriends: 'Add a friend to recommend this title to them.',
    addFriends: 'Add friends',
    already: 'Already recommended',
    placeholder: 'A note? (optional)',
    send: 'Send',
  },
  nudgeSheet: {
    title: 'Nudge about {{title}}',
    placeholder: 'Add a note… (optional)',
    send: 'Send the nudge',
  },
};
