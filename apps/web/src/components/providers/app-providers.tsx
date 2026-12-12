'use client';

import * as React from 'react';
import { Toaster } from 'sonner';
import { ThemeProvider } from './theme-provider';
import { I18nProvider } from '@/lib/i18n';
import type { Locale } from '@/lib/i18n';

export function AppProviders({
  locale,
  children,
}: {
  locale: Locale;
  children: React.ReactNode;
}) {
  return (
    <ThemeProvider>
      <I18nProvider initialLocale={locale}>
        {children}
        <Toaster
          position="bottom-right"
          toastOptions={{
            classNames: {
              toast: 'bg-bg-elev border-border text-text',
            },
          }}
        />
      </I18nProvider>
    </ThemeProvider>
  );
}
