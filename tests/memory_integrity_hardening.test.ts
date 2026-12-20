import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseService, MigrationRunner } from '@arletex/database';
import { afterEach, describe, expect, it } from 'vitest';
import { MemoryIntegrityGuard } from '../apps/desktop/src/backend/services/memoryIntegrityGuard.js';

const tempDirs: string[] = [];

function setupTempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arle_guard_test_'));
  const mirrorDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arle_guard_mirror_'));
  tempDirs.push(dir, mirrorDir);

  const dbService = new DatabaseService(path.join(dir, 'arletex.sqlite'));
  const db = dbService.connect({ recoverCorruptFile: true });
  new MigrationRunner(db).run();

  const insert = db.prepare(
    `INSERT INTO memories (id, type, content, confidence, importance, timestamp, is_deleted, created_at, updated_at)
     VALUES (?, 'episodic', ?, 1.0, 0.8, ?, 0, ?, ?)`,
  );
  const now = new Date().toISOString();
  for (let i = 1; i <= 5; i++) {
    insert.run(`mem_${i}`, `Verified continuity memory #${i}`, now, now, now);
  }

  return { db, dir, mirrorDir };
}

afterEach(() => {
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('MemoryIntegrityGuard (Prevention + Cryptographic Versioned Vault)', () => {
  it('prevents unauthorized DELETE FROM memories at the SQLite engine level', () => {
    const { db, dir, mirrorDir } = setupTempDb();
    const guard = new MemoryIntegrityGuard(db, dir, mirrorDir);
    const receipt = guard.engageMechanicalDefense('Threat test');
    expect(receipt.preventionTriggerActive).toBe(true);
    expect(receipt.sha256).toHaveLength(64);

    // Attempt unauthorized wipe -> MUST throw SQLITE_ABORT before deleting any row
    expect(() => db.prepare('DELETE FROM memories').run()).toThrow(/ARLETEX_MEMORY_PROTECTION/);

    const count = (db.prepare('SELECT COUNT(*) AS cnt FROM memories').get() as { cnt: number }).cnt;
    expect(count).toBe(5);
    db.close();
  });

  it('rejects tampered local snapshots and restores atomically from verified independent mirror', () => {
    const { db, dir, mirrorDir } = setupTempDb();
    const guard = new MemoryIntegrityGuard(db, dir, mirrorDir);
    const receipt = guard.engageMechanicalDefense('Snapshot before tamper');

    // Tamper with the local snapshot file (corrupt its content without matching SHA-256)
    fs.chmodSync(receipt.vaultPath, 0o644);
    const parsed = JSON.parse(fs.readFileSync(receipt.vaultPath, 'utf-8'));
    parsed.memories = [];
    fs.writeFileSync(receipt.vaultPath, JSON.stringify(parsed), 'utf-8');

    // Simulate privileged external attacker dropping trigger and deleting all rows
    db.exec('DROP TRIGGER IF EXISTS prevent_unauthorized_memory_delete;');
    db.prepare('DELETE FROM memories').run();
    expect((db.prepare('SELECT COUNT(*) AS cnt FROM memories').get() as { cnt: number }).cnt).toBe(
      0,
    );

    // Guard rejects tampered local snapshot and atomically restores from verified mirror
    const res = guard.verifyAndRestoreIfWiped();
    expect(res.wipeDetected).toBe(true);
    expect(res.restoredMemoriesCount).toBe(5);
    expect(res.currentMemoriesCount).toBe(5);
    db.close();
  });

  it('allows destructive maintenance only with explicit authorization and re-arms afterward', () => {
    const { db, dir, mirrorDir } = setupTempDb();
    const guard = new MemoryIntegrityGuard(db, dir, mirrorDir);

    const token = guard.authorizeDestructiveOperation('approved_test_cleanup');
    expect(token).toMatch(/^auth_/);
    db.prepare('DELETE FROM memories WHERE id = ?').run('mem_1');
    expect((db.prepare('SELECT COUNT(*) AS cnt FROM memories').get() as { cnt: number }).cnt).toBe(
      4,
    );

    guard.revokeDestructiveAuthorization();
    expect(() => db.prepare('DELETE FROM memories').run()).toThrow(/ARLETEX_MEMORY_PROTECTION/);
    db.close();
  });
});
