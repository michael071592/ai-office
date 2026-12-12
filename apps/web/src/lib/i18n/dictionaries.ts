import type { Locale, Messages } from './types';
import ru from '../../../messages/ru.json';
import en from '../../../messages/en.json';

const dictionaries: Record<Locale, Messages> = { ru, en: en as unknown as Messages };

export function getDictionary(locale: Locale): Messages {
  return dictionaries[locale] ?? dictionaries.ru;
}
