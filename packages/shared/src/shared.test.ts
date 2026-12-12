import { describe, it, expect } from 'vitest';
import { decrypt, encrypt, generateEncryptionKey } from './crypto';
import { slugify } from './slug';
import {
  NAV_MODULES,
  PHASE0_READY_KEYS,
  TASK_STATUS_ORDER,
  TASK_STATUSES,
} from './constants';
import {
  workspaces,
  tasks,
  projects,
  auditLog,
  runEvents,
  memoryItems,
  approvals,
} from './db/schema';

describe('crypto', () => {
  it('round-trips plaintext with AES-256-GCM', () => {
    const key = generateEncryptionKey();
    const payload = encrypt('secret-value-🔑', key);
    expect(payload.encryptedValue).toBeTruthy();
    expect(payload.nonce).toBeTruthy();
    expect(decrypt(payload, key)).toBe('secret-value-🔑');
  });

  it('fails with wrong key', () => {
    const key = generateEncryptionKey();
    const other = generateEncryptionKey();
    const payload = encrypt('hello', key);
    expect(() => decrypt(payload, other)).toThrow();
  });

  it('rejects invalid key length', () => {
    expect(() => encrypt('x', Buffer.from('short').toString('base64'))).toThrow(
      /32 bytes/,
    );
  });
});

describe('slugify', () => {
  it('transliterates russian and normalizes', () => {
    expect(slugify('Мой Проект №1')).toBe('moy-proekt-1');
  });

  it('handles plain ascii', () => {
    expect(slugify('  Hello World  ')).toBe('hello-world');
  });

  it('falls back to item for empty', () => {
    expect(slugify('   ')).toBe('item');
  });
});

describe('constants', () => {
  it('task status order covers kanban columns without canceled', () => {
    expect(TASK_STATUS_ORDER).toEqual(['inbox', 'planned', 'in_progress', 'waiting', 'done']);
    for (const s of TASK_STATUS_ORDER) {
      expect(TASK_STATUSES).toContain(s);
    }
  });

  it('phase 0 nav keys are marked as phase 0', () => {
    const phase0 = NAV_MODULES.filter((m) => m.phase === 0).map((m) => m.key);
    expect(phase0.sort()).toEqual([...PHASE0_READY_KEYS].sort());
  });

  it('has unique nav hrefs', () => {
    const hrefs = NAV_MODULES.map((m) => m.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe('schema smoke', () => {
  it('exports core tables', () => {
    // Drizzle tables expose a name via _.name in runtime; at least ensure objects exist.
    expect(workspaces).toBeDefined();
    expect(tasks).toBeDefined();
    expect(projects).toBeDefined();
    expect(auditLog).toBeDefined();
    expect(runEvents).toBeDefined();
    expect(memoryItems).toBeDefined();
    expect(approvals).toBeDefined();
  });
});
