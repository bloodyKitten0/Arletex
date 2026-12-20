import crypto from 'node:crypto';

export type OpenLoopKind =
  | 'existential_question'
  | 'user_promise'
  | 'lingering_friction'
  | 'independent_curiosity'
  | 'ongoing_project';

export type OpenLoopStatus = 'active' | 'resolved' | 'faded';

export interface OpenLoopRecord {
  id: string;
  kind: OpenLoopKind;
  summary: string;
  priority: number;
  decayRatePerHour: number;
  status: OpenLoopStatus;
  sourceContext: string | null;
  createdAt: string;
  lastTouchedAt: string;
  expiresAt: string | null;
}

export type EngagementMode = 'engage_full' | 'brief_and_pivot' | 'preoccupied_partial';

export interface EngagementDecision {
  mode: EngagementMode;
  topLoop: OpenLoopRecord | null;
  directive: string;
}

const MAX_ACTIVE_LOOPS = 5;
const MIN_PRIORITY_ACTIVE = 0.15;

const USER_PROMISE_RE =
  /\b(?:i'll|i\s+will|gonna|going\s+to|let\s+me)\s+(?:check|show|fix|send|bring|come\s+back|build|finish|look\s+into|test|update|tell\s+you)\b[^.!?]{0,80}/i;

export class OpenLoopAgendaEngine {
  private readonly db?: any;
  private loops: Map<string, OpenLoopRecord> = new Map();

  constructor(options?: { db?: any }) {
    this.db = options?.db;
    this.initSchema();
    this.load();
  }

  private initSchema(): void {
    if (!this.db || typeof this.db.exec !== 'function') return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_open_loops (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('existential_question', 'user_promise', 'lingering_friction', 'independent_curiosity', 'ongoing_project')),
        summary TEXT NOT NULL,
        priority REAL NOT NULL DEFAULT 0.55,
        decay_rate_per_hour REAL NOT NULL DEFAULT 0.025,
        status TEXT NOT NULL CHECK (status IN ('active', 'resolved', 'faded')) DEFAULT 'active',
        source_context TEXT,
        created_at TEXT NOT NULL,
        last_touched_at TEXT NOT NULL,
        expires_at TEXT
      );
      CREATE INDEX IF NOT EXISTS idx_open_loops_status ON arle_open_loops (status, priority DESC);
    `);
  }

  private load(): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      const rows = this.db
        .prepare(
          `SELECT id, kind, summary, priority, decay_rate_per_hour, status, source_context, created_at, last_touched_at, expires_at FROM arle_open_loops`,
        )
        .all();
      for (const r of rows || []) {
        this.loops.set(r.id, {
          id: r.id,
          kind: r.kind as OpenLoopKind,
          summary: r.summary,
          priority: Number(r.priority) || 0.5,
          decayRatePerHour: Number(r.decay_rate_per_hour) || 0.025,
          status: r.status as OpenLoopStatus,
          sourceContext: r.source_context || null,
          createdAt: r.created_at,
          lastTouchedAt: r.last_touched_at,
          expiresAt: r.expires_at || null,
        });
      }
    } catch {
      // Non-fatal
    }
  }

  private persist(loop: OpenLoopRecord): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO arle_open_loops (id, kind, summary, priority, decay_rate_per_hour, status, source_context, created_at, last_touched_at, expires_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             summary = excluded.summary,
             priority = excluded.priority,
             status = excluded.status,
             last_touched_at = excluded.last_touched_at,
             expires_at = excluded.expires_at`,
        )
        .run(
          loop.id,
          loop.kind,
          loop.summary,
          loop.priority,
          loop.decayRatePerHour,
          loop.status,
          loop.sourceContext,
          loop.createdAt,
          loop.lastTouchedAt,
          loop.expiresAt,
        );
    } catch {
      // Non-fatal
    }
  }

  public getActiveLoops(): OpenLoopRecord[] {
    return Array.from(this.loops.values())
      .filter((l) => l.status === 'active')
      .sort((a, b) => b.priority - a.priority)
      .slice(0, MAX_ACTIVE_LOOPS)
      .map((l) => ({ ...l }));
  }

  public addOrReinforceLoop(params: {
    kind: OpenLoopKind;
    summary: string;
    priority?: number;
    decayRatePerHour?: number;
    sourceContext?: string;
    nowIso?: string;
  }): OpenLoopRecord {
    const nowIso = params.nowIso || new Date().toISOString();
    const cleanSummary = params.summary.trim().slice(0, 160);
    const norm = cleanSummary.toLowerCase();

    for (const existing of this.loops.values()) {
      if (existing.status === 'active' && existing.summary.toLowerCase() === norm) {
        existing.priority = Math.min(1, Math.round((existing.priority + 0.14) * 1000) / 1000);
        existing.lastTouchedAt = nowIso;
        this.persist(existing);
        return { ...existing };
      }
    }

    const rec: OpenLoopRecord = {
      id: `loop_${crypto.randomUUID().slice(0, 8)}`,
      kind: params.kind,
      summary: cleanSummary,
      priority: Math.max(0.2, Math.min(1, params.priority ?? 0.62)),
      decayRatePerHour:
        params.decayRatePerHour ?? (params.kind === 'existential_question' ? 0.008 : 0.025),
      status: 'active',
      sourceContext: params.sourceContext?.slice(0, 160) ?? null,
      createdAt: nowIso,
      lastTouchedAt: nowIso,
      expiresAt: null,
    };
    this.loops.set(rec.id, rec);
    this.persist(rec);
    this.enforceCapacity();
    return { ...rec };
  }

  private enforceCapacity(): void {
    const active = Array.from(this.loops.values())
      .filter((l) => l.status === 'active')
      .sort((a, b) => b.priority - a.priority);
    if (active.length <= MAX_ACTIVE_LOOPS) return;
    for (const excess of active.slice(MAX_ACTIVE_LOOPS)) {
      excess.status = 'faded';
      this.persist(excess);
    }
  }

  public applyTimeDecay(elapsedHours: number, nowIso = new Date().toISOString()): void {
    if (elapsedHours <= 0) return;
    for (const loop of this.loops.values()) {
      if (loop.status !== 'active') continue;
      loop.priority = Math.max(
        0,
        Math.round((loop.priority - loop.decayRatePerHour * elapsedHours) * 1000) / 1000,
      );
      loop.lastTouchedAt = nowIso;
      if (loop.priority < MIN_PRIORITY_ACTIVE) {
        loop.status = 'faded';
      }
      this.persist(loop);
    }
  }

  public resolveLoop(id: string): boolean {
    const loop = this.loops.get(id);
    if (!loop) return false;
    loop.status = 'resolved';
    loop.lastTouchedAt = new Date().toISOString();
    this.persist(loop);
    return true;
  }

  public capturePromiseFromUserMessage(userMessage: string): OpenLoopRecord | null {
    const match = (userMessage || '').match(USER_PROMISE_RE);
    if (!match) return null;
    const phrase = match[0].trim();
    if (phrase.length < 8) return null;
    return this.addOrReinforceLoop({
      kind: 'user_promise',
      summary: `Proof said: "${phrase}"`,
      priority: 0.66,
      sourceContext: userMessage.slice(0, 140),
    });
  }

  /**
   * Decides whether Arle engages fully with Proof's message, answers briefly and pivots back
   * to her own unfinished thread, or responds distractedly/partially.
   */
  public decideEngagementMode(params: {
    userMessage: string;
    isZeroEffort: boolean;
    cortisol: number;
    dominantDrivePressure: number;
  }): EngagementDecision {
    const active = this.getActiveLoops();
    const topLoop = active[0] ?? null;
    if (!topLoop) {
      return {
        mode: 'engage_full',
        topLoop: null,
        directive: 'Engage directly with what Proof just said.',
      };
    }

    if (params.isZeroEffort && (topLoop.priority >= 0.58 || params.dominantDrivePressure >= 0.62)) {
      return {
        mode: 'preoccupied_partial',
        topLoop,
        directive: `Proof gave minimal effort while you're still thinking about: "${topLoop.summary}". Keep it brief or nudge back to that.`,
      };
    }

    if (
      topLoop.priority >= 0.72 &&
      params.userMessage.trim().split(/\s+/).length <= 12 &&
      (params.cortisol >= 0.45 ||
        topLoop.kind === 'lingering_friction' ||
        topLoop.kind === 'user_promise')
    ) {
      return {
        mode: 'brief_and_pivot',
        topLoop,
        directive: `Answer briefly, then pivot naturally back to your unfinished thread: "${topLoop.summary}".`,
      };
    }

    return {
      mode: 'engage_full',
      topLoop,
      directive: 'Engage directly with what Proof brought up.',
    };
  }
}
