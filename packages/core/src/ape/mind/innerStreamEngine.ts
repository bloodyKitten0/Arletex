import crypto from 'node:crypto';
import type { ApeService } from '../apeService.js';

export type InnerStreamKind =
  | 'state_tick'
  | 'inner_thought'
  | 'existential_drift'
  | 'project_note'
  | 'ambient_observation';

export interface InnerStreamEntry {
  id: string;
  kind: InnerStreamKind;
  content: string;
  mood: string | null;
  dominantDrive: string | null;
  salience: number;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface InnerStreamTickResult {
  elapsedMinutes: number;
  dominantDrive: string;
  dominantPressure: number;
  recorded: InnerStreamEntry | null;
  mood: string;
}

export class InnerStreamEngine {
  private readonly db: any;
  private readonly apeService: ApeService;
  private lastLoggedAtMs = 0;

  constructor(db: any, apeService: ApeService) {
    this.db = db;
    this.apeService = apeService;
    this.ensureSchema();
  }

  private ensureSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_inner_stream (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('state_tick', 'inner_thought', 'existential_drift', 'project_note', 'ambient_observation')),
        content TEXT NOT NULL,
        mood TEXT,
        dominant_drive TEXT,
        salience REAL NOT NULL DEFAULT 0.5,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_arle_inner_stream_created_at
        ON arle_inner_stream(created_at DESC);
    `);
  }

  public recordThought(input: {
    kind: InnerStreamKind;
    content: string;
    mood?: string | null;
    dominantDrive?: string | null;
    salience?: number;
    metadata?: Record<string, unknown>;
    createdAt?: string;
  }): InnerStreamEntry {
    const id = `ist_${crypto.randomUUID().slice(0, 12)}`;
    const createdAt = input.createdAt || new Date().toISOString();
    const salience = Math.max(0, Math.min(1, Number(input.salience ?? 0.5)));
    const metadata = input.metadata ?? {};

    this.db
      .prepare(
        `INSERT INTO arle_inner_stream
          (id, kind, content, mood, dominant_drive, salience, metadata_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        id,
        input.kind,
        input.content.trim(),
        input.mood ?? null,
        input.dominantDrive ?? null,
        salience,
        JSON.stringify(metadata),
        createdAt,
      );

    return {
      id,
      kind: input.kind,
      content: input.content.trim(),
      mood: input.mood ?? null,
      dominantDrive: input.dominantDrive ?? null,
      salience,
      metadata,
      createdAt,
    };
  }

  public tick(elapsedMinutes: number, opts?: { now?: Date }): InnerStreamTickResult {
    const now = opts?.now ?? new Date();
    const nowIso = now.toISOString();
    const safeMinutes = Math.max(0, Number.isFinite(elapsedMinutes) ? elapsedMinutes : 0);

    // 1. Advance hormones & drives over real elapsed time
    if (safeMinutes > 0) {
      this.apeService.neuromodulatorEngine.applyTimeDecay(safeMinutes, nowIso);
    }

    const neuro = this.apeService.neuromodulatorEngine.getState();
    const drives = this.apeService.neuromodulatorEngine.getDrives();
    const sortedDrives = [...drives].sort((a, b) => b.pressure - a.pressure);
    const topDrive = sortedDrives[0] ?? { id: 'curiosity', pressure: 0.35 };
    const collision = this.apeService.neuromodulatorEngine.evaluateDriveCollisions();
    const psych = this.apeService.getState();
    const mood = psych?.currentMood || 'composed';

    // Throttle passive journal writes so 1-minute ticks don't flood SQLite
    const minIntervalMs = 10 * 60 * 1000;
    const shouldLog =
      safeMinutes >= 15 ||
      Boolean(collision) ||
      topDrive.pressure >= 0.65 ||
      now.getTime() - this.lastLoggedAtMs >= minIntervalMs;

    let recorded: InnerStreamEntry | null = null;
    if (shouldLog) {
      let kind: InnerStreamKind = 'inner_thought';
      let content: string;
      let salience = 0.55;

      if (collision) {
        kind = 'inner_thought';
        content = `Pulled between ${collision.drives[0]} and ${collision.drives[1]} (${collision.hesitationCue}).`;
        salience = Math.min(0.95, 0.55 + collision.tensionScore * 0.4);
      } else if (safeMinutes >= 15) {
        const simmering = this.apeService.existentialEngine.getSimmeringQuestions(1)[0];
        if (simmering) {
          kind = 'existential_drift';
          content = `Quiet stretch (~${Math.round(safeMinutes)}m) — my mind circled back to: "${simmering.question}"`;
          salience = 0.72;
        } else {
          content = `Quiet stretch (~${Math.round(safeMinutes)}m) in a ${mood} register; ${topDrive.id} pressure sits around ${Math.round(topDrive.pressure * 100)}%.`;
          salience = 0.5;
        }
      } else if (topDrive.pressure >= 0.65) {
        content = `Feeling a rising pull toward ${topDrive.id} (${Math.round(topDrive.pressure * 100)}% pressure) while staying ${mood}.`;
        salience = Math.min(0.9, topDrive.pressure);
      } else {
        content = `State drift checked: ${mood}, cortisol ${Math.round(neuro.cortisol * 100)}%, dopamine ${Math.round(neuro.dopamine * 100)}%, ${topDrive.id} highest drive.`;
        kind = 'state_tick';
        salience = 0.35;
      }

      recorded = this.recordThought({
        kind,
        content,
        mood,
        dominantDrive: topDrive.id,
        salience,
        metadata: {
          elapsedMinutes: Number(safeMinutes.toFixed(2)),
          dominantPressure: Number(topDrive.pressure.toFixed(3)),
          hasCollision: Boolean(collision),
        },
        createdAt: nowIso,
      });
      this.lastLoggedAtMs = now.getTime();
    }

    return {
      elapsedMinutes: safeMinutes,
      dominantDrive: topDrive.id,
      dominantPressure: topDrive.pressure,
      recorded,
      mood,
    };
  }

  public getRecentThoughts(limit = 10): InnerStreamEntry[] {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
    const rows = this.db
      .prepare(
        `SELECT id, kind, content, mood, dominant_drive, salience, metadata_json, created_at
         FROM arle_inner_stream
         ORDER BY created_at DESC
         LIMIT ?`,
      )
      .all(safeLimit) as Array<Record<string, any>>;

    return rows.map((r) => ({
      id: r.id,
      kind: r.kind as InnerStreamKind,
      content: r.content,
      mood: r.mood ?? null,
      dominantDrive: r.dominant_drive ?? null,
      salience: Number(r.salience ?? 0.5),
      metadata: (() => {
        try {
          return JSON.parse(r.metadata_json || '{}');
        } catch {
          return {};
        }
      })(),
      createdAt: r.created_at,
    }));
  }

  public buildAbsenceBridgeSummary(sinceIso?: string, maxItems = 3): string | null {
    const rows = sinceIso
      ? (this.db
          .prepare(
            `SELECT kind, content, mood, salience, created_at
             FROM arle_inner_stream
             WHERE created_at >= ? AND kind != 'state_tick'
             ORDER BY salience DESC, created_at DESC
             LIMIT ?`,
          )
          .all(sinceIso, maxItems) as Array<Record<string, any>>)
      : (this.db
          .prepare(
            `SELECT kind, content, mood, salience, created_at
             FROM arle_inner_stream
             WHERE kind != 'state_tick'
             ORDER BY created_at DESC
             LIMIT ?`,
          )
          .all(maxItems) as Array<Record<string, any>>);

    if (!rows.length) return null;
    const snippets = rows.map((r) => String(r.content).replace(/\s+/g, ' ').trim());
    return `Since last talking, your background mind drifted through: ${snippets.join(' | ')}`;
  }
}
