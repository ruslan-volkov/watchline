import { CSPProvider } from '@base-ui/react/csp-provider';
import { QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { I18nextProvider } from 'react-i18next';

import { AuthProvider } from '@watchline/client';
import './index.css';
import { i18n, keepDocumentLanguage } from './i18n/i18n';
import { queryClient } from './lib/queryClient';
import { client } from './lib/supabase';
import { WebClientProvider } from './lib/WebClientProvider';
import { analytics } from './lib/webAnalytics';
import { router } from './router';

keepDocumentLanguage(document);

const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const { track, dropQueuedUsage } = analytics;

const root = document.getElementById('root');
if (!root) throw new Error('index.html has no #root element.');

createRoot(root).render(
  <StrictMode>
    <CSPProvider disableStyleElements>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={queryClient}>
          <AuthProvider
            client={client}
            timeZone={browserTimeZone}
            track={track}
            dropQueuedUsage={dropQueuedUsage}
          >
            <WebClientProvider track={track}>
              <RouterProvider router={router} />
            </WebClientProvider>
          </AuthProvider>
        </QueryClientProvider>
      </I18nextProvider>
    </CSPProvider>
  </StrictMode>,
);
