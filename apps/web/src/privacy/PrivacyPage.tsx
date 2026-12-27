import { useTranslation } from 'react-i18next';

import type { Language } from '@watchline/i18n';
import { PRIVACY_PATH } from '../auth/guard';
import { LAST_UPDATED, policies } from './policy';
import { SECTION_IDS } from './policyShape';

const ADDRESS = /(contact@ostensibly\.app|https:\/\/[^\s]*[^\s.,])/;
const linkClass = 'text-accentInk underline';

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
    <main lang={language} className="mx-auto w-full max-w-[44rem] p-screenPadding">
      <p className="mb-lg flex flex-wrap justify-between gap-md text-sm">
        <a href="/" className={linkClass}>
          {policy.home}
        </a>
        <a href={`${PRIVACY_PATH}?lang=${other}`} lang={other} className={linkClass}>
          {policy.otherLanguage}
        </a>
      </p>
      <h1 className="text-2xl font-bold">{policy.title}</h1>
      <p className="mt-xs flex flex-wrap gap-x-xs text-sm text-textSecondary">
        {policy.updated}
        <time dateTime={LAST_UPDATED}>{updated}</time>
      </p>
      <p className="mt-md">{policy.intro}</p>
      {SECTION_IDS.map((id) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="mt-xl">
          <h2 id={`${id}-title`} className="text-lg font-bold">
            {policy.sections[id].title}
          </h2>
          {policy.sections[id].blocks.map((block) =>
            typeof block === 'string' ? (
              <p key={block} className="mt-sm break-words">
                <Linked text={block} />
              </p>
            ) : (
              <ul key={block[0]} className="mt-sm list-disc space-y-xs pl-lg">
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
    </main>
  );
}
