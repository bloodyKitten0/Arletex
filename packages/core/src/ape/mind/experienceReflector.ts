import crypto from 'node:crypto';
import { ILogger, rootLogger } from '../../logger.js';
import type { SelfModelEngine } from './selfModelEngine.js';

export type BehavioralLessonCategory =
  | 'tool_execution'
  | 'communication_pacing'
  | 'epistemic_accuracy'
  | 'relational_boundary'
  | 'desktop_workflow';

export interface BehavioralLesson {
  id: string;
  category: BehavioralLessonCategory;
  lesson: string;
  evidenceIds: string[];
  confidence: number;
  occurrences: number;
  verified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SqliteDbLike {
  exec(sql: string): unknown;
  prepare(sql: string): {
    run(...params: any[]): unknown;
    get(...params: any[]): any;
    all(...params: any[]): any[];
  };
}

export interface ExperienceReflectorOptions {
  db?: SqliteDbLike;
  selfModelEngine?: SelfModelEngine;
  logger?: ILogger;
}

/**
 * Native SQLite Experience Reflector (zero cloud calls):
 * Locally evaluates lived experiences, tool execution receipts, and interaction outcomes
 * to distill evidence-backed behavioral lessons persisted in SQLite and fed into SelfModelEngine.
 */
export class ExperienceReflector {
  private readonly db?: SqliteDbLike;
  private readonly selfModelEngine?: SelfModelEngine;
  private readonly logger: ILogger;
  private readonly inMemoryLessons = new Map<string, BehavioralLesson>();

  constructor(options: ExperienceReflectorOptions = {}) {
    this.db = options.db;
    this.selfModelEngine = options.selfModelEngine;
    this.logger = (options.logger || rootLogger).child('ExperienceReflector');
    if (this.db) {
      this.ensureSchema();
    }
  }

  private ensureSchema(): void {
    this.db!.exec(`
      CREATE TABLE IF NOT EXISTS behavioral_lessons (
        id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        lesson TEXT NOT NULL,
        evidence_ids TEXT NOT NULL,
        confidence REAL NOT NULL,
        occurrences INTEGER NOT NULL DEFAULT 1,
        verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_behavioral_lessons_category ON behavioral_lessons(category);
    `);
  }

  /**
   * Locally reflects on a concrete interaction or tool outcome and persists an evidence-backed
   * behavioral lesson in SQLite, feeding verified lessons into SelfModelEngine.
   */
  public reflectOnExperience(input: {
    category: BehavioralLessonCategory;
    observation: string;
    outcomeSuccess: boolean;
    evidenceId: string;
    domain?: string;
    suggestedLesson?: string;
  }): BehavioralLesson {
    const now = new Date().toISOString();
    const lessonText = (
      input.suggestedLesson ||
      this.deriveLocalLesson(input.category, input.observation, input.outcomeSuccess, input.domain)
    ).trim();

    const existing = this.findMatchingLesson(input.category, lessonText);
    if (existing) {
      const mergedEvidence = Array.from(new Set([...existing.evidenceIds, input.evidenceId]));
      const nextOccurrences = existing.occurrences + 1;
      const nextConfidence = Number(
        Math.min(0.98, existing.confidence + (input.outcomeSuccess ? 0.08 : 0.05)).toFixed(3),
      );
      const verified = mergedEvidence.length >= 1 && nextConfidence >= 0.55;
      const updated: BehavioralLesson = {
        ...existing,
        evidenceIds: mergedEvidence,
        occurrences: nextOccurrences,
        confidence: nextConfidence,
        verified,
        updatedAt: now,
      };
      this.saveLesson(updated);
      this.feedSelfModelIfVerified(updated, input.domain, input.outcomeSuccess);
      return updated;
    }

    const created: BehavioralLesson = {
      id: `lesson_${crypto.randomUUID().slice(0, 12)}`,
      category: input.category,
      lesson: lessonText,
      evidenceIds: [input.evidenceId],
      confidence: input.outcomeSuccess ? 0.68 : 0.62,
      occurrences: 1,
      verified: Boolean(input.evidenceId),
      createdAt: now,
      updatedAt: now,
    };
    this.saveLesson(created);
    this.feedSelfModelIfVerified(created, input.domain, input.outcomeSuccess);
    return created;
  }

  public listVerifiedLessons(limit = 20): BehavioralLesson[] {
    return this.listAllLessons(limit * 2)
      .filter((l) => l.verified)
      .slice(0, limit);
  }

  public listAllLessons(limit = 50): BehavioralLesson[] {
    if (this.db) {
      const rows = this.db
        .prepare(
          `SELECT id, category, lesson, evidence_ids, confidence, occurrences, verified, created_at, updated_at
           FROM behavioral_lessons
           ORDER BY updated_at DESC
           LIMIT ?`,
        )
        .all(limit);
      return rows.map((r) => this.rowToLesson(r));
    }
    return Array.from(this.inMemoryLessons.values())
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .slice(0, limit)
      .map((l) => ({ ...l, evidenceIds: [...l.evidenceIds] }));
  }

  private deriveLocalLesson(
    category: BehavioralLessonCategory,
    observation: string,
    outcomeSuccess: boolean,
    domain?: string,
  ): string {
    const cleanObs = observation.replace(/\s+/g, ' ').trim().slice(0, 120);
    const scope = domain || category.replace(/_/g, ' ');
    if (outcomeSuccess) {
      return `Verified in ${scope}: ${cleanObs}`;
    }
    return `Observed friction in ${scope}: ${cleanObs}`;
  }

  private findMatchingLesson(
    category: BehavioralLessonCategory,
    lessonText: string,
  ): BehavioralLesson | null {
    const norm = lessonText.toLowerCase();
    if (this.db) {
      const row = this.db
        .prepare(
          `SELECT id, category, lesson, evidence_ids, confidence, occurrences, verified, created_at, updated_at
           FROM behavioral_lessons
           WHERE category = ? AND lower(lesson) = ?
           LIMIT 1`,
        )
        .get(category, norm);
      return row ? this.rowToLesson(row) : null;
    }
    for (const l of this.inMemoryLessons.values()) {
      if (l.category === category && l.lesson.toLowerCase() === norm) {
        return { ...l, evidenceIds: [...l.evidenceIds] };
      }
    }
    return null;
  }

  private saveLesson(lesson: BehavioralLesson): void {
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO behavioral_lessons (id, category, lesson, evidence_ids, confidence, occurrences, verified, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             evidence_ids = excluded.evidence_ids,
             confidence = excluded.confidence,
             occurrences = excluded.occurrences,
             verified = excluded.verified,
             updated_at = excluded.updated_at`,
        )
        .run(
          lesson.id,
          lesson.category,
          lesson.lesson,
          JSON.stringify(lesson.evidenceIds),
          lesson.confidence,
          lesson.occurrences,
          lesson.verified ? 1 : 0,
          lesson.createdAt,
          lesson.updatedAt,
        );
      return;
    }
    this.inMemoryLessons.set(lesson.id, { ...lesson, evidenceIds: [...lesson.evidenceIds] });
  }

  private rowToLesson(row: any): BehavioralLesson {
    let evidenceIds: string[] = [];
    try {
      evidenceIds = JSON.parse(row.evidence_ids || '[]');
    } catch {
      evidenceIds = [];
    }
    return {
      id: String(row.id),
      category: row.category as BehavioralLessonCategory,
      lesson: String(row.lesson),
      evidenceIds,
      confidence: Number(row.confidence),
      occurrences: Number(row.occurrences),
      verified: Boolean(row.verified),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  private feedSelfModelIfVerified(
    lesson: BehavioralLesson,
    domain: string | undefined,
    outcomeSuccess: boolean,
  ): void {
    if (!lesson.verified || !this.selfModelEngine) return;
    try {
      this.selfModelEngine.recordBehavioralChange({
        category:
          lesson.category === 'communication_pacing'
            ? 'conversational_cadence_and_tone'
            : lesson.category === 'relational_boundary'
              ? 'autonomy_and_boundary_defense'
              : lesson.category === 'epistemic_accuracy'
                ? 'intellectual_inquiry_style'
                : 'assertiveness_and_initiative',
        description: lesson.lesson,
        previousPattern: 'unverified',
        observedPattern: `verified_lesson(${lesson.category}, conf=${lesson.confidence})`,
        confidence: lesson.confidence,
        catalystEventId: lesson.evidenceIds[lesson.evidenceIds.length - 1] || lesson.id,
        supportingEvidence: lesson.evidenceIds,
      });
      if (domain && typeof this.selfModelEngine.recordTaskTrial === 'function') {
        this.selfModelEngine.recordTaskTrial({
          domain,
          taskTitle: lesson.lesson.slice(0, 80),
          outcome: outcomeSuccess ? 'success' : 'failure',
          evidenceId: lesson.evidenceIds[lesson.evidenceIds.length - 1],
          evidenceText: lesson.lesson,
        });
      }
      this.logger.debug(`Fed verified lesson [${lesson.id}] into SelfModelEngine`);
    } catch (err: any) {
      this.logger.debug(`SelfModelEngine update skipped: ${err?.message || err}`);
    }
  }
}
