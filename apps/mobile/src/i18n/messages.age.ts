export type AgeMessages = {
  ageCheck: {
    underAgeTitle: string;
    underAgeBody: string;
    underAgeDelete: string;
    neededTitle: string;
    neededBody: string;
    verificationBody: string;
    openPlayStore: string;
    tryAgain: string;
  };
};

export const ageFr: AgeMessages = {
  ageCheck: {
    underAgeTitle: 'Ostensibly est réservé aux 16 ans et plus',
    underAgeBody:
      'Ton téléphone indique que tu as moins de 16 ans. Tu pourras utiliser Ostensibly une fois tes 16 ans passés.',
    underAgeDelete: 'Tu as déjà un compte ? Tu peux le supprimer ici.',
    neededTitle: 'Ton âge est nécessaire',
    neededBody:
      'Là où tu vis, la loi demande de vérifier que tu as l’âge requis. Ton téléphone indique seulement si tu as 16 ans ou plus : cette tranche d’âge reste sur le téléphone et n’est envoyée nulle part.',
    verificationBody:
      'Là où tu vis, la loi demande de vérifier que tu as l’âge requis. Google Play doit d’abord confirmer ton âge : ouvre le Play Store, puis reviens ici. Ta tranche d’âge reste sur le téléphone et n’est envoyée nulle part.',
    openPlayStore: 'Ouvrir le Play Store',
    tryAgain: 'Réessayer',
  },
};

export const ageEn: AgeMessages = {
  ageCheck: {
    underAgeTitle: 'Ostensibly is for people aged 16 and over',
    underAgeBody: 'Your phone says you are under 16. You can use Ostensibly once you turn 16.',
    underAgeDelete: 'Already have an account? You can delete it here.',
    neededTitle: 'Your age is needed',
    neededBody:
      'Where you live, the law asks apps to check that you are old enough. Your phone only says whether you are 16 or older: that age range stays on the phone and isn’t sent anywhere.',
    verificationBody:
      'Where you live, the law asks apps to check that you are old enough. Google Play needs to confirm your age first: open the Play Store, then come back here. Your age range stays on the phone and isn’t sent anywhere.',
    openPlayStore: 'Open the Play Store',
    tryAgain: 'Try again',
  },
};
