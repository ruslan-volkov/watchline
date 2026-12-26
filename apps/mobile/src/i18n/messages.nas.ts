export type NasMessages = {
  nas: {
    title: string;
    intro: string;
    webhookSection: string;
    webhookHint: string;
    webhookFailed: string;
    regenerate: string;
    regenerateTitle: string;
    regenerateBody: string;
    regenerateConfirm: string;
    clearTitle: string;
    clearBody: string;
    clearConfirm: string;
  };
  nasForm: {
    url: string;
    apiKey: string;
    apiKeyPlaceholder: string;
    invalidUrl: string;
    connected: string;
    needsKey: string;
    qualityProfile: string;
    folder: string;
    save: string;
    clear: string;
  };
  nasError: {
    storage: string;
    unreachable: string;
    unauthorized: string;
    wrongApp: string;
    http: string;
    unexpectedReply: string;
    notConfigured: string;
    notReady: string;
    nasNotConfigured: string;
    noTvdbId: string;
    unknown: string;
  };
  nasDownload: {
    request: string;
    failed: string;
    profilesUnavailable: string;
    requested: string;
    alreadyDownloaded: string;
    longPressHint: string;
  };
  push: {
    channel: string;
  };
};

export const nasFr: NasMessages = {
  nas: {
    title: 'NAS',
    intro:
      'Relie Ostensibly à Radarr (films) et Sonarr (séries) pour lancer un téléchargement depuis la fiche d’un titre. La qualité et les langues restent réglées sur le NAS.',
    webhookSection: 'Notification de fin',
    webhookHint:
      'Pour être prévenu quand un téléchargement est terminé, ajoute dans Radarr et Sonarr (Réglages → Connect → Webhook, événement « On Import ») cette adresse, en POST. Elle est personnelle : ne la partage pas.',
    webhookFailed: 'Adresse indisponible, réessaie plus tard.',
    regenerate: 'Générer une nouvelle adresse',
    regenerateTitle: 'Générer une nouvelle adresse ?',
    regenerateBody:
      'L’ancienne cessera de fonctionner : il faudra coller la nouvelle dans Radarr et Sonarr.',
    regenerateConfirm: 'Générer',
    clearTitle: 'Supprimer {{service}} ?',
    clearBody: 'L’adresse sera effacée de tous tes appareils, et la clé API de celui-ci.',
    clearConfirm: 'Supprimer',
  },
  nasForm: {
    url: 'Adresse',
    apiKey: 'Clé API',
    apiKeyPlaceholder: 'Réglages → Général → Clé API',
    invalidUrl: 'Adresse invalide. Exemple : 192.168.1.20:{{port}}',
    connected: 'Connecté · {{service}} {{version}}',
    needsKey:
      'Réglé sur un autre appareil. Saisis la clé API pour l’utiliser ici : elle reste sur cet appareil.',
    qualityProfile: 'Profil de qualité',
    folder: 'Dossier',
    save: 'Tester et enregistrer',
    clear: 'Supprimer {{service}}',
  },
  nasError: {
    storage: 'Impossible d’enregistrer la configuration sur cet appareil.',
    unreachable:
      '{{service}} ne répond pas. Vérifie l’adresse, que le NAS est allumé et que tu es sur le bon réseau.',
    unauthorized: 'Clé API refusée par {{service}}. Elle se trouve dans Réglages → Général.',
    wrongApp: 'Cette adresse répond comme {{app}}, pas comme {{service}}.',
    http: 'Réponse inattendue ({{status}}). Vérifie que l’adresse est bien celle de {{service}}.',
    unexpectedReply:
      '{{service}} a envoyé une réponse qu’Ostensibly ne peut pas lire. Vérifie que l’adresse est bien celle de {{service}} et que {{service}} est à jour.',
    notConfigured: 'Choisis un profil de qualité et un dossier pour {{service}} dans Profil → NAS.',
    notReady: '{{service}} n’a pas encore chargé cette série. Réessaie dans un instant.',
    nasNotConfigured: 'Le NAS n’est pas configuré.',
    noTvdbId: 'Cette série n’a pas d’identifiant TVDB, Sonarr ne peut pas la trouver.',
    unknown: 'Une erreur inattendue est survenue. Réessaie dans un instant.',
  },
  nasDownload: {
    request: 'Télécharger sur le NAS',
    failed: 'Téléchargement impossible',
    profilesUnavailable: 'Profils indisponibles',
    requested: 'Demandé au NAS',
    alreadyDownloaded: 'Déjà sur le NAS',
    longPressHint: 'Appui long pour choisir la qualité',
  },
  push: {
    channel: 'Digest quotidien',
  },
};

export const nasEn: NasMessages = {
  nas: {
    title: 'NAS',
    intro:
      'Connect Ostensibly to Radarr (movies) and Sonarr (series) to start a download from a title’s page. Quality and languages stay set on the NAS.',
    webhookSection: 'Download notification',
    webhookHint:
      'To be notified when a download is complete, add this address in Radarr and Sonarr (Settings → Connect → Webhook, “On Import” event), as a POST. It’s personal: don’t share it.',
    webhookFailed: 'Address unavailable, try again later.',
    regenerate: 'Generate a new address',
    regenerateTitle: 'Generate a new address?',
    regenerateBody:
      'The old one will stop working: you’ll need to paste the new one into Radarr and Sonarr.',
    regenerateConfirm: 'Generate',
    clearTitle: 'Remove {{service}}?',
    clearBody: 'The address will be erased from all your devices, and the API key from this one.',
    clearConfirm: 'Remove',
  },
  nasForm: {
    url: 'Address',
    apiKey: 'API key',
    apiKeyPlaceholder: 'Settings → General → API key',
    invalidUrl: 'Invalid address. Example: 192.168.1.20:{{port}}',
    connected: 'Connected · {{service}} {{version}}',
    needsKey:
      'Set up on another device. Enter the API key to use it here: it stays on this device.',
    qualityProfile: 'Quality profile',
    folder: 'Folder',
    save: 'Test and save',
    clear: 'Remove {{service}}',
  },
  nasError: {
    storage: 'Couldn’t save the setup on this device.',
    unreachable:
      '{{service}} isn’t responding. Check the address, that the NAS is on and that you’re on the right network.',
    unauthorized: '{{service}} refused the API key. You’ll find it in Settings → General.',
    wrongApp: 'This address answers as {{app}}, not as {{service}}.',
    http: 'Unexpected response ({{status}}). Check that the address is {{service}}’s.',
    unexpectedReply:
      '{{service}} sent a reply Ostensibly can’t read. Check that the address is {{service}}’s and that {{service}} is up to date.',
    notConfigured: 'Choose a quality profile and a folder for {{service}} in Profile → NAS.',
    notReady: '{{service}} hasn’t loaded this series yet. Try again in a moment.',
    nasNotConfigured: 'The NAS isn’t set up.',
    noTvdbId: 'This series has no TVDB id, so Sonarr can’t find it.',
    unknown: 'Something went wrong. Try again in a moment.',
  },
  nasDownload: {
    request: 'Download to the NAS',
    failed: 'Couldn’t download',
    profilesUnavailable: 'Quality profiles unavailable',
    requested: 'Requested from the NAS',
    alreadyDownloaded: 'Already on the NAS',
    longPressHint: 'Long press to choose the quality',
  },
  push: {
    channel: 'Daily digest',
  },
};
