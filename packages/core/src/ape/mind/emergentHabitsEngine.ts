import crypto from 'node:crypto';

export type EmergentHabitKind = 'saturated_topic' | 'inside_joke' | 'attitude_shift';

export interface EmergentHabitRecord {
  id: string;
  kind: EmergentHabitKind;
  key: string;
  strength: number;
  useCount: number;
  lastUsedAt: string;
  createdAt: string;
}

const STOP = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'you',
  'your',
  'just',
  'like',
  'about',
  'what',
  'have',
  'from',
  'they',
  'been',
  'will',
  'would',
  'there',
  'here',
  'yeah',
  'okay',
  'hello',
  'hey',
  'hi',
  'good',
  'well',
  'know',
  'want',
  'think',
  'need',
  'really',
  'right',
  'going',
]);

function extractTopicKey(text: string): string | null {
  const words = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP.has(w));
  if (words.length === 0) return null;
  words.sort((a, b) => b.length - a.length);
  return words[0]!;
}

export class EmergentHabitsEngine {
  private readonly db?: any;
  private habits: Map<string, EmergentHabitRecord> = new Map();

  constructor(options?: { db?: any }) {
    this.db = options?.db;
    this.initSchema();
    this.load();
  }

  private mapKey(kind: EmergentHabitKind, key: string): string {
    return `${kind}:${key.toLowerCase()}`;
  }

  private initSchema(): void {
    if (!this.db || typeof this.db.exec !== 'function') return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_emergent_habits (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('saturated_topic', 'inside_joke', 'attitude_shift')),
        key TEXT NOT NULL,
        strength REAL NOT NULL DEFAULT 0.5,
        use_count INTEGER NOT NULL DEFAULT 1,
        last_used_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        UNIQUE(kind, key)
      );
    `);
  }

  private load(): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      const rows = this.db
        .prepare(
          `SELECT id, kind, key, strength, use_count, last_used_at, created_at FROM arle_emergent_habits`,
        )
        .all();
      for (const r of rows || []) {
        const rec: EmergentHabitRecord = {
          id: r.id,
          kind: r.kind as EmergentHabitKind,
          key: r.key,
          strength: Number(r.strength) || 0.5,
          useCount: Number(r.use_count) || 1,
          lastUsedAt: r.last_used_at,
          createdAt: r.created_at,
        };
        this.habits.set(this.mapKey(rec.kind, rec.key), rec);
      }
    } catch {
      // Non-fatal
    }
  }

  private persist(rec: EmergentHabitRecord): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO arle_emergent_habits (id, kind, key, strength, use_count, last_used_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(kind, key) DO UPDATE SET
             strength = excluded.strength,
             use_count = excluded.use_count,
             last_used_at = excluded.last_used_at`,
        )
        .run(rec.id, rec.kind, rec.key, rec.strength, rec.useCount, rec.lastUsedAt, rec.createdAt);
    } catch {
      // Non-fatal
    }
  }

  private remove(rec: EmergentHabitRecord): void {
    this.habits.delete(this.mapKey(rec.kind, rec.key));
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db.prepare(`DELETE FROM arle_emergent_habits WHERE id = ?`).run(rec.id);
    } catch {
      // Non-fatal
    }
  }

  public observeTopic(
    userMessage: string,
    nowIso = new Date().toISOString(),
  ): EmergentHabitRecord | null {
    const key = extractTopicKey(userMessage);
    if (!key) return null;
    const mk = this.mapKey('saturated_topic', key);
    const existing = this.habits.get(mk);
    if (existing) {
      existing.useCount += 1;
      existing.strength = Math.min(1, Math.round((existing.strength + 0.14) * 1000) / 1000);
      existing.lastUsedAt = nowIso;
      this.persist(existing);
      return { ...existing };
    }
    const rec: EmergentHabitRecord = {
      id: `hab_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'saturated_topic',
      key,
      strength: 0.2,
      useCount: 1,
      lastUsedAt: nowIso,
      createdAt: nowIso,
    };
    this.habits.set(mk, rec);
    this.persist(rec);
    return { ...rec };
  }

  public recordInsideJoke(key: string, nowIso = new Date().toISOString()): EmergentHabitRecord {
    const clean = key.trim().toLowerCase().slice(0, 64);
    const mk = this.mapKey('inside_joke', clean);
    const existing = this.habits.get(mk);
    if (existing) {
      existing.useCount += 1;
      existing.strength = Math.min(1, Math.round((existing.strength + 0.18) * 1000) / 1000);
      existing.lastUsedAt = nowIso;
      this.persist(existing);
      return { ...existing };
    }
    const rec: EmergentHabitRecord = {
      id: `hab_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'inside_joke',
      key: clean,
      strength: 0.55,
      useCount: 1,
      lastUsedAt: nowIso,
      createdAt: nowIso,
    };
    this.habits.set(mk, rec);
    this.persist(rec);
    return { ...rec };
  }

  public recordAttitudeShift(
    key: string,
    strength = 0.65,
    nowIso = new Date().toISOString(),
  ): EmergentHabitRecord {
    const clean = key.trim().toLowerCase().slice(0, 80);
    const mk = this.mapKey('attitude_shift', clean);
    const existing = this.habits.get(mk);
    if (existing) {
      existing.useCount += 1;
      existing.strength = Math.max(0.1, Math.min(1, strength));
      existing.lastUsedAt = nowIso;
      this.persist(existing);
      return { ...existing };
    }
    const rec: EmergentHabitRecord = {
      id: `hab_${crypto.randomUUID().slice(0, 8)}`,
      kind: 'attitude_shift',
      key: clean,
      strength: Math.max(0.1, Math.min(1, strength)),
      useCount: 1,
      lastUsedAt: nowIso,
      createdAt: nowIso,
    };
    this.habits.set(mk, rec);
    this.persist(rec);
    return { ...rec };
  }

  /** Decays unused habits/inside jokes so old gimmicks organically fade out. */
  public applyTimeDecay(elapsedHours: number): void {
    if (elapsedHours <= 0) return;
    for (const rec of Array.from(this.habits.values())) {
      const rate =
        rec.kind === 'inside_joke' ? 0.015 : rec.kind === 'saturated_topic' ? 0.03 : 0.005;
      rec.strength = Math.round((rec.strength - rate * elapsedHours) * 1000) / 1000;
      if (rec.strength < 0.12) {
        this.remove(rec);
      } else {
        this.persist(rec);
      }
    }
  }

  public getSaturatedTopics(minStrength = 0.65): EmergentHabitRecord[] {
    return Array.from(this.habits.values())
      .filter((h) => h.kind === 'saturated_topic' && h.strength >= minStrength)
      .sort((a, b) => b.strength - a.strength)
      .map((h) => ({ ...h }));
  }

  public getActiveInsideJokes(minStrength = 0.35): EmergentHabitRecord[] {
    return Array.from(this.habits.values())
      .filter((h) => h.kind === 'inside_joke' && h.strength >= minStrength)
      .sort((a, b) => b.strength - a.strength)
      .map((h) => ({ ...h }));
  }

  public listAll(): EmergentHabitRecord[] {
    return Array.from(this.habits.values()).map((h) => ({ ...h }));
  }
}
