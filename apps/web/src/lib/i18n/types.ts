import type ru from '../../../messages/ru.json';

export type Messages = typeof ru;
export type Locale = 'ru' | 'en';

export const LOCALES: Locale[] = ['ru', 'en'];
export const DEFAULT_LOCALE: Locale = 'ru';
export const LOCALE_COOKIE = 'atrium_locale';
