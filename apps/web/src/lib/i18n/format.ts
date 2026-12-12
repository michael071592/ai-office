export type Params = Record<string, string | number | boolean | null | undefined>;

function resolvePath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (acc && typeof acc === 'object' && key in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

function pluralCategory(locale: string, count: number): 'one' | 'few' | 'many' | 'other' {
  // Minimal plural rules for ru/en.
  if (locale === 'ru') {
    const mod10 = Math.abs(count) % 10;
    const mod100 = Math.abs(count) % 100;
    if (mod10 === 1 && mod100 !== 11) return 'one';
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'few';
    if (mod10 === 0 || (mod10 >= 5 && mod10 <= 9) || (mod100 >= 11 && mod100 <= 14)) return 'many';
    return 'other';
  }
  // English (and default)
  return Math.abs(count) === 1 ? 'one' : 'other';
}

function formatPlural(locale: string, count: number, body: string): string {
  // body example: "one {# задача} few {# задачи} many {# задач} other {# задач}"
  const parts: Record<string, string> = {};
  const re = /(zero|one|two|few|many|other)\s*\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    parts[m[1]!] = m[2]!.replace(/#/g, String(count));
  }
  const cat = pluralCategory(locale, count);
  return parts[cat] ?? parts.other ?? String(count);
}

export function formatMessage(
  locale: string,
  template: string,
  params?: Params,
): string {
  if (!params) return template;

  // Handle ICU-like plural: {count, plural, ...}
  let out = template.replace(
    /\{(\w+),\s*plural,\s*((?:[^{}]|\{[^{}]*\})*)\}/g,
    (_match, name: string, body: string) => {
      const raw = params[name];
      const count = typeof raw === 'number' ? raw : Number(raw ?? 0);
      return formatPlural(locale, count, body);
    },
  );

  // Simple interpolation: {name}
  out = out.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const v = params[name];
    if (v === null || v === undefined) return '';
    return String(v);
  });

  return out;
}

export function createTranslator(locale: string, messages: unknown) {
  return function t(key: string, params?: Params): string {
    const value = resolvePath(messages, key);
    if (typeof value !== 'string') {
      // Fallback: return key so missing translations are visible in dev.
      return key;
    }
    return formatMessage(locale, value, params);
  };
}

export type Translator = ReturnType<typeof createTranslator>;
