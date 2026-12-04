import { ArrError, type ArrService, DownloadError, type RequestResult } from '@watchline/client';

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

/** What to tell the user when a Download Request failed: an alert's title and message. */
export function describeDownloadError(error: unknown): { title: string; message: string } {
  if (!(error instanceof DownloadError)) {
    return {
      title: 'Téléchargement impossible',
      message: error instanceof Error ? error.message : String(error),
    };
  }
  const title = error.reason === 'profiles' ? 'Profils indisponibles' : 'Téléchargement impossible';
  switch (error.problem.kind) {
    case 'nas':
      return { title, message: describeArrError(error.problem.error, error.service) };
    case 'not-configured':
      return { title, message: 'Le NAS n’est pas configuré.' };
    case 'no-tvdb-id':
      return {
        title,
        message: 'Cette série n’a pas d’identifiant TVDB, Sonarr ne peut pas la trouver.',
      };
  }
}

/** The toast after a Download Request went through. */
export function downloadOutcomeMessage(result: RequestResult): string {
  return result === 'requested' ? 'Demandé au NAS' : 'Déjà sur le NAS';
}
