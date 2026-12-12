'use client';

import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Locale, Messages } from './types';
import { LOCALE_COOKIE } from './types';
import { createTranslator, type Translator } from './format';
import { getDictionary } from './dictionaries';

interface I18nContextValue {
  locale: Locale;
  messages: Messages;
  t: Translator;
  setLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({
  initialLocale,
  children,
}: {
  initialLocale: Locale;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [locale, setLocaleState] = useState<Locale>(initialLocale);

  const messages = useMemo(() => getDictionary(locale), [locale]);
  const t = useMemo(() => createTranslator(locale, messages), [locale, messages]);

  const setLocale = useCallback(
    (next: Locale) => {
      setLocaleState(next);
      // Persist in cookie (1 year)
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      // Update <html lang>
      document.documentElement.lang = next;
      // Let server components re-render with new locale.
      router.refresh();
    },
    [router],
  );

  const value = useMemo(() => ({ locale, messages, t, setLocale }), [locale, messages, t, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within I18nProvider');
  }
  return ctx;
}

export function useT(): Translator {
  return useI18n().t;
}
