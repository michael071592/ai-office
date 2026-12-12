import { cookies } from 'next/headers';
import { DEFAULT_LOCALE, LOCALE_COOKIE, type Locale } from './types';
import { getDictionary } from './dictionaries';
import { createTranslator } from './format';

export async function getLocale(): Promise<Locale> {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  if (value === 'ru' || value === 'en') return value;
  return DEFAULT_LOCALE;
}

export async function getServerI18n() {
  const locale = await getLocale();
  const messages = getDictionary(locale);
  const t = createTranslator(locale, messages);
  return { locale, messages, t };
}
