import type { Policy } from '../privacy/policyShape';

export const fr: Policy = {
  title: 'Politique de confidentialité',
  updated: 'Dernière mise à jour :',
  home: 'Retour à Ostensibly',
  otherLanguage: 'Read in English',
  intro:
    'Cette politique couvre l’app mobile et l’app web Ostensibly. Ostensibly n’affiche pas de publicité et ne vend aucune donnée.',
  sections: {
    who: {
      title: 'Qui est responsable',
      blocks: [
        'Ostensibly est réalisée par Ruslan Volkov, un particulier en France, qui décide de ce qui est collecté et pourquoi. Pour toute question ou demande : contact@ostensibly.app.',
      ],
    },
    collected: {
      title: 'Ce qui est collecté',
      blocks: [
        'Ton compte :',
        [
          'ton adresse e-mail et ton mot de passe, conservé uniquement sous une forme brouillée qu’on ne peut pas relire',
          'ton pseudo, et ta photo si tu en ajoutes une',
          'tes réglages : langue, thème, densité, fuseau horaire, notifications, heure du digest, et si ton activité est visible',
          'pour chaque session ouverte : son adresse IP, le type de navigateur ou d’appareil, et ses dates',
        ],
        'Ce que tu enregistres :',
        [
          'les titres que tu ajoutes, leur statut, les épisodes que tu marques, les étoiles que tu donnes et les notes que tu écris, et les dates de ces actions',
          'tes amis, tes demandes d’amis, les personnes que tu bloques, et les recommandations que tu envoies ou reçois, avec leurs messages',
        ],
        'Si tu utilises ces fonctions :',
        [
          'notifications : un identifiant de ton téléphone, et s’il fonctionne sous iOS ou Android',
          'NAS : les adresses de ton Radarr et de ton Sonarr, le profil de qualité et le dossier choisis, et un identifiant qui relie ton NAS à ton compte. Leurs clés d’API restent sur ton téléphone. Quand un téléchargement se termine, ton NAS envoie son titre, qui est transmis en notification et n’est pas conservé',
        ],
        'Si tu essaies l’app web en invité, ta liste est gardée sous un identifiant aléatoire, sans e-mail ni pseudo.',
        'Quand l’app rencontre une erreur, un rapport d’erreur est envoyé : l’erreur, l’endroit du code où elle s’est produite, la version de l’app, l’écran, et les derniers écrans et actions. Les adresses e-mail et les textes entre guillemets sont masqués. Il porte l’identifiant de ton compte ou d’invité seulement si tu as accepté les statistiques d’usage.',
        'Les recherches sur le web et les pages des titres sont comptées par adresse IP pour éviter les abus. Ce compte est supprimé au bout d’une heure environ.',
        'Ton appareil garde aussi ce qu’il faut pour que l’app fonctionne : ta session, tes réglages, ta réponse sur les statistiques d’usage et, sur mobile, une copie de tes listes et, si la vérification d’âge t’a laissé entrer, ce seul fait. L’app web n’utilise aucun cookie publicitaire ou de suivi.',
      ],
    },
    visible: {
      title: 'Ce que les autres peuvent voir',
      blocks: [
        [
          'Toute personne connectée peut te trouver par ton pseudo, et voit ton pseudo et ta photo, sauf les personnes que tu bloques.',
          'Quand tu bloques quelqu’un, cette personne n’est pas prévenue. Jusqu’à ce que tu la débloques, aucun de vous deux ne trouve l’autre, ne lui envoie de demande d’ami ni de recommandation, ni ne voit son activité.',
          'Ta photo a une adresse publique : toute personne qui a cette adresse peut l’ouvrir.',
          'Tes amis voient ton activité : tes titres, leur statut, ta progression et tes étoiles. Ils ne voient jamais les notes que tu écris, ni les titres que tu as mis en pause. Tu peux couper ce partage dans Profil, avec « Activité visible ».',
        ],
      ],
    },
    why: {
      title: 'Pourquoi, et sur quelle base légale',
      blocks: [
        [
          'Ton compte et ce que tu enregistres : fournir le service que tu demandes (exécution d’un contrat).',
          'Les statistiques d’usage, et les rapports de plantage du système du téléphone : améliorer l’app, seulement avec ton consentement.',
          'Les rapports d’erreur : trouver et corriger ce qui ne marche pas (intérêt légitime).',
          'Les adresses IP des sessions et du compte des requêtes : protéger les comptes et éviter les abus (intérêt légitime).',
          'Les avis : corriger et améliorer l’app (intérêt légitime). Te répondre : ton consentement.',
          'Les signalements : protéger les personnes qui utilisent Ostensibly des abus, et faire respecter ses règles (intérêt légitime).',
        ],
      ],
    },
    recipients: {
      title: 'Qui reçoit ces données',
      blocks: [
        'Seules les entreprises qui font fonctionner Ostensibly reçoivent des données :',
        [
          'Supabase : les comptes, tout ce que tu enregistres, les photos, les avis et les signalements. La base de données est à Paris. Ses journaux techniques, et le code qui répond aux apps, peuvent fonctionner hors de l’Union européenne.',
          'PostHog : les statistiques d’usage et les rapports d’erreur, conservés dans l’Union européenne. Les adresses IP sont écartées. Pour chaque signalement, il ne reçoit que son motif.',
          'Vercel : héberge l’app web, et reçoit donc l’adresse IP et le navigateur de ses visiteurs. L’entreprise est aux États-Unis.',
          'TMDB, la base de films et de séries, aux États-Unis : les recherches faites dans l’app mobile lui sont envoyées directement, avec ton adresse IP. Les affiches viennent de chez elle dans les deux apps, elle y reçoit donc aussi ton adresse IP. Les recherches sur le web passent par le serveur d’Ostensibly, sans ton adresse IP.',
          'Expo, puis Apple ou Google : l’identifiant de ton téléphone et le texte de chaque notification. Ces entreprises sont aux États-Unis.',
          'Scaleway : ton adresse e-mail, pour envoyer l’e-mail de confirmation, et l’avertissement avant la suppression d’un compte inutilisé.',
          'Cloudflare : conserve les sauvegardes chiffrées, dans l’Union européenne, et ne peut pas les lire. L’entreprise est aux États-Unis.',
          'OVHcloud : héberge la boîte contact@ostensibly.app, et reçoit donc ce que tu y écris.',
        ],
        'Certaines de ces entreprises sont hors de l’Union européenne, surtout aux États-Unis. Vercel et Expo adhèrent au cadre de protection des données UE-États-Unis (Data Privacy Framework). PostHog peut aussi traiter des données aux États-Unis : l’entreprise adhère au même cadre et s’appuie sur les clauses contractuelles types de la Commission européenne, comme Supabase. TMDB, Apple et Google traitent ce qu’ils reçoivent selon leurs propres politiques.',
      ],
    },
    retention: {
      title: 'Combien de temps',
      blocks: [
        [
          'Ton compte et ce que tu enregistres : jusqu’à ce que tu le supprimes. Un compte inutilisé pendant 3 ans est supprimé, après un avertissement par e-mail 30 jours avant. Ouvrir l’app et te connecter le garde.',
          'La liste d’un invité : jusqu’à 30 jours sans activité.',
          'Les statistiques d’usage et les rapports d’erreur : 1 an, puis PostHog les supprime à son nettoyage suivant. L’identifiant auquel ils sont rattachés est gardé jusqu’à la suppression de ton compte.',
          'Les avis : 12 mois au plus, et jamais plus longtemps que ton compte.',
          'Les signalements : 12 mois au plus, traités ou non, et jamais plus longtemps que le compte de la personne qui signale ou de celle qui est signalée.',
          'Les e-mails envoyés à l’adresse de contact : 12 mois au plus après le dernier message.',
          'L’e-mail de confirmation et l’avertissement avant suppression : Scaleway supprime leur contenu une fois l’envoi terminé, et ses sauvegardes sous 7 jours. L’entreprise garde ton adresse e-mail, l’objet et l’état de l’envoi tant qu’Ostensibly utilise son service.',
          'Les sauvegardes : 30 jours. Chaque nuit, les comptes, ce que tu enregistres, les avis et les signalements sont copiés, chiffrés, au cas où la base de données serait perdue. Les photos et les sessions n’y sont pas.',
        ],
      ],
    },
    'delete-account': {
      title: 'Supprimer ton compte Ostensibly',
      blocks: [
        'Dans l’app mobile Ostensibly : ouvre Profil, puis « Supprimer mon compte » tout en bas.',
        'Sur le web : connecte-toi sur ostensibly.app, ouvre le menu qui affiche ton pseudo, puis « Supprimer mon compte ».',
        'Sinon : écris à contact@ostensibly.app depuis l’adresse e-mail de ton compte et demande sa suppression. Tu n’as pas besoin de réinstaller l’app.',
        'Ton compte, tes listes, tes notes, tes amis, les personnes que tu bloques, tes recommandations, ta photo, tes avis, et les signalements que tu as envoyés ou qui te concernent, sont supprimés immédiatement, et tu ne peux pas les récupérer. Les sauvegardes chiffrées les contiennent encore, sauf la photo, pendant 30 jours au plus. Les statistiques d’usage et les rapports d’erreur rattachés à ton compte sont supprimés sous 30 jours.',
        'Les traces des e-mails envoyés par Scaleway contiennent encore ton adresse e-mail.',
      ],
    },
    'usage-statistics': {
      title: 'Statistiques d’usage',
      blocks: [
        'Elles sont désactivées tant que tu ne les acceptes pas, sur chaque appareil. Elles disent quelles fonctions servent : écrans ouverts, titres ajoutés ou ouverts, étoiles données, épisodes marqués, réglages changés. Elles sont rattachées à l’identifiant de ton compte, avec la version de l’app, le système et le type d’appareil. Elles ne contiennent jamais ton e-mail, ce que tu cherches ni les notes que tu écris.',
        'Tu peux changer d’avis à tout moment : dans Profil sur mobile, et dans le menu de l’en-tête, la page de connexion ou la page d’inscription sur le web.',
        'Désactivées, les rapports d’erreur partent encore, sans l’identifiant de ton compte. Les rapports de plantage du système du téléphone, qui contiennent son modèle, sa langue, son fuseau horaire et son opérateur, ne sont pas envoyés du tout.',
        'Les désactiver n’efface pas celles déjà envoyées : elles partent au bout d’un an, avec ton compte, ou si tu le demandes.',
      ],
    },
    feedback: {
      title: 'Avis',
      blocks: [
        'Quand tu envoies un avis, sont conservés : ton message, s’il s’agit d’un problème ou d’une idée, l’identifiant de ton compte, si tu acceptes une réponse, et la version de l’app, le système, la langue et l’écran d’où tu viens. Il part même si les statistiques d’usage sont désactivées, puisque tu choisis de l’envoyer.',
        'Seul Ruslan Volkov le lit, et Supabase le conserve. Le problème ou l’idée peut être décrit dans une liste de tâches publique, sans jamais te citer ni te nommer.',
        'Un invité peut laisser une adresse e-mail. Elle est facultative, n’est pas vérifiée, et sert seulement à répondre à cet avis. Elle est supprimée avec lui.',
        'Si tu reçois une réponse par e-mail, l’échange reste dans la boîte 12 mois au plus après son dernier message. Tu peux demander la suppression plus tôt d’un avis ou d’un échange.',
      ],
    },
    reports: {
      title: 'Signalements',
      blocks: [
        'Tu peux signaler une autre personne depuis son profil. Sont conservés : qui tu es, qui tu signales, le motif que tu choisis, l’explication que tu écris si tu en écris une, et la date. Son pseudo et les messages des recommandations qu’elle t’a envoyées sont copiés à ce moment-là, car ils peuvent changer ensuite.',
        'Seul Ruslan Volkov lit les signalements, pour décider s’il faut retirer une photo, changer un pseudo ou supprimer un compte. La personne signalée n’est pas prévenue, et ne voit jamais le signalement.',
        'Un signalement est conservé 12 mois au plus, traité ou non. Il est supprimé plus tôt avec ton compte ou le sien, ou si tu le demandes.',
      ],
    },
    rights: {
      title: 'Tes droits',
      blocks: [
        'Tu peux demander à voir tes données, à les corriger, à les supprimer ou à en recevoir une copie réutilisable. Tu peux t’opposer aux usages fondés sur l’intérêt légitime, demander qu’ils soient limités, et retirer ton consentement à tout moment.',
        'Écris à contact@ostensibly.app. Tu auras une réponse sous un mois.',
        'Si la réponse ne te convient pas, tu peux adresser une réclamation à la CNIL : https://www.cnil.fr/fr/plaintes. Tu peux aussi t’adresser à l’autorité du pays où tu vis.',
      ],
    },
    age: {
      title: 'Âge minimum',
      blocks: [
        'Il faut avoir au moins 16 ans pour utiliser Ostensibly, ou plus si ton pays l’exige. Ostensibly ne s’adresse pas aux enfants.',
        'Là où la loi le demande, comme dans certains États des États-Unis, l’app mobile demande à ton téléphone ta tranche d’âge au lancement, pour vérifier que tu as 16 ans ou plus. C’est l’App Store ou Google Play qui la donne : l’app ne reçoit qu’une tranche d’âge, jamais ta date de naissance. Elle reste sur le téléphone : elle n’est envoyée ni à Ostensibly, ni dans les statistiques d’usage, ni dans les rapports d’erreur. Le téléphone retient seulement que la vérification t’a laissé entrer.',
      ],
    },
    changes: {
      title: 'Changements',
      blocks: [
        'La date en haut de la page change à chaque mise à jour. Tu es prévenu dans l’app quand un changement compte : nouvelle donnée, nouveau destinataire ou nouvel usage.',
      ],
    },
    'legal-notice': {
      title: 'Mentions légales',
      blocks: [
        'Éditeur : Ruslan Volkov, particulier, à titre non professionnel. Contact : contact@ostensibly.app.',
        'Hébergeurs :',
        [
          'App web : Vercel Inc., 440 N Barranca Avenue #4133, Covina, CA 91723, États-Unis',
          'Données : Supabase Pte. Ltd., 65 Chulia Street #38-02/03, OCBC Centre, Singapour 049513',
        ],
      ],
    },
  },
};
