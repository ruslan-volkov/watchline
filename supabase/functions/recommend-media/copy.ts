import { inEachLanguage, titleIn, who } from '../_shared/messages.ts';
import type { Localised } from '../_shared/notify.ts';

type Titled = { title: string; title_en: string | null };

export function recommendationCopy(
  username: string | null,
  media: Titled,
  message: string | null,
): { text: Localised } {
  return {
    text: inEachLanguage((copy, language) => ({
      title: copy.recommendation.title(who(copy, username), titleIn(language, media)),
      body: message ?? copy.recommendation.body,
    })),
  };
}

export function nudgeCopy(
  username: string | null,
  media: Titled,
  message: string | null,
): { text: Localised } {
  return {
    text: inEachLanguage((copy, language) => ({
      title: copy.nudge.title(who(copy, username), titleIn(language, media)),
      body: message ?? copy.nudge.body,
    })),
  };
}
