import { useTranslation } from 'react-i18next';

import type { Language } from '@watchline/i18n';
import { PRIVACY_PATH } from '../auth/guard';
import { PageTitle, StandaloneCard, StandalonePage } from '../standalone/StandalonePage';
import { LAST_UPDATED, policies } from './policy';
import { SECTION_IDS } from './policyShape';

const ADDRESS = /(contact@ostensibly\.app|https:\/\/[^\s]*[^\s.,])/;
const linkClass = 'font-semibold text-link underline underline-offset-2';

function Linked({ text }: { text: string }) {
  return text.split(ADDRESS).map((part) =>
    ADDRESS.test(part) ? (
      <a key={part} href={part.includes('@') ? `mailto:${part}` : part} className={linkClass}>
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function PrivacyPage({ forced }: { forced?: Language }) {
  const { i18n } = useTranslation();
  const language = forced ?? (i18n.language === 'fr' ? 'fr' : 'en');
  const other = language === 'fr' ? 'en' : 'fr';
  const policy = policies[language];
  const updated = new Intl.DateTimeFormat(language, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(LAST_UPDATED),
  );

  return (
    <StandalonePage lang={language} width="reading" centred={false}>
      <p className="flex flex-wrap justify-between gap-3 text-sm">
        <a href="/" className={linkClass}>
          {policy.home}
        </a>
        <a href={`${PRIVACY_PATH}?lang=${other}`} lang={other} className={linkClass}>
          {policy.otherLanguage}
        </a>
      </p>
      <StandaloneCard>
        <PageTitle>{policy.title}</PageTitle>
        <p className="mt-1 flex flex-wrap gap-x-1 text-sm text-muted-foreground">
          {policy.updated}
          <time dateTime={LAST_UPDATED}>{updated}</time>
        </p>
        <p className="mt-3">{policy.intro}</p>
        {SECTION_IDS.map((id) => (
          <section key={id} id={id} aria-labelledby={`${id}-title`} className="mt-7 scroll-mt-5">
            <h2 id={`${id}-title`} className="font-extrabold text-xl">
              {policy.sections[id].title}
            </h2>
            {policy.sections[id].blocks.map((block) =>
              typeof block === 'string' ? (
                <p key={block} className="mt-2 break-words">
                  <Linked text={block} />
                </p>
              ) : (
                <ul key={block[0]} className="mt-2 list-disc space-y-1 pl-5">
                  {block.map((item) => (
                    <li key={item}>
                      <Linked text={item} />
                    </li>
                  ))}
                </ul>
              ),
            )}
          </section>
        ))}
      </StandaloneCard>
    </StandalonePage>
  );
}
