import { ArrError, type ArrService } from '@watchline/client';

export const serviceLabels: Record<ArrService, string> = { radarr: 'Radarr', sonarr: 'Sonarr' };

/** What to tell the user when talking to the NAS failed. */
export function describeArrError(error: unknown, service: ArrService): string {
  const label = serviceLabels[service];
  // Not ours, so the keychain or storage refused the write.
  if (!(error instanceof ArrError))
    return 'Impossible d’enregistrer la configuration sur cet appareil.';
  switch (error.kind) {
    case 'unreachable':
      return `${label} ne répond pas. Vérifie l’adresse, que le NAS est allumé et que tu es sur le bon réseau.`;
    case 'unauthorized':
      return `Clé API refusée par ${label}. Elle se trouve dans Réglages → Général.`;
    case 'wrong-app':
      return `Cette adresse répond comme ${error.detail}, pas comme ${label}.`;
    case 'http':
      return `Réponse inattendue (${error.detail}). Vérifie que l’adresse est bien celle de ${label}.`;
    case 'not-configured':
      return `Choisis un profil de qualité et un dossier pour ${label} dans Profil → NAS.`;
    case 'not-ready':
      return `${label} n’a pas encore chargé cette série. Réessaie dans un instant.`;
  }
}
