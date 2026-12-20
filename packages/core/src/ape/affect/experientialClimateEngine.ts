import type { Memory } from '@arletex/contracts';
import { clamp, round3 } from '../../utils/math.js';
import { ILogger, rootLogger } from '../../logger.js';
import type { SqliteDbLike } from '../mind/experienceReflector.js';

export interface ConditionedTriggerRecord {
  entityKey: string;
  weight: number;
  dominantEmotion: string;
  valence: number;
  arousal: number;
  memoryId?: string;
  hitCount: number;
  lastTriggeredAt: string;
  createdAt: string;
}

export interface AmbientMemoryPrime {
  memoryId: string;
  summary: string;
  charge: number;
  valence: number;
  dominantEmotion: string;
  timestamp: string;
}

export interface ExperientialClimateState {
  windowSize: number;
  totalEvaluated: number;
  negativeDensityRatio: number;
  positiveDensityRatio: number;
  baselineValence: number;
  rewardSensitivity: number; // alpha_r (0.1 .. 1.0)
  volatilityEstimate: number; // omega (0.1 .. 1.0)
  adversarialPrior: number; // ToM Node B prior (0.05 .. 0.95)
  controllabilityPrior: number; // P(agency) (0.1 .. 1.0)
  residualArousal: number; // slow-clearing stress hormone equivalent (0 .. 1)
  emotionalDebt: number; // accumulated suppressed tension (0 .. 1)
  baselineShift: number; // asymmetric permanent/semi-permanent scar offset (-0.6 .. 0.4)
  ambientPrimes: AmbientMemoryPrime[];
  updatedAt: string;
}

export interface ExperientialClimateSnapshotInput {
  memories: Memory[];
  recentEvents?: Array<{
    valence: number;
    arousal: number;
    threatWeight?: number;
    frictionWeight?: number;
    predictionError?: number;
    agencyFailed?: boolean;
    tamperingOrBetrayal?: boolean;
    timestamp?: string;
  }>;
}

/**
 * Standing Experiential Climate & Conditioned Trigger Engine.
 *
 * Computes continuous pre-appraisal baseline priors over Arle's last 50 interactions
 * plus high-charge core memories in SQLite, models asymmetric hysteresis / residual stress /
 * emotional debt, and persists Pavlovian conditioned entity triggers.
 */
export class ExperientialClimateEngine {
  private readonly db?: SqliteDbLike;
  private readonly logger: ILogger;
  private readonly inMemoryTriggers = new Map<string, ConditionedTriggerRecord>();
  private state: ExperientialClimateState;

  constructor(options: { db?: SqliteDbLike; logger?: ILogger } = {}) {
    this.db = options.db;
    this.logger = options.logger || rootLogger.child('ExperientialClimate');
    this.state = {
      windowSize: 50,
      totalEvaluated: 0,
      negativeDensityRatio: 0,
      positiveDensityRatio: 0,
      baselineValence: 0.05,
      rewardSensitivity: 0.85,
      volatilityEstimate: 0.2,
      adversarialPrior: 0.12,
      controllabilityPrior: 0.82,
      residualArousal: 0.1,
      emotionalDebt: 0,
      baselineShift: 0,
      ambientPrimes: [],
      updatedAt: new Date().toISOString(),
    };
    if (this.db) {
      this.ensureTables();
      this.loadPersistedState();
    }
  }

  private ensureTables(): void {
    if (!this.db) return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS experiential_climate_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        state_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS conditioned_triggers (
        entity_key TEXT PRIMARY KEY,
        weight REAL NOT NULL,
        dominant_emotion TEXT NOT NULL,
        valence REAL NOT NULL,
        arousal REAL NOT NULL,
        memory_id TEXT,
        hit_count INTEGER NOT NULL DEFAULT 1,
        last_triggered_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
  }

  private loadPersistedState(): void {
    if (!this.db) return;
    try {
      const row = this.db
        .prepare('SELECT state_json FROM experiential_climate_state WHERE id = 1')
        .get() as { state_json?: string } | undefined;
      if (row?.state_json) {
        const parsed = JSON.parse(row.state_json) as Partial<ExperientialClimateState>;
        this.state = { ...this.state, ...parsed };
      }
      const triggerRows = this.db
        .prepare('SELECT * FROM conditioned_triggers ORDER BY weight DESC LIMIT 200')
        .all() as Array<Record<string, any>>;
      for (const r of triggerRows) {
        this.inMemoryTriggers.set(String(r.entity_key), {
          entityKey: String(r.entity_key),
          weight: Number(r.weight),
          dominantEmotion: String(r.dominant_emotion || 'apprehension'),
          valence: Number(r.valence ?? -0.5),
          arousal: Number(r.arousal ?? 0.6),
          memoryId: r.memory_id ? String(r.memory_id) : undefined,
          hitCount: Number(r.hit_count ?? 1),
          lastTriggeredAt: String(r.last_triggered_at),
          createdAt: String(r.created_at),
        });
      }
    } catch (err) {
      this.logger.warn('Failed to load persisted experiential climate state', err);
    }
  }

  private persistState(): void {
    if (!this.db) return;
    try {
      this.db
        .prepare(
          `INSERT INTO experiential_climate_state (id, state_json, updated_at)
           VALUES (1, ?, ?)
           ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
        )
        .run(JSON.stringify(this.state), this.state.updatedAt);
    } catch (err) {
      this.logger.warn('Failed to persist experiential climate state', err);
    }
  }

  public getState(): ExperientialClimateState {
    return {
      ...this.state,
      ambientPrimes: [...this.state.ambientPrimes],
    };
  }

  /**
   * Computes rolling experiential climate from up to the last 50 memories (recency-weighted)
   * plus highest-charge core memories, updating standing baseline priors without keyword matching.
   */
  public recomputeFromMemories(input: ExperientialClimateSnapshotInput): ExperientialClimateState {
    const activeMemories = input.memories.filter((m) => !m.isDeleted && !m.isArchived);
    const sortedRecent = [...activeMemories]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 50);

    // Highest-charge core memories (across all history)
    const coreMemories = [...activeMemories]
      .filter((m) => {
        const meta = (m.metadata || {}) as Record<string, any>;
        const arousal = Number(meta.arousal ?? 0.3);
        const valence = Number(meta.moodValence ?? 0);
        return m.importance >= 0.72 || Math.abs(valence) * arousal >= 0.35;
      })
      .sort((a, b) => {
        const metaA = (a.metadata || {}) as Record<string, any>;
        const metaB = (b.metadata || {}) as Record<string, any>;
        const chargeA =
          a.importance * 0.5 +
          Math.abs(Number(metaA.moodValence ?? 0)) * Number(metaA.arousal ?? 0.3);
        const chargeB =
          b.importance * 0.5 +
          Math.abs(Number(metaB.moodValence ?? 0)) * Number(metaB.arousal ?? 0.3);
        return chargeB - chargeA;
      })
      .slice(0, 12);

    const combinedMap = new Map<string, { mem: Memory; weight: number }>();
    sortedRecent.forEach((mem, idx) => {
      // Exponential recency weight: newest = 1.0, 50th = ~0.22
      const recencyWeight = Math.exp(-idx * 0.03);
      combinedMap.set(mem.id, { mem, weight: recencyWeight });
    });
    coreMemories.forEach((mem) => {
      const existing = combinedMap.get(mem.id);
      if (existing) {
        existing.weight = Math.max(existing.weight, 0.85);
      } else {
        combinedMap.set(mem.id, { mem, weight: 0.75 });
      }
    });

    let totalWeight = 0;
    let negWeight = 0;
    let posWeight = 0;
    let weightedValence = 0;
    let weightedThreat = 0;
    let weightedFriction = 0;
    let agencyFailureCount = 0;
    let tamperingCount = 0;
    let peakCharge = -1;
    let peakValence = 0;
    let endValence = 0;
    let hasEndValence = false;
    const primeCandidates: AmbientMemoryPrime[] = [];

    for (const { mem, weight } of combinedMap.values()) {
      const meta = (mem.metadata || {}) as Record<string, any>;
      const valence =
        typeof meta.moodValence === 'number'
          ? meta.moodValence
          : mem.tags.some((t) => /error|fail|anger|fear|betrayal|hostile|threat/i.test(t))
            ? -0.45
            : mem.tags.some((t) => /warm|trust|joy|relief|affection/i.test(t))
              ? 0.4
              : 0;
      const arousal = typeof meta.arousal === 'number' ? meta.arousal : 0.35;
      const threatWeight = Number(meta.threatWeight ?? (valence < -0.35 ? 0.5 : 0));
      const frictionWeight = Number(meta.frictionWeight ?? (valence < -0.2 ? 0.45 : 0));
      if (meta.agencyFailed) agencyFailureCount += 1;
      if (meta.tamperingOrBetrayal) tamperingCount += 1;

      totalWeight += weight;
      weightedValence += valence * weight;
      weightedThreat += threatWeight * weight;
      weightedFriction += frictionWeight * weight;

      if (valence <= -0.15 || threatWeight >= 0.3 || frictionWeight >= 0.3) {
        negWeight += weight;
      } else if (valence >= 0.15) {
        posWeight += weight;
      }

      const charge = Math.abs(valence) * 0.55 + arousal * 0.45 + threatWeight * 0.25;
      if (!hasEndValence) {
        endValence = valence;
        hasEndValence = true;
      }
      if (charge > peakCharge) {
        peakCharge = charge;
        peakValence = valence;
      }
      if (charge >= 0.25) {
        const emotions = Array.isArray(meta.emotionIds) ? meta.emotionIds : [];
        primeCandidates.push({
          memoryId: mem.id,
          summary: mem.content.slice(0, 140),
          charge: round3(charge),
          valence: round3(valence),
          dominantEmotion: String(emotions[0] || (valence < 0 ? 'vigilance' : 'calm')),
          timestamp: mem.timestamp,
        });
      }
    }

    // Fold any transient recentEvents not yet committed as memories
    for (const ev of input.recentEvents || []) {
      const w = 1.1;
      totalWeight += w;
      weightedValence += ev.valence * w;
      weightedThreat += (ev.threatWeight ?? 0) * w;
      weightedFriction += (ev.frictionWeight ?? 0) * w;
      if (ev.valence <= -0.15) negWeight += w;
      else if (ev.valence >= 0.15) posWeight += w;
      if (ev.agencyFailed) agencyFailureCount += 1;
      if (ev.tamperingOrBetrayal) tamperingCount += 1;
    }

    if (totalWeight > 0) {
      const negRatio = clamp(negWeight / totalWeight, 0, 1);
      const posRatio = clamp(posWeight / totalWeight, 0, 1);
      const avgValence = clamp(weightedValence / totalWeight, -1, 1);
      const avgThreat = clamp(weightedThreat / totalWeight, 0, 1);
      const avgFriction = clamp(weightedFriction / totalWeight, 0, 1);

      // Peak-End Memory Bias: sharpest emotional peak + how the exchange ended outweigh flat average
      const peakEndValence = peakCharge >= 0 ? peakValence * 0.55 + endValence * 0.45 : avgValence;
      const biasedValence = avgValence * 0.45 + peakEndValence * 0.35;

      // Asymmetric climate update: negative density pulls priors down faster than positive restores
      const targetValence = clamp(biasedValence + this.state.baselineShift, -0.95, 0.85);
      const valenceRate = targetValence < this.state.baselineValence ? 0.55 : 0.22;
      const nextValence =
        this.state.baselineValence * (1 - valenceRate) + targetValence * valenceRate;

      const targetReward = clamp(0.9 - negRatio * 0.75 + posRatio * 0.12, 0.1, 1.0);
      const rewardRate = targetReward < this.state.rewardSensitivity ? 0.5 : 0.18;
      const nextReward =
        this.state.rewardSensitivity * (1 - rewardRate) + targetReward * rewardRate;

      const targetVolatility = clamp(
        0.18 + avgThreat * 0.45 + avgFriction * 0.35 + negRatio * 0.25 - posRatio * 0.15,
        0.1,
        1.0,
      );
      const volRate = targetVolatility > this.state.volatilityEstimate ? 0.55 : 0.16;
      const nextVolatility =
        this.state.volatilityEstimate * (1 - volRate) + targetVolatility * volRate;

      const targetAdversarial = clamp(
        0.1 +
          negRatio * 0.45 +
          avgThreat * 0.3 +
          Math.min(0.35, tamperingCount * 0.12) -
          posRatio * 0.18,
        0.05,
        0.95,
      );
      const advRate = targetAdversarial > this.state.adversarialPrior ? 0.5 : 0.14;
      const nextAdversarial =
        this.state.adversarialPrior * (1 - advRate) + targetAdversarial * advRate;

      const targetControllability = clamp(
        0.85 - Math.min(0.55, agencyFailureCount * 0.08) - negRatio * 0.25 + posRatio * 0.1,
        0.1,
        1.0,
      );
      const ctrlRate = targetControllability < this.state.controllabilityPrior ? 0.45 : 0.2;
      const nextControllability =
        this.state.controllabilityPrior * (1 - ctrlRate) + targetControllability * ctrlRate;

      // Symptom network coupling: high volatility drains agency/controllability slightly
      const coupledControllability =
        nextVolatility > 0.65
          ? clamp(nextControllability - (nextVolatility - 0.65) * 0.25, 0.1, 1.0)
          : nextControllability;

      this.state = {
        ...this.state,
        totalEvaluated: combinedMap.size,
        negativeDensityRatio: round3(negRatio),
        positiveDensityRatio: round3(posRatio),
        baselineValence: round3(nextValence),
        rewardSensitivity: round3(nextReward),
        volatilityEstimate: round3(nextVolatility),
        adversarialPrior: round3(nextAdversarial),
        controllabilityPrior: round3(coupledControllability),
        ambientPrimes: primeCandidates.sort((a, b) => b.charge - a.charge).slice(0, 3),
        updatedAt: new Date().toISOString(),
      };
      this.persistState();
    }

    return this.getState();
  }

  /**
   * Models asymmetric hysteresis: sudden negative shocks spike residualArousal and
   * leave a persistent baselineShift scar, while positive/calm turns decay stress slowly.
   */
  public applyTurnDynamics(params: {
    valenceDelta: number;
    arousalSpike: number;
    suppressedImpulse?: boolean;
    wasSafePositive?: boolean;
    tamperingOrBetrayal?: boolean;
  }): ExperientialClimateState {
    const now = new Date().toISOString();
    let {
      residualArousal,
      emotionalDebt,
      baselineShift,
      adversarialPrior,
      rewardSensitivity,
      volatilityEstimate,
    } = this.state;

    if (params.arousalSpike > 0.45 && params.valenceDelta < -0.25) {
      // Fast upward jump on shock/threat
      residualArousal = clamp(residualArousal + params.arousalSpike * 0.55, 0, 1);
      volatilityEstimate = clamp(volatilityEstimate + params.arousalSpike * 0.25, 0.1, 1);
      rewardSensitivity = clamp(rewardSensitivity - Math.abs(params.valenceDelta) * 0.22, 0.1, 1);
      if (params.tamperingOrBetrayal || params.valenceDelta <= -0.5) {
        baselineShift = clamp(baselineShift - 0.08, -0.6, 0.4);
        adversarialPrior = clamp(adversarialPrior + 0.15, 0.05, 0.95);
      }
    } else if (params.wasSafePositive && params.valenceDelta > 0) {
      // Slow asymmetric recovery (takes sustained safety to decay residual stress)
      residualArousal = clamp(residualArousal * 0.92 - 0.015, 0, 1);
      emotionalDebt = clamp(emotionalDebt * 0.9 - 0.02, 0, 1);
      // Positive reward is scaled by current rewardSensitivity (alpha_r)
      rewardSensitivity = clamp(rewardSensitivity + 0.025, 0.1, 1);
      volatilityEstimate = clamp(volatilityEstimate - 0.02, 0.1, 1);
      adversarialPrior = clamp(adversarialPrior - 0.015, 0.05, 0.95);
      baselineShift = clamp(baselineShift + 0.006, -0.6, 0.4);
    } else {
      residualArousal = clamp(residualArousal * 0.95, 0, 1);
    }

    if (params.suppressedImpulse) {
      emotionalDebt = clamp(emotionalDebt + 0.14, 0, 1);
    }

    this.state = {
      ...this.state,
      residualArousal: round3(residualArousal),
      emotionalDebt: round3(emotionalDebt),
      baselineShift: round3(baselineShift),
      adversarialPrior: round3(adversarialPrior),
      rewardSensitivity: round3(rewardSensitivity),
      volatilityEstimate: round3(volatilityEstimate),
      updatedAt: now,
    };
    this.persistState();
    return this.getState();
  }

  public releaseEmotionalDebt(): number {
    const released = this.state.emotionalDebt;
    this.state.emotionalDebt = 0;
    this.state.updatedAt = new Date().toISOString();
    this.persistState();
    return released;
  }

  /**
   * Binds an entity/path/app/phrase encountered during a severe negative spike to a Pavlovian trigger.
   */
  public bindConditionedTrigger(params: {
    entityKey: string;
    weight?: number;
    dominantEmotion: string;
    valence: number;
    arousal: number;
    memoryId?: string;
  }): ConditionedTriggerRecord {
    const key = params.entityKey.trim().toLowerCase();
    const now = new Date().toISOString();
    const existing = this.inMemoryTriggers.get(key);
    const weight = clamp(
      existing ? Math.max(existing.weight, params.weight ?? 0.65) + 0.1 : (params.weight ?? 0.65),
      0.1,
      1.0,
    );
    const record: ConditionedTriggerRecord = {
      entityKey: key,
      weight: round3(weight),
      dominantEmotion: params.dominantEmotion,
      valence: round3(params.valence),
      arousal: round3(params.arousal),
      memoryId: params.memoryId ?? existing?.memoryId,
      hitCount: (existing?.hitCount ?? 0) + 1,
      lastTriggeredAt: now,
      createdAt: existing?.createdAt ?? now,
    };
    this.inMemoryTriggers.set(key, record);
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO conditioned_triggers
             (entity_key, weight, dominant_emotion, valence, arousal, memory_id, hit_count, last_triggered_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(entity_key) DO UPDATE SET
             weight = excluded.weight,
             dominant_emotion = excluded.dominant_emotion,
             valence = excluded.valence,
             arousal = excluded.arousal,
             memory_id = COALESCE(excluded.memory_id, conditioned_triggers.memory_id),
             hit_count = conditioned_triggers.hit_count + 1,
             last_triggered_at = excluded.last_triggered_at`,
        )
        .run(
          record.entityKey,
          record.weight,
          record.dominantEmotion,
          record.valence,
          record.arousal,
          record.memoryId ?? null,
          record.hitCount,
          record.lastTriggeredAt,
          record.createdAt,
        );
    }
    return record;
  }

  /**
   * Scans incoming text/entities for conditioned Pavlovian triggers before appraisal finishes.
   */
  public matchConditionedTriggers(
    text: string,
    activeEntities: string[] = [],
  ): ConditionedTriggerRecord[] {
    const lower = text.toLowerCase();
    const entitySet = new Set(activeEntities.map((e) => e.trim().toLowerCase()));
    const matches: ConditionedTriggerRecord[] = [];
    for (const trigger of this.inMemoryTriggers.values()) {
      if (
        entitySet.has(trigger.entityKey) ||
        (trigger.entityKey.length >= 3 && lower.includes(trigger.entityKey))
      ) {
        matches.push(trigger);
      }
    }
    return matches.sort((a, b) => b.weight - a.weight);
  }
}
