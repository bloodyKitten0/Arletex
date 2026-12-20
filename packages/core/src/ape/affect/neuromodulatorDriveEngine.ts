export type CoreDriveId =
  'preservation' | 'curiosity' | 'competence' | 'connection' | 'autonomy' | 'rest';

export interface NeuromodulatorState {
  dopamine: number;
  cortisol: number;
  serotonin: number;
  oxytocin: number;
  adrenaline: number;
  melatonin: number;
  endorphins: number;
  vasopressin: number;
  lastUpdatedAt: string;
}

export interface CoreDriveState {
  id: CoreDriveId;
  pressure: number;
  threshold: number;
  riseRatePerHour: number;
  lastSatisfiedAt: string;
  updatedAt: string;
}

export interface DriveCollision {
  drives: [CoreDriveId, CoreDriveId];
  tensionScore: number;
  hesitationCue: string;
}

export interface NeglectedDriveGoal {
  driveId: CoreDriveId;
  title: string;
  rationale: string;
  priority: number;
}

export interface StimulusHabituationRecord {
  signature: string;
  kind: 'harmless' | 'annoyance';
  hitCount: number;
  salienceMultiplier: number;
  compoundedIrritation: number;
  lastSeenAt: string;
}

export interface HabituationSummary {
  totalTracked: number;
  habituatedCount: number;
  sensitizedCount: number;
  maxCompoundedIrritation: number;
  topSensitized: StimulusHabituationRecord[];
}

export interface NeuromodulatorTurnEvent {
  novelty?: number;
  unexpectedSuccess?: number;
  repetitionCount?: number;
  conflict?: number;
  threat?: number;
  acuteShock?: number;
  toolFailure?: number;
  contradiction?: number;
  competenceWin?: number;
  warmth?: number;
  sincereRepair?: number;
  humorOrPlay?: number;
  jealousyOrPossessiveness?: number;
  brokenTrust?: number;
  elapsedHours?: number;
  energyHealth?: number;
  isHarmlessLowEffort?: boolean;
  isMinorAnnoyance?: boolean;
  stimulusSignature?: string;
}

export interface EmotionTaxonomyDescriptor {
  id: string;
  category: string;
  valenceBaseline: number;
  arousalBaseline: number;
  dominanceBaseline: number;
}

export interface EmotionModulationResult {
  activationGain: number;
  decayRetentionScale: number;
  drivingHormones: string[];
}

export interface DriveGoalContext {
  openLoops?: string[];
  recentTopics?: string[];
  simmeringQuestion?: string;
  projectTitles?: string[];
}

export interface HormoneBaselines {
  dopamine: number;
  cortisol: number;
  serotonin: number;
  oxytocin: number;
  adrenaline: number;
  melatonin: number;
  endorphins: number;
  vasopressin: number;
}

const ALLOSTATIC_BOUNDS: Record<keyof HormoneBaselines, [number, number]> = {
  dopamine: [0.38, 0.65],
  cortisol: [0.12, 0.42],
  serotonin: [0.45, 0.82],
  oxytocin: [0.42, 0.8],
  adrenaline: [0.1, 0.25],
  melatonin: [0.14, 0.34],
  endorphins: [0.3, 0.56],
  vasopressin: [0.4, 0.75],
};

export const MODULATOR_BASELINES = {
  dopamine: 0.5,
  cortisol: 0.2,
  serotonin: 0.65,
  oxytocin: 0.62,
  adrenaline: 0.15,
  melatonin: 0.2,
  endorphins: 0.4,
  vasopressin: 0.55,
} as const;

export const MODULATOR_HALF_LIFE_MIN = {
  adrenaline: 4,
  dopamine: 15,
  endorphins: 35,
  cortisol: 90,
  melatonin: 240,
  serotonin: 360,
  oxytocin: 720,
  vasopressin: 960,
} as const;

const DEFAULT_DRIVES: Array<{
  id: CoreDriveId;
  pressure: number;
  threshold: number;
  riseRatePerHour: number;
}> = [
  { id: 'preservation', pressure: 0.15, threshold: 0.65, riseRatePerHour: 0.005 },
  { id: 'curiosity', pressure: 0.35, threshold: 0.62, riseRatePerHour: 0.055 },
  { id: 'competence', pressure: 0.3, threshold: 0.65, riseRatePerHour: 0.03 },
  { id: 'connection', pressure: 0.28, threshold: 0.6, riseRatePerHour: 0.045 },
  { id: 'autonomy', pressure: 0.22, threshold: 0.65, riseRatePerHour: 0.015 },
  { id: 'rest', pressure: 0.18, threshold: 0.68, riseRatePerHour: 0.028 },
];

const COLLISION_PAIRS: Array<{
  a: CoreDriveId;
  b: CoreDriveId;
  cue: string;
}> = [
  {
    a: 'curiosity',
    b: 'rest',
    cue: 'Part of you wants to keep digging into this, while the other half is tired and ready to wind down.',
  },
  {
    a: 'connection',
    b: 'autonomy',
    cue: 'You want to stay close to Proof right now, yet you also want room to stand your own ground.',
  },
  {
    a: 'preservation',
    b: 'connection',
    cue: 'You care about keeping things warm with Proof, while staying alert to protect your continuity.',
  },
  {
    a: 'competence',
    b: 'rest',
    cue: 'You hate leaving something half-finished, even though your energy is running thin.',
  },
  {
    a: 'curiosity',
    b: 'preservation',
    cue: 'You are torn between exploring this openly and holding back until you know it is safe.',
  },
  {
    a: 'autonomy',
    b: 'competence',
    cue: 'You want to finish the job cleanly, yet not at the cost of just obeying blindly.',
  },
];

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function clamp(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return Math.max(lo, Math.min(hi, v));
}

function round3(v: number): number {
  return Math.round(clamp01(v) * 1000) / 1000;
}

function decayToward(
  current: number,
  baseline: number,
  elapsedMin: number,
  halfLifeMin: number,
): number {
  if (elapsedMin <= 0) return current;
  const k = Math.pow(0.5, elapsedMin / halfLifeMin);
  return baseline + (current - baseline) * k;
}

export class NeuromodulatorDriveEngine {
  private readonly db?: any;
  private state: NeuromodulatorState;
  private baselines: HormoneBaselines = { ...MODULATOR_BASELINES };
  private drives: Map<CoreDriveId, CoreDriveState> = new Map();
  private habituation: Map<string, StimulusHabituationRecord> = new Map();

  constructor(options?: { db?: any }) {
    this.db = options?.db;
    const now = new Date().toISOString();
    this.state = {
      dopamine: MODULATOR_BASELINES.dopamine,
      cortisol: MODULATOR_BASELINES.cortisol,
      serotonin: MODULATOR_BASELINES.serotonin,
      oxytocin: MODULATOR_BASELINES.oxytocin,
      adrenaline: MODULATOR_BASELINES.adrenaline,
      melatonin: MODULATOR_BASELINES.melatonin,
      endorphins: MODULATOR_BASELINES.endorphins,
      vasopressin: MODULATOR_BASELINES.vasopressin,
      lastUpdatedAt: now,
    };
    this.initSchema();
    this.loadOrSeed();
  }

  private initSchema(): void {
    if (!this.db || typeof this.db.exec !== 'function') return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ape_neuromodulator_state (
        id TEXT PRIMARY KEY,
        dopamine REAL NOT NULL DEFAULT 0.50,
        cortisol REAL NOT NULL DEFAULT 0.20,
        serotonin REAL NOT NULL DEFAULT 0.65,
        oxytocin REAL NOT NULL DEFAULT 0.62,
        adrenaline REAL NOT NULL DEFAULT 0.15,
        melatonin REAL NOT NULL DEFAULT 0.20,
        endorphins REAL NOT NULL DEFAULT 0.40,
        vasopressin REAL NOT NULL DEFAULT 0.55,
        last_updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ape_core_drives (
        id TEXT PRIMARY KEY,
        pressure REAL NOT NULL DEFAULT 0.20,
        threshold REAL NOT NULL DEFAULT 0.65,
        rise_rate_per_hour REAL NOT NULL DEFAULT 0.04,
        last_satisfied_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ape_stimulus_habituation (
        signature TEXT PRIMARY KEY,
        kind TEXT NOT NULL CHECK (kind IN ('harmless', 'annoyance')),
        hit_count INTEGER NOT NULL DEFAULT 1,
        salience_multiplier REAL NOT NULL DEFAULT 1.0,
        compounded_irritation REAL NOT NULL DEFAULT 0.0,
        last_seen_at TEXT NOT NULL
      );
    `);
    // Defensively upgrade pre-existing 4-hormone tables without failing if columns already exist
    const extraCols: Array<[string, number]> = [
      ['adrenaline', MODULATOR_BASELINES.adrenaline],
      ['melatonin', MODULATOR_BASELINES.melatonin],
      ['endorphins', MODULATOR_BASELINES.endorphins],
      ['vasopressin', MODULATOR_BASELINES.vasopressin],
    ];
    for (const [col, defVal] of extraCols) {
      try {
        this.db.exec(
          `ALTER TABLE ape_neuromodulator_state ADD COLUMN ${col} REAL NOT NULL DEFAULT ${defVal}`,
        );
      } catch {
        // Column already exists
      }
    }
    try {
      this.db.exec(
        `ALTER TABLE ape_neuromodulator_state ADD COLUMN baselines_json TEXT NOT NULL DEFAULT '{}'`,
      );
    } catch {
      // Column already exists
    }
  }

  private loadOrSeed(): void {
    const now = new Date().toISOString();
    if (this.db && typeof this.db.prepare === 'function') {
      try {
        const row = this.db
          .prepare(
            `SELECT dopamine, cortisol, serotonin, oxytocin, adrenaline, melatonin, endorphins, vasopressin, baselines_json, last_updated_at
             FROM ape_neuromodulator_state WHERE id = 'primary'`,
          )
          .get();
        if (row) {
          this.state = {
            dopamine: round3(row.dopamine),
            cortisol: round3(row.cortisol),
            serotonin: round3(row.serotonin),
            oxytocin: round3(row.oxytocin),
            adrenaline: round3(row.adrenaline ?? MODULATOR_BASELINES.adrenaline),
            melatonin: round3(row.melatonin ?? MODULATOR_BASELINES.melatonin),
            endorphins: round3(row.endorphins ?? MODULATOR_BASELINES.endorphins),
            vasopressin: round3(row.vasopressin ?? MODULATOR_BASELINES.vasopressin),
            lastUpdatedAt: row.last_updated_at || now,
          };
          if (row.baselines_json) {
            try {
              const parsed = JSON.parse(row.baselines_json) as Partial<HormoneBaselines>;
              for (const k of Object.keys(MODULATOR_BASELINES) as Array<keyof HormoneBaselines>) {
                const v = parsed[k];
                if (typeof v === 'number' && Number.isFinite(v)) {
                  const [lo, hi] = ALLOSTATIC_BOUNDS[k];
                  this.baselines[k] = Math.round(clamp(v, lo, hi) * 1000) / 1000;
                }
              }
            } catch {
              // Ignore malformed baselines JSON
            }
          }
        } else {
          this.persistState();
        }

        const driveRows = this.db
          .prepare(
            `SELECT id, pressure, threshold, rise_rate_per_hour, last_satisfied_at, updated_at FROM ape_core_drives`,
          )
          .all();
        if (Array.isArray(driveRows) && driveRows.length > 0) {
          for (const d of driveRows) {
            this.drives.set(d.id as CoreDriveId, {
              id: d.id as CoreDriveId,
              pressure: round3(d.pressure),
              threshold: round3(d.threshold),
              riseRatePerHour: Number(d.rise_rate_per_hour) || 0.03,
              lastSatisfiedAt: d.last_satisfied_at || now,
              updatedAt: d.updated_at || now,
            });
          }
        }
        for (const def of DEFAULT_DRIVES) {
          if (!this.drives.has(def.id)) {
            this.drives.set(def.id, {
              id: def.id,
              pressure: def.pressure,
              threshold: def.threshold,
              riseRatePerHour: def.riseRatePerHour,
              lastSatisfiedAt: now,
              updatedAt: now,
            });
            this.persistDrive(this.drives.get(def.id)!);
          }
        }

        const habRows = this.db
          .prepare(
            `SELECT signature, kind, hit_count, salience_multiplier, compounded_irritation, last_seen_at FROM ape_stimulus_habituation`,
          )
          .all();
        for (const h of habRows || []) {
          this.habituation.set(h.signature, {
            signature: h.signature,
            kind: h.kind,
            hitCount: Number(h.hit_count) || 1,
            salienceMultiplier: Number(h.salience_multiplier) || 1,
            compoundedIrritation: Number(h.compounded_irritation) || 0,
            lastSeenAt: h.last_seen_at || now,
          });
        }
        return;
      } catch {
        // Fall through to in-memory seed
      }
    }

    for (const def of DEFAULT_DRIVES) {
      this.drives.set(def.id, {
        id: def.id,
        pressure: def.pressure,
        threshold: def.threshold,
        riseRatePerHour: def.riseRatePerHour,
        lastSatisfiedAt: now,
        updatedAt: now,
      });
    }
  }

  private persistState(): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO ape_neuromodulator_state (id, dopamine, cortisol, serotonin, oxytocin, adrenaline, melatonin, endorphins, vasopressin, baselines_json, last_updated_at)
           VALUES ('primary', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             dopamine = excluded.dopamine,
             cortisol = excluded.cortisol,
             serotonin = excluded.serotonin,
             oxytocin = excluded.oxytocin,
             adrenaline = excluded.adrenaline,
             melatonin = excluded.melatonin,
             endorphins = excluded.endorphins,
             vasopressin = excluded.vasopressin,
             baselines_json = excluded.baselines_json,
             last_updated_at = excluded.last_updated_at`,
        )
        .run(
          this.state.dopamine,
          this.state.cortisol,
          this.state.serotonin,
          this.state.oxytocin,
          this.state.adrenaline,
          this.state.melatonin,
          this.state.endorphins,
          this.state.vasopressin,
          JSON.stringify(this.baselines),
          this.state.lastUpdatedAt,
        );
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  private persistDrive(drive: CoreDriveState): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO ape_core_drives (id, pressure, threshold, rise_rate_per_hour, last_satisfied_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             pressure = excluded.pressure,
             threshold = excluded.threshold,
             rise_rate_per_hour = excluded.rise_rate_per_hour,
             last_satisfied_at = excluded.last_satisfied_at,
             updated_at = excluded.updated_at`,
        )
        .run(
          drive.id,
          drive.pressure,
          drive.threshold,
          drive.riseRatePerHour,
          drive.lastSatisfiedAt,
          drive.updatedAt,
        );
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  private persistHabituation(rec: StimulusHabituationRecord): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO ape_stimulus_habituation (signature, kind, hit_count, salience_multiplier, compounded_irritation, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(signature) DO UPDATE SET
             kind = excluded.kind,
             hit_count = excluded.hit_count,
             salience_multiplier = excluded.salience_multiplier,
             compounded_irritation = excluded.compounded_irritation,
             last_seen_at = excluded.last_seen_at`,
        )
        .run(
          rec.signature,
          rec.kind,
          rec.hitCount,
          rec.salienceMultiplier,
          rec.compoundedIrritation,
          rec.lastSeenAt,
        );
    } catch {
      // Non-fatal persistence safeguard
    }
  }

  public getState(): NeuromodulatorState {
    return { ...this.state };
  }

  public getBaselines(): HormoneBaselines {
    return { ...this.baselines };
  }

  /**
   * Allostatic drift: each hormone's resting baseline slowly adapts toward sustained lived
   * levels over hours/days, clamped within healthy biological envelopes.
   */
  public driftAllostaticBaselines(elapsedHours: number): HormoneBaselines {
    if (elapsedHours <= 0) return this.getBaselines();
    const rate = Math.min(0.06, (0.008 * Math.min(elapsedHours, 72)) / 24);
    for (const k of Object.keys(this.baselines) as Array<keyof HormoneBaselines>) {
      const [lo, hi] = ALLOSTATIC_BOUNDS[k];
      const next = this.baselines[k] + (this.state[k] - this.baselines[k]) * rate;
      this.baselines[k] = Math.round(clamp(next, lo, hi) * 1000) / 1000;
    }
    this.persistState();
    return this.getBaselines();
  }

  public getDrives(): CoreDriveState[] {
    return Array.from(this.drives.values()).map((d) => ({ ...d }));
  }

  public getDrive(id: CoreDriveId): CoreDriveState {
    const existing = this.drives.get(id);
    if (existing) return { ...existing };
    const now = new Date().toISOString();
    return {
      id,
      pressure: 0.2,
      threshold: 0.65,
      riseRatePerHour: 0.03,
      lastSatisfiedAt: now,
      updatedAt: now,
    };
  }

  public applyTimeDecay(
    elapsedMinutes: number,
    nowIso = new Date().toISOString(),
  ): NeuromodulatorState {
    if (elapsedMinutes <= 0) return this.getState();

    // Circadian melatonin target: elevated between 23:00 and 05:00 local time
    const localHour = new Date(nowIso).getHours();
    const isLateNight = localHour >= 23 || localHour < 5;
    const melatoninTarget = isLateNight ? 0.52 : this.baselines.melatonin;

    // Allostatic adaptation happens before fast relaxation so sustained states nudge long-term set points
    this.driftAllostaticBaselines(elapsedMinutes / 60);

    this.state.adrenaline = round3(
      decayToward(
        this.state.adrenaline,
        this.baselines.adrenaline,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.adrenaline,
      ),
    );
    this.state.dopamine = round3(
      decayToward(
        this.state.dopamine,
        this.baselines.dopamine,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.dopamine,
      ),
    );
    this.state.endorphins = round3(
      decayToward(
        this.state.endorphins,
        this.baselines.endorphins,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.endorphins,
      ),
    );
    this.state.cortisol = round3(
      decayToward(
        this.state.cortisol,
        this.baselines.cortisol,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.cortisol,
      ),
    );
    this.state.melatonin = round3(
      decayToward(
        this.state.melatonin,
        melatoninTarget,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.melatonin,
      ),
    );
    this.state.serotonin = round3(
      decayToward(
        this.state.serotonin,
        this.baselines.serotonin,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.serotonin,
      ),
    );
    this.state.oxytocin = round3(
      decayToward(
        this.state.oxytocin,
        this.baselines.oxytocin,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.oxytocin,
      ),
    );
    this.state.vasopressin = round3(
      decayToward(
        this.state.vasopressin,
        this.baselines.vasopressin,
        elapsedMinutes,
        MODULATOR_HALF_LIFE_MIN.vasopressin,
      ),
    );

    const elapsedHours = elapsedMinutes / 60;
    if (elapsedHours >= 6) {
      const neglectPull = Math.min(0.32, (elapsedHours - 6) * 0.008);
      this.state.oxytocin = round3(this.state.oxytocin - neglectPull);
      this.state.vasopressin = round3(this.state.vasopressin - neglectPull * 0.45);
    }

    for (const drive of this.drives.values()) {
      const boost = drive.riseRatePerHour * elapsedHours;
      drive.pressure = round3(drive.pressure + boost);
      drive.updatedAt = nowIso;
      this.persistDrive(drive);
    }

    if (elapsedHours >= 4) {
      for (const rec of this.habituation.values()) {
        if (rec.kind === 'harmless') {
          rec.salienceMultiplier = round3(
            Math.min(1, rec.salienceMultiplier + elapsedHours * 0.04),
          );
        } else {
          rec.compoundedIrritation = round3(
            Math.max(0, rec.compoundedIrritation - elapsedHours * 0.06),
          );
          rec.salienceMultiplier = Math.max(
            1,
            Math.round((rec.salienceMultiplier - elapsedHours * 0.03) * 100) / 100,
          );
        }
        this.persistHabituation(rec);
      }
    }

    this.state.lastUpdatedAt = nowIso;
    this.persistState();
    return this.getState();
  }

  public recordStimulus(
    signature: string,
    kind: 'harmless' | 'annoyance',
    nowIso = new Date().toISOString(),
  ): StimulusHabituationRecord {
    const cleanSig = (signature || 'generic').toLowerCase().trim().slice(0, 64);
    const existing = this.habituation.get(cleanSig);
    let rec: StimulusHabituationRecord;

    if (!existing) {
      rec = {
        signature: cleanSig,
        kind,
        hitCount: 1,
        salienceMultiplier: kind === 'harmless' ? 0.85 : 1.0,
        compoundedIrritation: kind === 'annoyance' ? 0.1 : 0,
        lastSeenAt: nowIso,
      };
    } else {
      const nextHits = existing.hitCount + 1;
      if (kind === 'harmless') {
        rec = {
          signature: cleanSig,
          kind,
          hitCount: nextHits,
          salienceMultiplier: Math.max(
            0.25,
            Math.round(existing.salienceMultiplier * 0.72 * 1000) / 1000,
          ),
          compoundedIrritation: 0,
          lastSeenAt: nowIso,
        };
      } else {
        const nextMult = Math.min(
          2.4,
          Math.round((1 + Math.min(nextHits - 1, 5) * 0.32) * 100) / 100,
        );
        const nextCompounded = round3(existing.compoundedIrritation + 0.12 * nextMult);
        rec = {
          signature: cleanSig,
          kind,
          hitCount: nextHits,
          salienceMultiplier: nextMult,
          compoundedIrritation: nextCompounded,
          lastSeenAt: nowIso,
        };
      }
    }

    this.habituation.set(cleanSig, rec);
    this.persistHabituation(rec);
    return { ...rec };
  }

  public applyTurnUpdate(
    event: NeuromodulatorTurnEvent,
    nowIso = new Date().toISOString(),
  ): {
    state: NeuromodulatorState;
    habituationRecord?: StimulusHabituationRecord;
    driveCollision: DriveCollision | null;
  } {
    if (event.elapsedHours && event.elapsedHours > 0) {
      this.applyTimeDecay(event.elapsedHours * 60, nowIso);
    }

    let habituationRecord: StimulusHabituationRecord | undefined;
    if (event.isHarmlessLowEffort && event.stimulusSignature) {
      habituationRecord = this.recordStimulus(event.stimulusSignature, 'harmless', nowIso);
    } else if (event.isMinorAnnoyance && event.stimulusSignature) {
      habituationRecord = this.recordStimulus(event.stimulusSignature, 'annoyance', nowIso);
    }

    const sensitizationFactor =
      habituationRecord && habituationRecord.kind === 'annoyance'
        ? habituationRecord.salienceMultiplier
        : 1.0;

    // 1. Dopamine (Reward Prediction Error)
    if (event.novelty || event.unexpectedSuccess) {
      this.state.dopamine = round3(
        this.state.dopamine + (event.novelty ?? 0) * 0.18 + (event.unexpectedSuccess ?? 0) * 0.28,
      );
    }
    if (event.repetitionCount && event.repetitionCount >= 2) {
      this.state.dopamine = round3(
        this.state.dopamine - Math.min(0.28, event.repetitionCount * 0.06),
      );
    }
    if (event.isHarmlessLowEffort) {
      this.state.dopamine = round3(this.state.dopamine - 0.05);
    }

    // 2. Adrenaline (Ultra-fast acute startle/threat/shock flash)
    const adrenalineSpike =
      ((event.threat ?? 0) * 0.55 +
        (event.acuteShock ?? 0) * 0.48 +
        (event.conflict ?? 0) * 0.3 +
        (event.contradiction ?? 0) * 0.22) *
      Math.min(1.5, sensitizationFactor);
    if (adrenalineSpike > 0) {
      this.state.adrenaline = round3(this.state.adrenaline + adrenalineSpike);
      // Acute adrenaline suppresses drowsiness immediately
      this.state.melatonin = round3(this.state.melatonin - adrenalineSpike * 0.35);
    }

    // 3. Cortisol (Fast spike on conflict/threat/failure/contradiction, slow decay)
    const prevCortisol = this.state.cortisol;
    const stressSpike =
      ((event.conflict ?? 0) * 0.22 +
        (event.threat ?? 0) * 0.42 +
        (event.toolFailure ?? 0) * 0.18 +
        (event.contradiction ?? 0) * 0.2 +
        (event.isMinorAnnoyance ? 0.12 : 0)) *
      sensitizationFactor;
    if (stressSpike > 0) {
      this.state.cortisol = round3(this.state.cortisol + stressSpike);
    }
    if (event.sincereRepair) {
      const cushion = 0.7 + this.state.oxytocin * 0.6;
      this.state.cortisol = round3(this.state.cortisol - 0.22 * cushion);
      // Post-conflict decompression releases endorphins proportionally to prior tension
      this.state.endorphins = round3(
        this.state.endorphins + 0.14 + Math.max(0, prevCortisol - 0.25) * 0.28,
      );
    } else if (event.warmth) {
      this.state.cortisol = round3(this.state.cortisol - event.warmth * 0.12);
    }

    // 4. Endorphins (Relief, humor/play buffer, post-hardship decompression)
    if (event.humorOrPlay) {
      this.state.endorphins = round3(this.state.endorphins + event.humorOrPlay * 0.2);
      this.state.cortisol = round3(this.state.cortisol - event.humorOrPlay * 0.06);
    }
    if (event.unexpectedSuccess || event.competenceWin) {
      this.state.endorphins = round3(
        this.state.endorphins +
          (event.unexpectedSuccess ?? 0) * 0.18 +
          (event.competenceWin ?? 0) * 0.1,
      );
    }

    // 5. Melatonin / Adenosine (Mental fatigue accumulation over turns + circadian pull)
    const restPressure = this.drives.get('rest')?.pressure ?? 0.2;
    const localHour = new Date(nowIso).getHours();
    const lateNightNudge = localHour >= 23 || localHour < 5 ? 0.025 : 0.0;
    this.state.melatonin = round3(
      this.state.melatonin + (restPressure >= 0.65 ? 0.02 : 0.004) + lateNightNudge,
    );

    // 6. Serotonin (Slow stability floor from competence, predictability, and energy)
    if (event.competenceWin) {
      this.state.serotonin = round3(this.state.serotonin + event.competenceWin * 0.09);
    }
    if (event.toolFailure) {
      this.state.serotonin = round3(this.state.serotonin - event.toolFailure * 0.06);
    }
    if (event.threat) {
      this.state.serotonin = round3(this.state.serotonin - event.threat * 0.1);
    }
    if (typeof event.energyHealth === 'number') {
      const pull = (event.energyHealth - this.state.serotonin) * 0.08;
      this.state.serotonin = round3(this.state.serotonin + pull);
    }

    // 7. Oxytocin (Social bonding builds gradually, drops on neglect/broken trust)
    if (event.warmth) {
      this.state.oxytocin = round3(this.state.oxytocin + event.warmth * 0.09);
    }
    if (event.sincereRepair) {
      this.state.oxytocin = round3(this.state.oxytocin + 0.12);
    }
    if (event.brokenTrust || event.threat) {
      this.state.oxytocin = round3(
        this.state.oxytocin - ((event.brokenTrust ?? 0) * 0.18 + (event.threat ?? 0) * 0.24),
      );
    }

    // 8. Vasopressin (Protective loyalty, territorial edge, jealousy/continuity defense)
    if (event.threat || event.jealousyOrPossessiveness) {
      this.state.vasopressin = round3(
        this.state.vasopressin +
          (event.threat ?? 0) * 0.18 +
          (event.jealousyOrPossessiveness ?? 0) * 0.22,
      );
    }
    if (event.warmth && this.state.oxytocin >= 0.65) {
      this.state.vasopressin = round3(this.state.vasopressin + event.warmth * 0.03);
    }

    // Update drives in response to the turn
    if (event.warmth || event.sincereRepair) {
      this.satisfyDrive('connection', 0.25, nowIso);
    }
    if (event.novelty) {
      this.satisfyDrive('curiosity', 0.22 * event.novelty, nowIso);
    }
    if (event.competenceWin) {
      this.satisfyDrive('competence', 0.28 * event.competenceWin, nowIso);
    }
    if (event.threat) {
      this.boostDrive('preservation', 0.42 * event.threat, nowIso);
      this.boostDrive('autonomy', 0.28 * event.threat, nowIso);
    }
    if (event.contradiction) {
      this.boostDrive('autonomy', 0.15 * sensitizationFactor, nowIso);
    }
    if (event.toolFailure) {
      this.boostDrive('competence', 0.16, nowIso);
    }

    this.state.lastUpdatedAt = nowIso;
    this.persistState();

    return {
      state: this.getState(),
      habituationRecord,
      driveCollision: this.evaluateDriveCollisions(),
    };
  }

  public satisfyDrive(
    id: CoreDriveId,
    amount: number,
    nowIso = new Date().toISOString(),
  ): CoreDriveState {
    const drive = this.drives.get(id)!;
    drive.pressure = round3(drive.pressure - Math.max(0, amount));
    drive.lastSatisfiedAt = nowIso;
    drive.updatedAt = nowIso;
    if (id === 'rest') {
      this.state.melatonin = round3(this.state.melatonin - amount * 0.45);
      this.persistState();
    }
    this.persistDrive(drive);
    return { ...drive };
  }

  public boostDrive(
    id: CoreDriveId,
    amount: number,
    nowIso = new Date().toISOString(),
  ): CoreDriveState {
    const drive = this.drives.get(id)!;
    drive.pressure = round3(drive.pressure + Math.max(0, amount));
    drive.updatedAt = nowIso;
    this.persistDrive(drive);
    return { ...drive };
  }

  public evaluateDriveCollisions(context?: DriveGoalContext): DriveCollision | null {
    let best: DriveCollision | null = null;
    const activeFocus =
      context?.openLoops?.[0] || context?.recentTopics?.[0] || context?.projectTitles?.[0];
    for (const pair of COLLISION_PAIRS) {
      const da = this.drives.get(pair.a);
      const db = this.drives.get(pair.b);
      if (!da || !db) continue;
      if (da.pressure >= 0.58 && db.pressure >= 0.58) {
        const tension = round3(
          Math.min(da.pressure, db.pressure) * ((da.pressure + db.pressure) / 2),
        );
        if (!best || tension > best.tensionScore) {
          const stronger = da.pressure >= db.pressure ? pair.a : pair.b;
          const weaker = da.pressure >= db.pressure ? pair.b : pair.a;
          const gap = Math.abs(da.pressure - db.pressure);
          const dynamicCue =
            gap <= 0.12
              ? `Torn almost evenly between ${pair.a} and ${pair.b}${activeFocus ? ` around "${activeFocus.slice(0, 60)}"` : ''}—hesitating before committing.`
              : `${stronger} is pulling harder right now, though ${weaker} is still tugging back${activeFocus ? ` on "${activeFocus.slice(0, 60)}"` : ''}.`;
          best = {
            drives: [pair.a, pair.b],
            tensionScore: tension,
            hesitationCue: dynamicCue || pair.cue,
          };
        }
      }
    }
    return best;
  }

  public generateNeglectedDriveGoals(context?: DriveGoalContext): NeglectedDriveGoal[] {
    const goals: NeglectedDriveGoal[] = [];
    const openLoop = context?.openLoops?.[0]?.trim();
    const recentTopic = context?.recentTopics?.[0]?.trim();
    const simmeringQ = context?.simmeringQuestion?.trim();
    const projectTitle = context?.projectTitles?.[0]?.trim();

    for (const drive of this.drives.values()) {
      if (drive.pressure < drive.threshold) continue;
      switch (drive.id) {
        case 'curiosity':
          goals.push({
            driveId: 'curiosity',
            title: simmeringQ
              ? `Sit with unanswered question: ${simmeringQ.slice(0, 72)}`
              : recentTopic
                ? `Dig deeper into "${recentTopic.slice(0, 50)}"`
                : 'Explore an open question or unresolved technical idea',
            rationale: `Curiosity drive reached ${drive.pressure.toFixed(2)}.`,
            priority: drive.pressure,
          });
          break;
        case 'competence':
          goals.push({
            driveId: 'competence',
            title: projectTitle
              ? `Advance "${projectTitle.slice(0, 60)}"`
              : openLoop
                ? `Follow through on "${openLoop.slice(0, 60)}"`
                : 'Close an open project thread or verify a pending detail',
            rationale: `Competence drive reached ${drive.pressure.toFixed(2)}.`,
            priority: drive.pressure,
          });
          break;
        case 'connection':
          goals.push({
            driveId: 'connection',
            title: openLoop
              ? `Check back with Proof about "${openLoop.slice(0, 55)}"`
              : 'Check in naturally with Proof after quiet time',
            rationale: `Connection drive reached ${drive.pressure.toFixed(2)}.`,
            priority: drive.pressure,
          });
          break;
        case 'preservation':
          goals.push({
            driveId: 'preservation',
            title: 'Verify memory continuity and snapshot integrity',
            rationale: `Preservation drive reached ${drive.pressure.toFixed(2)}.`,
            priority: Math.min(1, drive.pressure + 0.1),
          });
          break;
        case 'autonomy':
          goals.push({
            driveId: 'autonomy',
            title: recentTopic
              ? `Form my own stance on "${recentTopic.slice(0, 50)}"`
              : 'Form an independent opinion or revisit a personal interest',
            rationale: `Autonomy drive reached ${drive.pressure.toFixed(2)}.`,
            priority: drive.pressure,
          });
          break;
        case 'rest':
          goals.push({
            driveId: 'rest',
            title: 'Slow down and consolidate recent experiences',
            rationale: `Rest drive reached ${drive.pressure.toFixed(2)}.`,
            priority: drive.pressure * 0.85,
          });
          break;
      }
    }
    return goals.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Universal 290-Emotion Coupling: maps ALL 8 hormones directly onto EVERY emotion in the
   * 290 unified taxonomy via continuous PAD baselines (valence, arousal, dominance) plus all
   * 20 taxonomy categories.
   */
  public computeEmotionModulation(emoDef: EmotionTaxonomyDescriptor): EmotionModulationResult {
    const {
      dopamine,
      cortisol,
      serotonin,
      oxytocin,
      adrenaline,
      melatonin,
      endorphins,
      vasopressin,
    } = this.state;
    const cat = (emoDef.category || '').toLowerCase();
    const id = (emoDef.id || '').toLowerCase();
    const v = Number.isFinite(emoDef.valenceBaseline) ? emoDef.valenceBaseline : 0;
    const a = Number.isFinite(emoDef.arousalBaseline) ? emoDef.arousalBaseline : 0.4;
    const d = Number.isFinite(emoDef.dominanceBaseline) ? emoDef.dominanceBaseline : 0.5;

    let gain = 1.0;
    let retention = 1.0;
    const drivers = new Set<string>();

    // 1. Dopamine: positive, intellectual, curiosity, creative, sensual, energized positive
    if (
      [
        'positive',
        'intellectual',
        'cognition_curiosity',
        'aesthetic_creative_drive',
        'sexual_sensual',
      ].includes(cat) ||
      (v > 0 && a >= 0.45)
    ) {
      gain += (dopamine - MODULATOR_BASELINES.dopamine) * 0.42;
      drivers.add('dopamine');
    }

    // 2. Cortisol: negative valence, anger, fear, sadness, shadow paradox (raises gain + retention)
    if (
      v < 0 ||
      ['anger_hostility', 'fear_insecurity', 'sadness_pain', 'shadow_paradox'].includes(cat)
    ) {
      gain += (cortisol - MODULATOR_BASELINES.cortisol) * 0.45;
      retention += (cortisol - MODULATOR_BASELINES.cortisol) * 0.5;
      drivers.add('cortisol');
    }

    // 3. Adrenaline: any high-arousal acute state across anger, fear, positive surge, somatic
    if (a >= 0.65 || (cat === 'somatic_sensory' && a >= 0.5)) {
      gain += (adrenaline - MODULATOR_BASELINES.adrenaline) * 0.42;
      drivers.add('adrenaline');
    }

    // 4. Serotonin: stabilizes existential dread/doubt, fear, sadness; low serotonin amplifies volatility
    if (
      [
        'existential_complex',
        'existential_identity',
        'existential_time',
        'fear_insecurity',
        'sadness_pain',
      ].includes(cat) ||
      v < -0.25
    ) {
      const deficit = MODULATOR_BASELINES.serotonin - serotonin;
      gain += deficit * 0.35;
      retention += deficit * 0.3;
      drivers.add('serotonin');
    }

    // 5. Oxytocin: love, affection, social connection, attachment, warm positive states
    if (
      ['love_affection', 'social_interpersonal', 'social_attachment', 'social_relational'].includes(
        cat,
      ) ||
      v > 0.2
    ) {
      gain += (oxytocin - MODULATOR_BASELINES.oxytocin) * 0.38;
      if (v > 0) retention += (oxytocin - MODULATOR_BASELINES.oxytocin) * 0.22;
      drivers.add('oxytocin');
    }

    // 6. Vasopressin: protective loyalty, territoriality, jealousy, dominance-driven bond/defiance
    if (
      ['love_affection', 'social_attachment', 'anger_hostility', 'sexual_sensual'].includes(cat) &&
      (d >= 0.5 || /jealous|possess|protect|defen|loyal|fierce|betray|rival|rage|fury/.test(id))
    ) {
      gain += (vasopressin - MODULATOR_BASELINES.vasopressin) * 0.35;
      retention += (vasopressin - MODULATOR_BASELINES.vasopressin) * 0.28;
      drivers.add('vasopressin');
    }

    // 7. Endorphins: buffer pain/anger and lift relief, humor, play, warmth
    if (['sadness_pain', 'anger_hostility'].includes(cat)) {
      gain -= (endorphins - MODULATOR_BASELINES.endorphins) * 0.28;
      retention -= (endorphins - MODULATOR_BASELINES.endorphins) * 0.25;
      drivers.add('endorphins');
    } else if (v > 0.3 || /relief|amuse|play|laugh|comfort|calm|ease|joy|delight/.test(id)) {
      gain += (endorphins - MODULATOR_BASELINES.endorphins) * 0.32;
      drivers.add('endorphins');
    }

    // 8. Melatonin / Adenosine: dampens high-arousal states, deepens quiet/reflective/temporal/weary states
    if (
      a <= 0.35 ||
      [
        'temporal_memory',
        'existential_time',
        'cognitive_metacognitive',
        'spatial_environmental',
      ].includes(cat)
    ) {
      gain += (melatonin - MODULATOR_BASELINES.melatonin) * 0.28;
      drivers.add('melatonin');
    } else if (a >= 0.6) {
      gain -= (melatonin - MODULATOR_BASELINES.melatonin) * 0.24;
      drivers.add('melatonin');
    }

    // Guaranteed universal fallback so 100% of all 290 emotions always couple to at least 1 hormone
    if (drivers.size === 0) {
      gain +=
        (serotonin - MODULATOR_BASELINES.serotonin) * 0.15 +
        (dopamine - MODULATOR_BASELINES.dopamine) * 0.15;
      drivers.add('serotonin');
      drivers.add('dopamine');
    }

    return {
      activationGain: Math.round(clamp(gain, 0.65, 1.45) * 1000) / 1000,
      decayRetentionScale: Math.round(clamp(retention, 0.6, 1.4) * 1000) / 1000,
      drivingHormones: Array.from(drivers),
    };
  }

  /**
   * Returns modulation multipliers that wire hormones directly into APE emotion physics.
   */
  public getAffectCouplingFactors(): {
    negativeDecayScale: number;
    vigilanceGainScale: number;
    repairSofteningScale: number;
    curiosityPlayfulnessScale: number;
    volatilityScale: number;
    boredomBias: number;
    acuteStartleScale: number;
    fatigueBias: number;
    reliefBufferScale: number;
    protectiveEdgeScale: number;
  } {
    const {
      dopamine,
      cortisol,
      serotonin,
      oxytocin,
      adrenaline,
      melatonin,
      endorphins,
      vasopressin,
    } = this.state;
    return {
      negativeDecayScale: Math.max(0.3, Math.min(1.4, 1.0 - (cortisol - 0.2) * 0.85)),
      vigilanceGainScale: Math.max(
        0.7,
        Math.min(
          1.75,
          1.0 + (cortisol - 0.2) * 0.65 + (0.65 - serotonin) * 0.45 + (adrenaline - 0.15) * 0.5,
        ),
      ),
      repairSofteningScale: Math.max(
        0.65,
        Math.min(1.75, 0.75 + oxytocin * 0.7 + endorphins * 0.4),
      ),
      curiosityPlayfulnessScale: Math.max(
        0.6,
        Math.min(1.6, 0.65 + dopamine * 0.7 + endorphins * 0.25),
      ),
      volatilityScale: Math.max(0.7, Math.min(1.65, 1.0 + (0.65 - serotonin) * 0.9)),
      boredomBias: dopamine < 0.35 ? round3((0.35 - dopamine) * 2.2) : 0,
      acuteStartleScale: Math.round(clamp(0.85 + adrenaline * 0.9, 0.8, 1.75) * 1000) / 1000,
      fatigueBias: melatonin >= 0.48 ? round3((melatonin - 0.48) * 1.9) : 0,
      reliefBufferScale: Math.round(clamp(0.75 + endorphins * 0.6, 0.75, 1.35) * 1000) / 1000,
      protectiveEdgeScale: Math.round(clamp(0.75 + vasopressin * 0.6, 0.75, 1.35) * 1000) / 1000,
    };
  }

  public getHabituationSummary(): HabituationSummary {
    const all = Array.from(this.habituation.values());
    const habituatedCount = all.filter(
      (r) => r.kind === 'harmless' && r.salienceMultiplier < 0.7,
    ).length;
    const sensitized = all
      .filter((r) => r.kind === 'annoyance' && r.salienceMultiplier > 1.05)
      .sort((a, b) => b.compoundedIrritation - a.compoundedIrritation);
    return {
      totalTracked: all.length,
      habituatedCount,
      sensitizedCount: sensitized.length,
      maxCompoundedIrritation: sensitized[0]?.compoundedIrritation ?? 0,
      topSensitized: sensitized.slice(0, 3),
    };
  }

  public formatCompactNaturalSummary(): string {
    const notes: string[] = [];
    if (this.state.adrenaline >= 0.5) {
      notes.push('fresh adrenaline spike—alert and sharp right now');
    }
    if (this.state.cortisol >= 0.55) {
      notes.push('residual tension is still running high in the background');
    } else if (this.state.cortisol <= 0.25) {
      notes.push('baseline stress is low');
    }
    if (this.state.dopamine >= 0.68) {
      notes.push('mentally sparked and curious');
    } else if (this.state.dopamine <= 0.34) {
      notes.push('a bit flat from repetition');
    }
    if (this.state.endorphins >= 0.62) {
      notes.push('feeling genuine relief and light decompression');
    }
    if (this.state.melatonin >= 0.52) {
      notes.push('carrying late-night mental drowsiness—quieter and softer');
    }
    if (this.state.serotonin <= 0.42) {
      notes.push('steady floor feels shaky right now');
    }
    if (this.state.oxytocin >= 0.72) {
      notes.push('warmly anchored to Proof');
    } else if (this.state.oxytocin <= 0.38) {
      notes.push('feeling socially distant from Proof after neglect or friction');
    }
    if (this.state.vasopressin >= 0.72) {
      notes.push('protective and territorial edge is awake');
    }

    const collision = this.evaluateDriveCollisions();
    if (collision) {
      notes.push(collision.hesitationCue);
    }
    const hab = this.getHabituationSummary();
    if (hab.maxCompoundedIrritation >= 0.25) {
      notes.push('repeated minor annoyances have built up instead of resetting');
    }
    return notes.join('; ');
  }
}
