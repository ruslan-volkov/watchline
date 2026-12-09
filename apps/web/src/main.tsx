import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { AuthProvider, type Track } from '@watchline/client';
import './index.css';
import { i18n, keepDocumentLanguage } from './i18n/i18n';
import { queryClient } from './lib/queryClient';
import { client } from './lib/supabase';
import { WebClientProvider } from './lib/WebClientProvider';
import { router } from './router';

keepDocumentLanguage(document);

/** The browser's time zone, which the profile keeps in step for the Daily Digest. */
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The web records no analytics yet (posthog-js and its consent banner come later). */
const track: Track = () => undefined;

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element.');

// No persisted-cache hook: the web's query cache lives in memory only, and the auth
// context empties it on a change of user.
createRoot(root).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider client={client} timeZone={browserTimeZone} track={track}>
          <WebClientProvider track={track}>
            <RouterProvider router={router} />
          </WebClientProvider>
        </AuthProvider>
      </QueryClientProvider>
    </I18nextProvider>
  </StrictMode>,
);
