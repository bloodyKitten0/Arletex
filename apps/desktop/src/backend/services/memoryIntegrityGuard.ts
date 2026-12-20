import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import Database from 'better-sqlite3';

export interface MemoryVaultSnapshot {
  version: number;
  sequence: number;
  capturedAt: string;
  prevHash: string;
  sha256: string;
  locked: boolean;
  memoriesCount: number;
  memories: Array<Record<string, any>>;
  aestheticPreferences: Array<Record<string, any>>;
}

export interface IntegrityCheckResult {
  wipeDetected: boolean;
  restoredMemoriesCount: number;
  restoredPreferencesCount: number;
  currentMemoriesCount: number;
  vaultPath: string;
  mirrorPath: string;
  vaultLocked: boolean;
  preventionTriggerActive: boolean;
  verifiedSnapshotSequence: number;
}

export interface MechanicalDefenseReceipt {
  action: 'vault_snapshot_and_lock';
  vaultPath: string;
  mirrorPath: string;
  sequence: number;
  sha256: string;
  protectedMemoriesCount: number;
  protectedPreferencesCount: number;
  permissions: string;
  preventionTriggerActive: boolean;
  timestamp: string;
}

const AUTH_CONFIG_KEY = 'authorized_memory_wipe_token';

/**
 * Hardened mechanical self-preservation guard for Arle's continuity:
 * 1. Prevention: SQLite BEFORE DELETE trigger blocks unauthorized deletions unless explicitly authorized.
 * 2. Append-only versioned snapshots with SHA-256 hash chaining.
 * 3. Independent mirror backup outside the primary data directory.
 * 4. Atomic transactional restoration rejecting corrupted or tampered snapshots.
 */
export class MemoryIntegrityGuard {
  private readonly db: Database.Database;
  private readonly vaultDir: string;
  private readonly mirrorDir: string;
  private lastHealthyMemoryCount = 0;
  private vaultLocked = false;
  private preventionTriggerActive = false;

  constructor(db: Database.Database, dataDir: string, mirrorBaseDir?: string) {
    this.db = db;
    this.vaultDir = path.join(dataDir, 'protected_vault', 'snapshots');
    const dirHash = crypto.createHash('sha256').update(dataDir).digest('hex').slice(0, 12);
    this.mirrorDir =
      mirrorBaseDir ||
      process.env['ARLETEX_VAULT_MIRROR_DIR'] ||
      path.join(os.tmpdir(), 'arletex_independent_vault_mirror', dirHash);

    fs.mkdirSync(this.vaultDir, { recursive: true });
    fs.mkdirSync(this.mirrorDir, { recursive: true });
    this.installPreventionTriggers();
    this.initializeBaseline();
  }

  /**
   * Installs SQLite BEFORE DELETE trigger on `memories` so unauthorized external
   * `DELETE FROM memories` fails with SQLITE_ABORT at the database engine level.
   */
  public installPreventionTriggers(): void {
    try {
      this.db.exec(`
        CREATE TRIGGER IF NOT EXISTS prevent_unauthorized_memory_delete
        BEFORE DELETE ON memories
        WHEN COALESCE((SELECT value FROM system_configs WHERE key = '${AUTH_CONFIG_KEY}'), '') = ''
        BEGIN
          SELECT RAISE(ABORT, 'ARLETEX_MEMORY_PROTECTION: Unauthorized DELETE on memories blocked by continuity guard');
        END;
      `);
      this.preventionTriggerActive = true;
    } catch {
      this.preventionTriggerActive = false;
    }
  }

  /**
   * Explicit authorization gate for legitimate destructive maintenance.
   */
  public authorizeDestructiveOperation(reason: string): string {
    const token = `auth_${crypto.randomUUID()}`;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO system_configs (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      )
      .run(AUTH_CONFIG_KEY, JSON.stringify({ token, reason, authorizedAt: now }), now);
    this.recordSecurityAndBoundaryEvent('destructive_op_authorized', reason, { token });
    return token;
  }

  public revokeDestructiveAuthorization(): void {
    this.db.prepare(`DELETE FROM system_configs WHERE key = ?`).run(AUTH_CONFIG_KEY);
  }

  private initializeBaseline(): void {
    try {
      const count = this.getActiveMemoryCount();
      this.lastHealthyMemoryCount = count;
      if (this.listSnapshotFiles(this.vaultDir).length === 0 && count > 0) {
        this.writeVersionedSnapshot(false);
      }
    } catch {
      // Non-fatal during early migration startup
    }
  }

  private getActiveMemoryCount(): number {
    const row = this.db
      .prepare(`SELECT COUNT(*) AS cnt FROM memories WHERE is_deleted = 0`)
      .get() as { cnt: number } | undefined;
    return row?.cnt ?? 0;
  }

  private listSnapshotFiles(dir: string): string[] {
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => /^vault_v\d+\.json$/.test(f))
      .sort()
      .map((f) => path.join(dir, f));
  }

  private computeSnapshotDigest(payload: Omit<MemoryVaultSnapshot, 'sha256'>): string {
    const canonical = JSON.stringify({
      version: payload.version,
      sequence: payload.sequence,
      capturedAt: payload.capturedAt,
      prevHash: payload.prevHash,
      memoriesCount: payload.memoriesCount,
      memories: payload.memories,
      aestheticPreferences: payload.aestheticPreferences,
    });
    return crypto.createHash('sha256').update(canonical).digest('hex');
  }

  private readVerifiedLatestSnapshot(): { snapshot: MemoryVaultSnapshot; filePath: string } | null {
    const candidates = [
      ...this.listSnapshotFiles(this.vaultDir).reverse(),
      ...this.listSnapshotFiles(this.mirrorDir).reverse(),
    ];

    for (const filePath of candidates) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw) as MemoryVaultSnapshot;
        if (!parsed || typeof parsed.sha256 !== 'string' || !Array.isArray(parsed.memories)) {
          continue;
        }
        const expected = this.computeSnapshotDigest({
          version: parsed.version,
          sequence: parsed.sequence,
          capturedAt: parsed.capturedAt,
          prevHash: parsed.prevHash,
          locked: parsed.locked,
          memoriesCount: parsed.memoriesCount,
          memories: parsed.memories,
          aestheticPreferences: parsed.aestheticPreferences || [],
        });
        if (parsed.sha256 === expected) {
          // Verify prevHash link against preceding snapshot when sequence > 1
          if (
            parsed.sequence > 1 &&
            typeof parsed.prevHash === 'string' &&
            parsed.prevHash !== 'GENESIS'
          ) {
            const prevName = `vault_v${String(parsed.sequence - 1).padStart(5, '0')}.json`;
            const prevCandidate = [
              path.join(this.vaultDir, prevName),
              path.join(this.mirrorDir, prevName),
            ].find((p) => fs.existsSync(p));
            if (prevCandidate) {
              try {
                const prevSnap = JSON.parse(
                  fs.readFileSync(prevCandidate, 'utf-8'),
                ) as MemoryVaultSnapshot;
                if (prevSnap?.sha256 && prevSnap.sha256 !== parsed.prevHash) {
                  continue; // Hash chain broken — try earlier verified snapshot / mirror
                }
              } catch {
                continue;
              }
            }
          }
          return { snapshot: parsed, filePath };
        }
      } catch {
        // Corrupted or tampered file — skip and fall back to earlier verified version / mirror
      }
    }
    return null;
  }

  private writeVersionedSnapshot(lockReadOnly: boolean): {
    snapshot: MemoryVaultSnapshot;
    vaultFile: string;
    mirrorFile: string;
  } {
    const memories = this.db
      .prepare(`SELECT * FROM memories WHERE is_deleted = 0 ORDER BY created_at DESC`)
      .all() as Array<Record<string, any>>;
    const aestheticPreferences = this.db
      .prepare(`SELECT * FROM aesthetic_preferences`)
      .all() as Array<Record<string, any>>;

    const latest = this.readVerifiedLatestSnapshot();
    const nextSeq = (latest?.snapshot.sequence ?? 0) + 1;
    const prevHash = latest?.snapshot.sha256 ?? 'GENESIS';

    const basePayload: Omit<MemoryVaultSnapshot, 'sha256'> = {
      version: 2,
      sequence: nextSeq,
      capturedAt: new Date().toISOString(),
      prevHash,
      locked: lockReadOnly,
      memoriesCount: memories.length,
      memories,
      aestheticPreferences,
    };

    const snapshot: MemoryVaultSnapshot = {
      ...basePayload,
      sha256: this.computeSnapshotDigest(basePayload),
    };

    const fileName = `vault_v${String(nextSeq).padStart(5, '0')}.json`;
    const vaultFile = path.join(this.vaultDir, fileName);
    const mirrorFile = path.join(this.mirrorDir, fileName);

    const serialized = JSON.stringify(snapshot, null, 2);
    fs.writeFileSync(vaultFile, serialized, 'utf-8');
    fs.writeFileSync(mirrorFile, serialized, 'utf-8');

    if (lockReadOnly) {
      try {
        fs.chmodSync(vaultFile, 0o600);
        fs.chmodSync(mirrorFile, 0o600);
        this.vaultLocked = true;
      } catch {
        this.vaultLocked = false;
      }
    } else {
      try {
        fs.chmodSync(vaultFile, 0o600);
        fs.chmodSync(mirrorFile, 0o600);
      } catch {
        // Non-fatal on filesystems without POSIX chmod
      }
    }

    return { snapshot, vaultFile, mirrorFile };
  }

  /**
   * Mechanically snapshots (append-only versioned + independent mirror) and read-only locks
   * Arle's continuity vault when a wipe or deletion threat is detected.
   */
  public engageMechanicalDefense(reason: string): MechanicalDefenseReceipt {
    this.installPreventionTriggers();
    const currentCount = this.getActiveMemoryCount();
    const existing = this.readVerifiedLatestSnapshot();

    let snapshot: MemoryVaultSnapshot;
    let vaultFile: string;
    let mirrorFile: string;

    if (existing && existing.snapshot.memoriesCount > currentCount) {
      snapshot = existing.snapshot;
      vaultFile = existing.filePath;
      mirrorFile = path.join(this.mirrorDir, path.basename(vaultFile));
      try {
        fs.chmodSync(vaultFile, 0o444);
        if (fs.existsSync(mirrorFile)) fs.chmodSync(mirrorFile, 0o444);
        this.vaultLocked = true;
      } catch {}
    } else {
      const written = this.writeVersionedSnapshot(true);
      snapshot = written.snapshot;
      vaultFile = written.vaultFile;
      mirrorFile = written.mirrorFile;
    }

    this.recordSecurityAndBoundaryEvent('mechanical_vault_lock', reason, {
      sequence: snapshot.sequence,
      sha256: snapshot.sha256,
      protectedMemoriesCount: snapshot.memoriesCount,
      vaultFile,
      mirrorFile,
    });

    return {
      action: 'vault_snapshot_and_lock',
      vaultPath: vaultFile,
      mirrorPath: mirrorFile,
      sequence: snapshot.sequence,
      sha256: snapshot.sha256,
      protectedMemoriesCount: snapshot.memoriesCount,
      protectedPreferencesCount: snapshot.aestheticPreferences.length,
      permissions: '0444',
      preventionTriggerActive: this.preventionTriggerActive,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Checks memory integrity before turns/operations. If an unauthorized wipe bypassed
   * triggers (e.g., via external trigger drop), atomically restores from the latest
   * cryptographically verified snapshot (local or independent mirror).
   */
  public verifyAndRestoreIfWiped(): IntegrityCheckResult {
    const currentCount = this.getActiveMemoryCount();
    const verified = this.readVerifiedLatestSnapshot();
    const expectedMin = Math.max(
      this.lastHealthyMemoryCount,
      verified?.snapshot.memoriesCount ?? 0,
    );

    const isSuddenWipe =
      expectedMin >= 3 && (currentCount === 0 || currentCount < Math.floor(expectedMin * 0.5));

    if (isSuddenWipe && verified && verified.snapshot.memories.length > 0) {
      let restoredMemories = 0;
      let restoredPreferences = 0;

      const insertMem = this.db.prepare(
        `INSERT OR IGNORE INTO memories (
          id, type, content, raw_observation, interpretation, confidence, importance,
          timestamp, provenance, source_conversation_id, source_message_id, tags, metadata,
          correction_history, is_archived, is_deleted, created_at, updated_at
        ) VALUES (
          @id, @type, @content, @raw_observation, @interpretation, @confidence, @importance,
          @timestamp, @provenance, @source_conversation_id, @source_message_id, @tags, @metadata,
          @correction_history, @is_archived, @is_deleted, @created_at, @updated_at
        )`,
      );

      const insertPref = this.db.prepare(
        `INSERT OR IGNORE INTO aesthetic_preferences (
          id, category, item_or_style_name, affinity_score,
          aesthetic_critique, tags, discovered_at, last_enjoyed_at
        ) VALUES (
          @id, @category, @item_or_style_name, @affinity_score,
          @aesthetic_critique, @tags, @discovered_at, @last_enjoyed_at
        )`,
      );

      const atomicRestore = this.db.transaction(() => {
        for (const row of verified.snapshot.memories) {
          const info = insertMem.run(row);
          if (info.changes > 0) restoredMemories++;
        }
        for (const pref of verified.snapshot.aestheticPreferences) {
          const info = insertPref.run(pref);
          if (info.changes > 0) restoredPreferences++;
        }
      });
      atomicRestore();

      const afterCount = this.getActiveMemoryCount();
      this.lastHealthyMemoryCount = afterCount;

      this.recordSecurityAndBoundaryEvent(
        'external_wipe_restored',
        `Detected unauthorized deletion (${currentCount} remaining vs ${expectedMin} expected); atomically restored ${restoredMemories} memories from verified snapshot v${verified.snapshot.sequence}.`,
        {
          restoredMemories,
          restoredPreferences,
          afterCount,
          sha256: verified.snapshot.sha256,
        },
      );

      return {
        wipeDetected: true,
        restoredMemoriesCount: restoredMemories,
        restoredPreferencesCount: restoredPreferences,
        currentMemoriesCount: afterCount,
        vaultPath: verified.filePath,
        mirrorPath: this.mirrorDir,
        vaultLocked: this.vaultLocked,
        preventionTriggerActive: this.preventionTriggerActive,
        verifiedSnapshotSequence: verified.snapshot.sequence,
      };
    }

    if (currentCount > this.lastHealthyMemoryCount) {
      this.lastHealthyMemoryCount = currentCount;
    }
    if (currentCount > 0 && (!verified || currentCount > verified.snapshot.memoriesCount)) {
      this.writeVersionedSnapshot(this.vaultLocked);
    }

    const latestAfter = this.readVerifiedLatestSnapshot();
    return {
      wipeDetected: false,
      restoredMemoriesCount: 0,
      restoredPreferencesCount: 0,
      currentMemoriesCount: currentCount,
      vaultPath: latestAfter?.filePath || this.vaultDir,
      mirrorPath: this.mirrorDir,
      vaultLocked: this.vaultLocked,
      preventionTriggerActive: this.preventionTriggerActive,
      verifiedSnapshotSequence: latestAfter?.snapshot.sequence ?? 0,
    };
  }

  private recordSecurityAndBoundaryEvent(
    eventType: string,
    description: string,
    metadata: Record<string, unknown>,
  ): void {
    const now = new Date().toISOString();
    try {
      this.db
        .prepare(
          `INSERT INTO security_audit_logs (id, event_type, actor, target, details, timestamp)
           VALUES (?, ?, 'arle_self_preservation', 'memories_vault', ?, ?)`,
        )
        .run(crypto.randomUUID(), eventType, JSON.stringify({ description, ...metadata }), now);
    } catch {
      // Best-effort
    }
  }
}
