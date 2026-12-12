import { describe, it, expect } from 'vitest';
import ru from '../../../messages/ru.json';
import en from '../../../messages/en.json';
import { formatMessage } from './format';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return [prefix];
  const out: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out.push(...collectKeys(v, next));
    } else {
      out.push(next);
    }
  }
  return out.sort();
}

describe('i18n messages', () => {
  it('ru and en have the same keys', () => {
    const ruKeys = collectKeys(ru);
    const enKeys = collectKeys(en);
    expect(enKeys).toEqual(ruKeys);
  });

  it('has no empty string values', () => {
    const ruKeys = collectKeys(ru);
    for (const key of ruKeys) {
      // walk
      const parts = key.split('.');
      let rv: unknown = ru;
      let ev: unknown = en;
      for (const p of parts) {
        rv = (rv as Record<string, unknown>)?.[p];
        ev = (ev as Record<string, unknown>)?.[p];
      }
      expect(typeof rv, `ru:${key}`).toBe('string');
      expect(typeof ev, `en:${key}`).toBe('string');
      expect((rv as string).trim().length, `ru:${key} empty`).toBeGreaterThan(0);
      expect((ev as string).trim().length, `en:${key} empty`).toBeGreaterThan(0);
    }
  });
});

describe('formatMessage', () => {
  it('interpolates simple params', () => {
    expect(formatMessage('en', 'Hello {name}', { name: 'World' })).toBe('Hello World');
  });

  it('handles russian plural few/many/one', () => {
    const tpl = '{count, plural, one {# задача} few {# задачи} many {# задач} other {# задач}}';
    expect(formatMessage('ru', tpl, { count: 1 })).toBe('1 задача');
    expect(formatMessage('ru', tpl, { count: 2 })).toBe('2 задачи');
    expect(formatMessage('ru', tpl, { count: 5 })).toBe('5 задач');
    expect(formatMessage('ru', tpl, { count: 21 })).toBe('21 задача');
  });
});
