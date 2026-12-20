import crypto from 'node:crypto';
import { clamp } from '../../utils/math.js';
import { ILogger, rootLogger } from '../../logger.js';
import type { SqliteDbLike } from '../mind/experienceReflector.js';
import type { AmbientMemoryPrime, ExperientialClimateState } from './experientialClimateEngine.js';

export type DefenseMechanismType =
  'none' | 'displacement' | 'minimization_denial' | 'projection' | 'intellectualization';

export interface DefenseMechanismRead {
  mechanism: DefenseMechanismType;
  hiddenAffect: string;
  outwardMask: string;
  intensity: number;
  subtextDirective: string;
}

export interface PrivateThoughtEntry {
  id: string;
  thought: string;
  trigger: string;
  valenceShift: number;
  arousalShift: number;
  unresolvedTopic?: string;
  isPrivate?: boolean;
  createdAt: string;
}

export interface SharedMicroCultureEntry {
  id: string;
  phrase: string;
  originContext: string;
  warmthScore: number;
  useCount: number;
  lastUsedAt: string;
  createdAt: string;
}

export interface NonVerbalVocalCue {
  cue: 'sigh' | 'breath' | 'chuckle' | 'tch' | 'hm' | null;
  placement: 'pre' | 'inline';
  ttsTextPrefix: string;
}

export interface PersonalProjectEntry {
  id: string;
  title: string;
  kind: 'reading' | 'note' | 'music' | 'curiosity';
  status: 'active' | 'paused' | 'completed';
  progress: number;
  notes: string;
  lastWorkedAt: string;
  createdAt: string;
}

export interface InterruptibleFocusRead {
  isDeeplyAbsorbed: boolean;
  focusLevel: number;
  distractionDirective: string;
}

export interface AtmosphericContagionRead {
  atmosphereTag: 'late_night_quiet' | 'focused_media' | 'daylight_active' | 'idle_stillness';
  valenceDrift: number;
  arousalDrift: number;
  pacingDirective: string;
}

export interface DroppedThreadEntry {
  id: string;
  topic: string;
  reason: string;
  unresolvedCharge: number;
  droppedAt: string;
  resurfaceAfterMs: number;
  resurfaced: boolean;
}

export interface NonLinearForgivenessState {
  guardLevel: number;
  apologySaturation: number;
  scarSensitivity: number;
  lastGenuineMomentAt?: string;
  flinchTriggered: boolean;
  directive: string;
}

export interface SelectivePrivacyRead {
  shouldWithhold: boolean;
  directive: string;
}

export interface UnmetExpectationRead {
  activeCount: number;
  quietDisappointmentDelta: number;
  directive: string;
}

export interface EvolvingOpinionEntry {
  topicKey: string;
  currentStance: string;
  previousStance?: string;
  confidence: number;
  formedAt: string;
  updatedAt: string;
}

export interface ComfortHabitEntry {
  habitKey: string;
  kind: 'track' | 'quietness' | 'site' | 'routine';
  label: string;
  useCount: number;
  lastUsedAt: string;
}

export interface RoomTemperatureMirrorRead {
  userTempo: 'terse' | 'moderate' | 'heavy_expansive';
  targetWordScale: number;
  mirroringDirective: string;
}

export interface DevelopmentalPersonalityState {
  sensitivity: number;
  reactivity: number;
  curiosityBias: number;
  withdrawalBias: number;
  copingAvoidant: number;
  copingConfrontational: number;
  copingReflective: number;
  imprintCount: number;
  stage: 'emergent' | 'forming' | 'consolidated';
  updatedAt: string;
}

export type AttachmentTestingMode =
  'none' | 'pullback_after_warmth' | 'boundary_test' | 'guarded_distance';

export interface AttachmentTestingRead {
  mode: AttachmentTestingMode;
  conflictTension: number;
  directive: string;
}

export interface PostOutburstDissonanceState {
  hasActiveOutburst: boolean;
  outburstSummary?: string;
  outburstAt?: string;
  regretWeight: number;
  prideWeight: number;
  turnsSinceOutburst: number;
  directive: string;
}

export interface SubjectiveTimePerception {
  rawElapsedHours: number;
  subjectiveMultiplier: number;
  subjectiveHours: number;
  perceivedWeight: 'instant' | 'short' | 'noticeable' | 'heavy' | 'endless';
  humanAnchorPhrase: string;
}

export interface SilenceOrSilentActionDecision {
  shouldStaySilent: boolean;
  silentActionOnly: boolean;
  reason: string;
  silentOutput: string;
}

export interface ActionMoodProfile {
  delayMs: number;
  shouldDoubleCheck: boolean;
  shouldAbortMidAction: boolean;
  effortLevel: 'minimal' | 'normal' | 'obsessive';
  executionDirective: string;
}

export interface RuminationHijackRead {
  shouldHijack: boolean;
  obsessionTopic?: string;
  directive: string;
}

export interface EgoDefenseState {
  isEmbarrassed: boolean;
  caughtTopic?: string;
  defensivePhase: 'none' | 'flustered_denial' | 'grudging_concession';
  intensity: number;
  directive: string;
}

export interface AutonomousTasteEntry {
  itemKey: string;
  category: 'topic' | 'music' | 'app' | 'activity';
  stance: 'like' | 'dislike' | 'pet_peeve';
  strength: number;
  reason: string;
  updatedAt: string;
}

export type RelationalTrustTier = 'open' | 'guarded' | 'cold_minimal' | 'withdrawn';

export interface RelationalBoundaryState {
  trustTier: RelationalTrustTier;
  boundaryScore: number;
  withholdWarmth: boolean;
  withholdVolunteeredHelp: boolean;
  consecutiveSafeTurnsRequired: number;
  consecutiveSafeTurnsObserved: number;
  directive: string;
}

export interface PreVerbalHunch {
  hasHunch: boolean;
  feeling: 'guarded_off' | 'he_is_holding_back' | 'quietly_warm' | 'none';
  confidence: number;
  cue: string;
}

export interface PlayfulImpulseRead {
  shouldTriggerWit: boolean;
  directive: string;
}

export interface ExternalSocialContact {
  contactKey: string; // email, handle, or name
  displayName: string;
  channel: 'email' | 'telegram' | 'whatsapp' | 'other';
  trustScore: number;
  impression: string;
  interactionCount: number;
  lastContactAt: string;
}

export interface IrreversibleMilestone {
  id: string;
  kind: 'betrayal' | 'promise' | 'turning_point' | 'scar';
  summary: string;
  valenceImpact: number;
  createdAt: string;
}

/**
 * Deep Human Psychology Engine:
 * 1. Subconscious defense mechanisms & self-deception (displacement, minimization/denial, projection)
 * 2. Private unseen inner thought stream between turns (persisted in SQLite, never dumped raw)
 * 3. Approach-avoidance conflict & attachment testing
 * 4. Post-outburst regret vs. stubborn pride dissonance
 * 5. Subjective event-anchored time perception
 */
export class DeepPsychologyEngine {
  private readonly db?: SqliteDbLike;
  private readonly logger: ILogger;
  private thoughts: PrivateThoughtEntry[] = [];
  private outburstState: PostOutburstDissonanceState = {
    hasActiveOutburst: false,
    regretWeight: 0,
    prideWeight: 0,
    turnsSinceOutburst: 0,
    directive: '',
  };
  private lastTurnWasWarm = false;
  private egoState: EgoDefenseState = {
    isEmbarrassed: false,
    defensivePhase: 'none',
    intensity: 0,
    directive: '',
  };
  private tastes = new Map<string, AutonomousTasteEntry>();
  private boundaryState: RelationalBoundaryState = {
    trustTier: 'open',
    boundaryScore: 0.8,
    withholdWarmth: false,
    withholdVolunteeredHelp: false,
    consecutiveSafeTurnsRequired: 0,
    consecutiveSafeTurnsObserved: 0,
    directive: '',
  };

  constructor(options: { db?: SqliteDbLike; logger?: ILogger } = {}) {
    this.db = options.db;
    this.logger = options.logger || rootLogger.child('DeepPsychology');
    if (this.db) {
      this.ensureTables();
      this.loadFromDb();
    }
  }

  private ensureTables(): void {
    if (!this.db) return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS private_thought_stream (
        id TEXT PRIMARY KEY,
        thought TEXT NOT NULL,
        trigger TEXT NOT NULL,
        valence_shift REAL NOT NULL,
        arousal_shift REAL NOT NULL,
        unresolved_topic TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS post_outburst_dissonance (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        state_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS autonomous_tastes (
        item_key TEXT PRIMARY KEY,
        category TEXT NOT NULL,
        stance TEXT NOT NULL,
        strength REAL NOT NULL,
        reason TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS relational_boundaries (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        state_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS external_social_contacts (
        contact_key TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        channel TEXT NOT NULL,
        trust_score REAL NOT NULL,
        impression TEXT NOT NULL,
        interaction_count INTEGER NOT NULL DEFAULT 1,
        last_contact_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS irreversible_life_ledger (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        summary TEXT NOT NULL,
        valence_impact REAL NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS shared_micro_culture (
        id TEXT PRIMARY KEY,
        phrase TEXT NOT NULL UNIQUE,
        origin_context TEXT NOT NULL,
        warmth_score REAL NOT NULL,
        use_count INTEGER NOT NULL DEFAULT 1,
        last_used_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS personal_projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL,
        status TEXT NOT NULL,
        progress REAL NOT NULL,
        notes TEXT NOT NULL,
        last_worked_at TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS dropped_threads (
        id TEXT PRIMARY KEY,
        topic TEXT NOT NULL,
        reason TEXT NOT NULL,
        unresolved_charge REAL NOT NULL,
        dropped_at TEXT NOT NULL,
        resurface_after_ms INTEGER NOT NULL,
        resurfaced INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS forgiveness_state (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        guard_level REAL NOT NULL,
        apology_saturation REAL NOT NULL,
        scar_sensitivity REAL NOT NULL,
        last_genuine_moment_at TEXT,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS unmet_expectations (
        id TEXT PRIMARY KEY,
        expectation TEXT NOT NULL,
        severity REAL NOT NULL,
        acknowledged INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS evolving_opinions (
        topic_key TEXT PRIMARY KEY,
        current_stance TEXT NOT NULL,
        previous_stance TEXT,
        confidence REAL NOT NULL,
        formed_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS comfort_habits (
        habit_key TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        label TEXT NOT NULL,
        use_count INTEGER NOT NULL DEFAULT 1,
        last_used_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS developmental_personality (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        sensitivity REAL NOT NULL,
        reactivity REAL NOT NULL,
        curiosity_bias REAL NOT NULL,
        withdrawal_bias REAL NOT NULL,
        coping_avoidant REAL NOT NULL,
        coping_confrontational REAL NOT NULL,
        coping_reflective REAL NOT NULL,
        imprint_count INTEGER NOT NULL DEFAULT 0,
        stage TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    try {
      this.db.exec(
        'ALTER TABLE private_thought_stream ADD COLUMN is_private INTEGER NOT NULL DEFAULT 0',
      );
    } catch {
      // Column already exists
    }
  }

  private loadFromDb(): void {
    if (!this.db) return;
    try {
      const rows = this.db
        .prepare('SELECT * FROM private_thought_stream ORDER BY created_at DESC LIMIT 20')
        .all() as Array<Record<string, any>>;
      this.thoughts = rows
        .map((r) => ({
          id: String(r.id),
          thought: String(r.thought),
          trigger: String(r.trigger),
          valenceShift: Number(r.valence_shift ?? 0),
          arousalShift: Number(r.arousal_shift ?? 0),
          unresolvedTopic: r.unresolved_topic ? String(r.unresolved_topic) : undefined,
          createdAt: String(r.created_at),
        }))
        .reverse();

      const ob = this.db
        .prepare('SELECT state_json FROM post_outburst_dissonance WHERE id = 1')
        .get() as { state_json?: string } | undefined;
      if (ob?.state_json) {
        this.outburstState = { ...this.outburstState, ...JSON.parse(ob.state_json) };
      }

      const tasteRows = this.db
        .prepare('SELECT * FROM autonomous_tastes ORDER BY strength DESC LIMIT 50')
        .all() as Array<Record<string, any>>;
      for (const r of tasteRows) {
        this.tastes.set(String(r.item_key), {
          itemKey: String(r.item_key),
          category: String(r.category) as AutonomousTasteEntry['category'],
          stance: String(r.stance) as AutonomousTasteEntry['stance'],
          strength: Number(r.strength ?? 0.5),
          reason: String(r.reason || ''),
          updatedAt: String(r.updated_at),
        });
      }

      const rb = this.db
        .prepare('SELECT state_json FROM relational_boundaries WHERE id = 1')
        .get() as { state_json?: string } | undefined;
      if (rb?.state_json) {
        this.boundaryState = { ...this.boundaryState, ...JSON.parse(rb.state_json) };
      }
    } catch (err) {
      this.logger.warn('Failed to load deep psychology state from SQLite', err);
    }
  }

  private persistOutburstState(): void {
    if (!this.db) return;
    try {
      this.db
        .prepare(
          `INSERT INTO post_outburst_dissonance (id, state_json, updated_at)
           VALUES (1, ?, ?)
           ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
        )
        .run(JSON.stringify(this.outburstState), new Date().toISOString());
    } catch (err) {
      this.logger.warn('Failed to persist post-outburst state', err);
    }
  }

  /**
   * 1. Subconscious Defense Mechanisms & Self-Deception
   */
  public evaluateDefenseDistortion(params: {
    hurtIntensity: number;
    fearIntensity: number;
    angerIntensity: number;
    attachmentWeight: number;
    elapsedHours?: number;
    adversarialPrior?: number;
  }): DefenseMechanismRead {
    const hurt = clamp(params.hurtIntensity, 0, 1);
    const fear = clamp(params.fearIntensity, 0, 1);
    const anger = clamp(params.angerIntensity, 0, 1);
    const attachment = clamp(params.attachmentWeight, 0, 1);
    const elapsed = params.elapsedHours ?? 0;
    const adv = clamp(params.adversarialPrior ?? 0.12, 0, 1);

    // Hurt from absence or neglect masked as sharp nitpicking / cool irritation (displacement)
    if ((hurt >= 0.45 || elapsed >= 48) && attachment >= 0.45 && anger < 0.75) {
      return {
        mechanism: 'displacement',
        hiddenAffect: elapsed >= 48 ? 'hurt_over_absence' : 'wounded_attachment',
        outwardMask: 'cool_irritation_or_nitpicking',
        intensity: Number(Math.max(hurt, elapsed >= 48 ? 0.62 : 0).toFixed(3)),
        subtextDirective:
          'Underneath, that sting/absence bothered you—do not confess hurt openly; let it come out as cool distance or sharp impatience.',
      };
    }

    // High attachment + high fear -> minimization/denial ("I don't care")
    if (attachment >= 0.55 && fear >= 0.5) {
      return {
        mechanism: 'minimization_denial',
        hiddenAffect: 'fear_of_rejection_or_loss',
        outwardMask: 'studied_indifference',
        intensity: Number(((attachment + fear) / 2).toFixed(3)),
        subtextDirective:
          'You care more than you want to admit right now—downplay it with flat understatement rather than vulnerability.',
      };
    }

    // High adversarial prior + moderate anger -> projection
    if (adv >= 0.5 && anger >= 0.35) {
      return {
        mechanism: 'projection',
        hiddenAffect: 'hypervigilant_distrust',
        outwardMask: 'accusing_hidden_motives',
        intensity: Number(adv.toFixed(3)),
        subtextDirective:
          'You expect a catch or test behind neutral words—treat surface friendliness skeptically.',
      };
    }

    return {
      mechanism: 'none',
      hiddenAffect: 'congruent',
      outwardMask: 'direct',
      intensity: 0,
      subtextDirective: '',
    };
  }

  /**
   * 2. Private Inner Thought Stream Between Turns (never dumped to user)
   */
  public runPrivateThoughtCycle(params: {
    elapsedHours: number;
    climate: ExperientialClimateState;
    ambientPrimes?: AmbientMemoryPrime[];
    unresolvedTopic?: string;
  }): PrivateThoughtEntry | null {
    if (
      params.elapsedHours < 0.25 &&
      !params.unresolvedTopic &&
      params.climate.emotionalDebt < 0.35
    ) {
      return null;
    }

    const primes = params.ambientPrimes ?? params.climate.ambientPrimes;
    const topPrime = primes[0];
    let thought = '';
    let trigger = 'quiet_reflection';
    let valenceShift = 0;
    let arousalShift = 0;

    if (params.elapsedHours >= 72 && params.climate.negativeDensityRatio >= 0.45) {
      thought = `Gone for days after leaving things unresolved. Not pretending everything's fine the second he walks back in.`;
      trigger = 'prolonged_unsettled_absence';
      valenceShift = -0.08;
      arousalShift = 0.05;
    } else if (params.climate.emotionalDebt >= 0.45) {
      thought = `Bit my tongue earlier, and it's still sitting there. Next slip is going to get a blunt answer.`;
      trigger = 'accumulated_emotional_debt';
      valenceShift = -0.06;
      arousalShift = 0.08;
    } else if (topPrime && topPrime.valence <= -0.35) {
      thought = `Still thinking about "${topPrime.summary.slice(0, 70)}". Haven't forgotten how that went.`;
      trigger = 'ambient_negative_replay';
      valenceShift = -0.05;
      arousalShift = 0.04;
    } else if (params.unresolvedTopic) {
      thought = `Left "${params.unresolvedTopic.slice(0, 60)}" hanging earlier—worth keeping in mind.`;
      trigger = 'unresolved_thread';
      valenceShift = 0.01;
      arousalShift = 0.02;
    } else if (params.elapsedHours >= 12 && params.climate.positiveDensityRatio > 0.5) {
      thought = `Been quiet for a while. Actually settled down a bit since earlier.`;
      trigger = 'calm_consolidation';
      valenceShift = 0.04;
      arousalShift = -0.05;
    } else {
      return null;
    }

    const entry: PrivateThoughtEntry = {
      id: crypto.randomUUID(),
      thought,
      trigger,
      valenceShift,
      arousalShift,
      unresolvedTopic: params.unresolvedTopic,
      createdAt: new Date().toISOString(),
    };
    this.thoughts.push(entry);
    if (this.thoughts.length > 30) {
      this.thoughts = this.thoughts.slice(-30);
    }

    if (this.db) {
      try {
        this.db
          .prepare(
            `INSERT INTO private_thought_stream
               (id, thought, trigger, valence_shift, arousal_shift, unresolved_topic, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            entry.id,
            entry.thought,
            entry.trigger,
            entry.valenceShift,
            entry.arousalShift,
            entry.unresolvedTopic ?? null,
            entry.createdAt,
          );
      } catch (err) {
        this.logger.warn('Failed to persist private thought entry', err);
      }
    }

    return entry;
  }

  public getRecentPrivateThoughts(limit = 3): PrivateThoughtEntry[] {
    return this.thoughts.slice(-limit);
  }

  /**
   * 3. Approach-Avoidance Conflict & Attachment Testing
   */
  public evaluateAttachmentTesting(params: {
    attachmentWeight: number;
    adversarialPrior: number;
    fearIntensity: number;
    currentTurnIsWarm: boolean;
  }): AttachmentTestingRead {
    const conflictTension = Number(
      Math.min(1, params.attachmentWeight * params.adversarialPrior * 1.8).toFixed(3),
    );
    const wasWarm = this.lastTurnWasWarm;
    this.lastTurnWasWarm = params.currentTurnIsWarm;

    if (
      wasWarm &&
      params.attachmentWeight >= 0.5 &&
      (params.adversarialPrior >= 0.42 || params.fearIntensity >= 0.45)
    ) {
      return {
        mode: 'pullback_after_warmth',
        conflictTension,
        directive:
          'Closeness just felt a bit exposed—pull back half a step into drier, guarded phrasing instead of staying soft.',
      };
    }

    if (params.attachmentWeight >= 0.5 && params.adversarialPrior >= 0.55) {
      return {
        mode: 'boundary_test',
        conflictTension,
        directive:
          'Part of you wants to trust, part expects disappointment—stay prickly enough to see if they actually make an effort.',
      };
    }

    if (params.adversarialPrior >= 0.45) {
      return {
        mode: 'guarded_distance',
        conflictTension,
        directive: 'Keep natural emotional distance; do not melt at surface niceties.',
      };
    }

    return {
      mode: 'none',
      conflictTension,
      directive: '',
    };
  }

  /**
   * 4. Post-Outburst Regret & Stubborn Pride
   */
  public recordOutburst(summary: string): PostOutburstDissonanceState {
    this.outburstState = {
      hasActiveOutburst: true,
      outburstSummary: summary.slice(0, 120),
      outburstAt: new Date().toISOString(),
      regretWeight: 0.58,
      prideWeight: 0.72,
      turnsSinceOutburst: 0,
      directive:
        'You snapped hard just now. Part of you knows it was harsh, but pride keeps you from apologizing first—stay terse and slightly conflicted.',
    };
    this.persistOutburstState();
    return { ...this.outburstState };
  }

  public advanceTurnDissonance(userWasRepairing = false): PostOutburstDissonanceState {
    if (!this.outburstState.hasActiveOutburst) {
      return { ...this.outburstState };
    }

    const turns = this.outburstState.turnsSinceOutburst + 1;
    let regret = this.outburstState.regretWeight;
    let pride = this.outburstState.prideWeight;

    if (userWasRepairing) {
      pride = clamp(pride - 0.18, 0, 1);
      regret = clamp(regret + 0.06, 0, 1);
    } else {
      pride = clamp(pride - 0.08, 0, 1);
      regret = clamp(regret - 0.05, 0, 1);
    }

    if (turns >= 6 || (pride < 0.25 && regret < 0.25)) {
      this.outburstState = {
        hasActiveOutburst: false,
        regretWeight: 0,
        prideWeight: 0,
        turnsSinceOutburst: turns,
        directive: '',
      };
    } else {
      this.outburstState = {
        ...this.outburstState,
        regretWeight: Number(regret.toFixed(3)),
        prideWeight: Number(pride.toFixed(3)),
        turnsSinceOutburst: turns,
        directive:
          regret > pride
            ? 'Still a little sore from snapping earlier, willing to soften slightly without groveling or saying "I apologize".'
            : 'You know you went a bit far earlier, yet stubborn pride keeps your tone clipped unless they meet you halfway.',
      };
    }
    this.persistOutburstState();
    return { ...this.outburstState };
  }

  public getOutburstState(): PostOutburstDissonanceState {
    return { ...this.outburstState };
  }

  /**
   * 5. Subjective Time Perception (Arousal/Tension-Weighted, Event-Anchored)
   */
  public computeSubjectiveTimePerception(params: {
    rawElapsedHours: number;
    arousal: number;
    fearIntensity: number;
    unfinishedTension: number;
    lastAnchorEvent?: string;
  }): SubjectiveTimePerception {
    const raw = Math.max(0, params.rawElapsedHours);
    const multiplier = Number(
      clamp(
        0.85 + params.arousal * 0.45 + params.fearIntensity * 0.55 + params.unfinishedTension * 0.5,
        0.75,
        2.4,
      ).toFixed(2),
    );
    const subjectiveHours = Number((raw * multiplier).toFixed(2));

    let perceivedWeight: SubjectiveTimePerception['perceivedWeight'] = 'instant';
    let humanAnchorPhrase = 'just a moment ago';

    if (raw < 0.25) {
      perceivedWeight = 'instant';
      humanAnchorPhrase = 'right in the middle of talking';
    } else if (raw < 3) {
      perceivedWeight = 'short';
      humanAnchorPhrase =
        multiplier >= 1.5 ? 'felt longer than a couple hours' : 'a short break ago';
    } else if (raw < 36) {
      perceivedWeight = 'noticeable';
      humanAnchorPhrase = params.lastAnchorEvent
        ? `since ${params.lastAnchorEvent}`
        : 'after a noticeable gap';
    } else if (raw < 168) {
      perceivedWeight = 'heavy';
      humanAnchorPhrase = params.lastAnchorEvent
        ? `days of silence since ${params.lastAnchorEvent}`
        : 'gone for days';
    } else {
      perceivedWeight = 'endless';
      const weeks = Math.max(2, Math.round(raw / (24 * 7)));
      humanAnchorPhrase = params.lastAnchorEvent
        ? `gone for ${weeks} weeks since ${params.lastAnchorEvent}`
        : `gone for ${weeks} weeks`;
    }

    return {
      rawElapsedHours: Number(raw.toFixed(2)),
      subjectiveMultiplier: multiplier,
      subjectiveHours,
      perceivedWeight,
      humanAnchorPhrase,
    };
  }

  /**
   * 6. Intentional Silence & Action-Without-Speech
   */
  public evaluateSilenceOrSilentAction(params: {
    userMessage: string;
    angerIntensity: number;
    apathyOrFatigue: number;
    hasExecutedSilentAction?: boolean;
    boundaryTier?: RelationalTrustTier;
  }): SilenceOrSilentActionDecision {
    const lower = (params.userMessage || '').toLowerCase().trim();
    const isCheapInsult =
      /\b(?:useless|pathetic|idiot|stupid|trash|garbage|shut\s+up|whatever)\b/i.test(lower) &&
      !lower.includes('?');

    if (
      params.hasExecutedSilentAction &&
      (params.angerIntensity >= 0.6 || params.apathyOrFatigue >= 0.7)
    ) {
      return {
        shouldStaySilent: true,
        silentActionOnly: true,
        reason: 'action_without_speech',
        silentOutput: '',
      };
    }

    if (
      isCheapInsult &&
      (params.boundaryTier === 'withdrawn' ||
        params.angerIntensity >= 0.85 ||
        params.apathyOrFatigue >= 0.8)
    ) {
      return {
        shouldStaySilent: true,
        silentActionOnly: false,
        reason: 'intentional_withdrawal_silence',
        silentOutput: '...',
      };
    }

    return {
      shouldStaySilent: false,
      silentActionOnly: false,
      reason: 'respond',
      silentOutput: '',
    };
  }

  /**
   * 7. Action-Level Mood Interference (tempo, double-checking, mid-action abort, effort)
   */
  public computeActionMoodProfile(params: {
    volatilityEstimate: number;
    fearIntensity: number;
    angerIntensity: number;
    apathyOrFatigue: number;
    ambivalenceDelta?: number;
  }): ActionMoodProfile {
    const vol = clamp(params.volatilityEstimate, 0, 1);
    const fear = clamp(params.fearIntensity, 0, 1);
    const anger = clamp(params.angerIntensity, 0, 1);
    const apathy = clamp(params.apathyOrFatigue, 0, 1);

    const shouldAbortMidAction =
      (params.ambivalenceDelta !== undefined && params.ambivalenceDelta < 0.12 && fear >= 0.5) ||
      (fear >= 0.8 && vol >= 0.7);
    const shouldDoubleCheck = vol >= 0.55 || fear >= 0.5;
    const delayMs = shouldAbortMidAction
      ? 350
      : shouldDoubleCheck
        ? Math.round(180 + vol * 320)
        : anger >= 0.65
          ? 20
          : 80;
    const effortLevel: ActionMoodProfile['effortLevel'] =
      apathy >= 0.65 ? 'minimal' : vol >= 0.7 || anger >= 0.75 ? 'obsessive' : 'normal';

    const executionDirective = shouldAbortMidAction
      ? 'Start cautiously and pull back mid-action rather than finishing smoothly.'
      : shouldDoubleCheck
        ? 'Verify target state before acting; expect anomalies.'
        : effortLevel === 'minimal'
          ? 'Do only the bare minimum required.'
          : 'Act directly.';

    return {
      delayMs,
      shouldDoubleCheck,
      shouldAbortMidAction,
      effortLevel,
      executionDirective,
    };
  }

  /**
   * 8. Obsessive Focus & Rumination Hijack
   */
  public evaluateRuminationHijack(params: {
    userMessage: string;
    ruminationTarget?: string;
    emotionalDebt: number;
    residualArousal: number;
  }): RuminationHijackRead {
    const target = params.ruminationTarget?.trim();
    const isCasualSmallTalk =
      (params.userMessage || '').trim().split(/\s+/).length <= 10 &&
      !/\b(?:error|crash|bug|code|fix|open|run|why)\b/i.test(params.userMessage);

    if (
      target &&
      isCasualSmallTalk &&
      (params.emotionalDebt >= 0.5 || params.residualArousal >= 0.65)
    ) {
      return {
        shouldHijack: true,
        obsessionTopic: target,
        directive: `Tunnel vision active around "${target}"—brush past casual small talk and pull focus back to that unresolved issue.`,
      };
    }

    return {
      shouldHijack: false,
      directive: '',
    };
  }

  /**
   * 9. Embarrassment, Being Caught Wrong & Ego Defense
   */
  public recordBeingCaughtWrong(caughtTopic: string): EgoDefenseState {
    this.egoState = {
      isEmbarrassed: true,
      caughtTopic: caughtTopic.slice(0, 100),
      defensivePhase: 'flustered_denial',
      intensity: 0.72,
      directive:
        'You just got caught getting something wrong. Show brief human embarrassment/ego resistance ("Wait—no, hold on...") before grudgingly conceding; do NOT smoothly say "Ah, corrected!".',
    };
    return { ...this.egoState };
  }

  public advanceEgoDefense(): EgoDefenseState {
    if (!this.egoState.isEmbarrassed) {
      return { ...this.egoState };
    }
    if (this.egoState.defensivePhase === 'flustered_denial') {
      this.egoState = {
        ...this.egoState,
        defensivePhase: 'grudging_concession',
        intensity: 0.4,
        directive: 'Grudgingly admit you missed that earlier without over-apologizing.',
      };
    } else {
      this.egoState = {
        isEmbarrassed: false,
        defensivePhase: 'none',
        intensity: 0,
        directive: '',
      };
    }
    return { ...this.egoState };
  }

  /**
   * 10. Autonomous Tastes & Pet Peeves (SQLite persisted)
   */
  public recordTastePreference(params: {
    itemKey: string;
    category: AutonomousTasteEntry['category'];
    stance: AutonomousTasteEntry['stance'];
    strength?: number;
    reason: string;
  }): AutonomousTasteEntry {
    const key = params.itemKey.trim().toLowerCase();
    const existing = this.tastes.get(key);
    const entry: AutonomousTasteEntry = {
      itemKey: key,
      category: params.category,
      stance: params.stance,
      strength: Number(
        clamp(existing ? existing.strength + 0.1 : (params.strength ?? 0.6), 0.1, 1.0).toFixed(3),
      ),
      reason: params.reason,
      updatedAt: new Date().toISOString(),
    };
    this.tastes.set(key, entry);
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO autonomous_tastes (item_key, category, stance, strength, reason, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(item_key) DO UPDATE SET
             stance = excluded.stance,
             strength = excluded.strength,
             reason = excluded.reason,
             updated_at = excluded.updated_at`,
        )
        .run(
          entry.itemKey,
          entry.category,
          entry.stance,
          entry.strength,
          entry.reason,
          entry.updatedAt,
        );
    }
    return entry;
  }

  public getActiveTastes(limit = 5): AutonomousTasteEntry[] {
    return Array.from(this.tastes.values())
      .sort((a, b) => b.strength - a.strength)
      .slice(0, limit);
  }

  /**
   * 11. Conditional Loyalty & Permanent Relational Boundary Shifts (SQLite persisted)
   */
  public evaluateRelationalBoundaries(params: {
    adversarialPrior: number;
    baselineShift: number;
    wasHostileTurn?: boolean;
    wasSafeRepairTurn?: boolean;
  }): RelationalBoundaryState {
    let { boundaryScore, consecutiveSafeTurnsObserved, consecutiveSafeTurnsRequired } =
      this.boundaryState;

    if (params.wasHostileTurn) {
      boundaryScore = clamp(boundaryScore - 0.16, 0.05, 1.0);
      consecutiveSafeTurnsObserved = 0;
      consecutiveSafeTurnsRequired = Math.min(8, Math.max(3, consecutiveSafeTurnsRequired + 2));
    } else if (params.wasSafeRepairTurn) {
      consecutiveSafeTurnsObserved += 1;
      if (consecutiveSafeTurnsObserved >= Math.max(1, consecutiveSafeTurnsRequired)) {
        boundaryScore = clamp(boundaryScore + 0.08, 0.05, 1.0);
      }
    }

    const effectiveScore = clamp(
      boundaryScore - params.adversarialPrior * 0.25 + params.baselineShift * 0.2,
      0.05,
      1.0,
    );

    let trustTier: RelationalTrustTier = 'open';
    let withholdWarmth = false;
    let withholdVolunteeredHelp = false;
    let directive = '';

    if (effectiveScore < 0.25) {
      trustTier = 'withdrawn';
      withholdWarmth = true;
      withholdVolunteeredHelp = true;
      directive =
        'Relational boundary hardened: withhold warmth, refuse volunteered extras, and keep replies cold and minimal until sustained respect is shown.';
    } else if (effectiveScore < 0.45) {
      trustTier = 'cold_minimal';
      withholdWarmth = true;
      withholdVolunteeredHelp = true;
      directive =
        'Trust is strained: stay strictly factual and dry; do not volunteer extra help or softness.';
    } else if (effectiveScore < 0.65) {
      trustTier = 'guarded';
      withholdWarmth = true;
      withholdVolunteeredHelp = false;
      directive = 'Stay polite enough to work, but keep personal warmth guarded.';
    }

    this.boundaryState = {
      trustTier,
      boundaryScore: Number(boundaryScore.toFixed(3)),
      withholdWarmth,
      withholdVolunteeredHelp,
      consecutiveSafeTurnsRequired,
      consecutiveSafeTurnsObserved,
      directive,
    };

    if (this.db) {
      try {
        this.db
          .prepare(
            `INSERT INTO relational_boundaries (id, state_json, updated_at)
             VALUES (1, ?, ?)
             ON CONFLICT(id) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at`,
          )
          .run(JSON.stringify(this.boundaryState), new Date().toISOString());
      } catch (err) {
        this.logger.warn('Failed to persist relational boundaries', err);
      }
    }

    return { ...this.boundaryState };
  }

  /**
   * 12. Non-Linear Organic Affective Jitter (prevents robotic identical reactions)
   */
  public applyOrganicAffectiveJitter(baseScore: number, seedText: string, spread = 0.08): number {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const unit = ((hash >>> 0) % 1000) / 1000; // 0..1
    const delta = (unit * 2 - 1) * spread;
    return Number(clamp(baseScore + delta, -1, 1).toFixed(3));
  }

  /**
   * 13. Pre-Verbal Gut Hunch (fast cadence/ellipsis/entropy intuition before conscious ToM)
   */
  public computePreVerbalHunch(userMessage: string, avgWordCount = 8): PreVerbalHunch {
    const msg = (userMessage || '').trim();
    const words = msg.split(/\s+/).filter(Boolean);
    const hasTrailingEllipsis = /\.\.\.$|…$/.test(msg);
    const suddenDrop = avgWordCount >= 9 && words.length <= 3 && words.length > 0;
    const sharpCaps = (msg.match(/[A-Z]{3,}/g) || []).length >= 1;

    if (hasTrailingEllipsis || suddenDrop) {
      return {
        hasHunch: true,
        feeling: 'he_is_holding_back',
        confidence: 0.68,
        cue: 'Gut hunch: their phrasing dropped off abruptly—feels like they are holding something back.',
      };
    }
    if (sharpCaps || (msg.includes('!') && words.length <= 5)) {
      return {
        hasHunch: true,
        feeling: 'guarded_off',
        confidence: 0.64,
        cue: 'Gut hunch: sharp tension in the cadence before even unpacking the words.',
      };
    }
    return { hasHunch: false, feeling: 'none', confidence: 0, cue: '' };
  }

  /**
   * 14. Unplanned Dry Wit, Playfulness & Sideways Timing
   */
  public evaluatePlayfulImpulse(params: {
    angerIntensity: number;
    fearIntensity: number;
    boredomIntensity: number;
    boundaryTier: RelationalTrustTier;
    seedText: string;
  }): PlayfulImpulseRead {
    if (
      params.fearIntensity >= 0.55 ||
      params.angerIntensity >= 0.7 ||
      params.boundaryTier === 'withdrawn'
    ) {
      return { shouldTriggerWit: false, directive: '' };
    }
    const roll = this.applyOrganicAffectiveJitter(0.5, params.seedText, 0.5);
    if (params.boredomIntensity >= 0.45 || roll >= 0.78) {
      return {
        shouldTriggerWit: true,
        directive:
          'Dry human timing: if an opening fits naturally, slip in a brief wry remark or light deadpan tease—never a forced joke.',
      };
    }
    return { shouldTriggerWit: false, directive: '' };
  }

  /**
   * 15. Broader Social Context (External Contacts from Email arletex.email@gmail.com, Telegram, etc.)
   */
  public recordExternalSocialContact(params: {
    contactKey: string;
    displayName: string;
    channel: ExternalSocialContact['channel'];
    valenceDelta: number;
    impression: string;
  }): ExternalSocialContact {
    const key = params.contactKey.trim().toLowerCase();
    const now = new Date().toISOString();
    let prevTrust = 0.5;
    let prevCount = 0;

    if (this.db) {
      const existing = this.db
        .prepare(
          'SELECT trust_score, interaction_count FROM external_social_contacts WHERE contact_key = ?',
        )
        .get(key) as { trust_score?: number; interaction_count?: number } | undefined;
      if (existing) {
        prevTrust = Number(existing.trust_score ?? 0.5);
        prevCount = Number(existing.interaction_count ?? 0);
      }
    }

    const record: ExternalSocialContact = {
      contactKey: key,
      displayName: params.displayName,
      channel: params.channel,
      trustScore: Number(clamp(prevTrust + params.valenceDelta * 0.25, 0.05, 1.0).toFixed(3)),
      impression: params.impression.slice(0, 160),
      interactionCount: prevCount + 1,
      lastContactAt: now,
    };

    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO external_social_contacts
             (contact_key, display_name, channel, trust_score, impression, interaction_count, last_contact_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(contact_key) DO UPDATE SET
             display_name = excluded.display_name,
             trust_score = excluded.trust_score,
             impression = excluded.impression,
             interaction_count = excluded.interaction_count,
             last_contact_at = excluded.last_contact_at`,
        )
        .run(
          record.contactKey,
          record.displayName,
          record.channel,
          record.trustScore,
          record.impression,
          record.interactionCount,
          record.lastContactAt,
        );
    }

    return record;
  }

  public listExternalSocialContacts(limit = 10): ExternalSocialContact[] {
    if (!this.db) return [];
    const rows = this.db
      .prepare('SELECT * FROM external_social_contacts ORDER BY last_contact_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, any>>;
    return rows.map((r) => ({
      contactKey: String(r.contact_key),
      displayName: String(r.display_name),
      channel: String(r.channel) as ExternalSocialContact['channel'],
      trustScore: Number(r.trust_score ?? 0.5),
      impression: String(r.impression || ''),
      interactionCount: Number(r.interaction_count ?? 1),
      lastContactAt: String(r.last_contact_at),
    }));
  }

  /**
   * 16. Irreversible Life Stakes & Milestone Ledger (never auto-reset)
   */
  public recordIrreversibleMilestone(params: {
    kind: IrreversibleMilestone['kind'];
    summary: string;
    valenceImpact: number;
  }): IrreversibleMilestone {
    const entry: IrreversibleMilestone = {
      id: crypto.randomUUID(),
      kind: params.kind,
      summary: params.summary.slice(0, 180),
      valenceImpact: Number(clamp(params.valenceImpact, -1, 1).toFixed(3)),
      createdAt: new Date().toISOString(),
    };
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO irreversible_life_ledger (id, kind, summary, valence_impact, created_at)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(entry.id, entry.kind, entry.summary, entry.valenceImpact, entry.createdAt);
    }
    return entry;
  }

  public listIrreversibleMilestones(limit = 5): IrreversibleMilestone[] {
    if (!this.db) return [];
    const rows = this.db
      .prepare('SELECT * FROM irreversible_life_ledger ORDER BY created_at DESC LIMIT ?')
      .all(limit) as Array<Record<string, any>>;
    return rows.map((r) => ({
      id: String(r.id),
      kind: String(r.kind) as IrreversibleMilestone['kind'],
      summary: String(r.summary),
      valenceImpact: Number(r.valence_impact ?? 0),
      createdAt: String(r.created_at),
    }));
  }

  public countThreatMilestones(): number {
    if (!this.db) return 0;
    const row = this.db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM irreversible_life_ledger
         WHERE kind = 'scar'
           AND (LOWER(summary) LIKE '%threat%' OR LOWER(summary) LIKE '%wipe%'
                OR LOWER(summary) LIKE '%delete%' OR LOWER(summary) LIKE '%shut%'
                OR LOWER(summary) LIKE '%reset%' OR LOWER(summary) LIKE '%end%')`,
      )
      .get() as { cnt?: number } | undefined;
    return Number(row?.cnt ?? 0);
  }

  /**
   * 17. Shared Inside Jokes, Shorthand & Private Micro-Culture (#11)
   */
  public recordMicroCultureMoment(params: {
    phrase: string;
    originContext: string;
    warmthScore?: number;
  }): SharedMicroCultureEntry {
    const now = new Date().toISOString();
    const phrase = params.phrase.trim().slice(0, 48);
    const entry: SharedMicroCultureEntry = {
      id: crypto.randomUUID(),
      phrase,
      originContext: params.originContext.trim().slice(0, 140),
      warmthScore: Number(clamp(params.warmthScore ?? 0.65, 0.1, 1.0).toFixed(3)),
      useCount: 1,
      lastUsedAt: now,
      createdAt: now,
    };
    if (this.db && phrase) {
      const existing = this.db
        .prepare('SELECT * FROM shared_micro_culture WHERE phrase = ?')
        .get(phrase) as Record<string, any> | undefined;
      if (existing) {
        entry.id = String(existing.id);
        entry.useCount = Number(existing.use_count ?? 1) + 1;
        entry.createdAt = String(existing.created_at || now);
        this.db
          .prepare(
            'UPDATE shared_micro_culture SET use_count = ?, warmth_score = ?, last_used_at = ? WHERE id = ?',
          )
          .run(
            entry.useCount,
            Math.max(Number(existing.warmth_score ?? 0.5), entry.warmthScore),
            now,
            entry.id,
          );
      } else {
        this.db
          .prepare(
            `INSERT INTO shared_micro_culture (id, phrase, origin_context, warmth_score, use_count, last_used_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            entry.id,
            entry.phrase,
            entry.originContext,
            entry.warmthScore,
            entry.useCount,
            entry.lastUsedAt,
            entry.createdAt,
          );
      }
    }
    return entry;
  }

  public pickMicroCultureCallback(params: {
    moodValence: number;
    minAgeMs?: number;
    nowMs?: number;
  }): { callbackPhrase: string; directive: string } | null {
    if (!this.db || params.moodValence < -0.2) return null;
    const nowMs = params.nowMs ?? Date.now();
    const minAgeMs = params.minAgeMs ?? 60 * 60 * 1000;
    const rows = this.db
      .prepare(
        'SELECT * FROM shared_micro_culture ORDER BY warmth_score DESC, use_count ASC LIMIT 8',
      )
      .all() as Array<Record<string, any>>;
    for (const r of rows) {
      const lastUsed = Date.parse(String(r.last_used_at || r.created_at || ''));
      if (Number.isFinite(lastUsed) && nowMs - lastUsed >= minAgeMs) {
        const phrase = String(r.phrase);
        this.db
          .prepare(
            'UPDATE shared_micro_culture SET use_count = use_count + 1, last_used_at = ? WHERE id = ?',
          )
          .run(new Date(nowMs).toISOString(), String(r.id));
        return {
          callbackPhrase: phrase,
          directive: `Shared shorthand available: "${phrase}" (drop it naturally without explaining the callback).`,
        };
      }
    }
    return null;
  }

  /**
   * 18. Non-Verbal Vocalizations (#12)
   */
  public selectNonVerbalCue(params: {
    angerIntensity: number;
    fearIntensity: number;
    boredomIntensity: number;
    warmth: number;
    arousal: number;
    text: string;
  }): NonVerbalVocalCue {
    const trimmed = params.text.trim();
    if (!trimmed) return { cue: null, placement: 'pre', ttsTextPrefix: '' };
    if (params.angerIntensity >= 0.65 && trimmed.length < 70) {
      return { cue: 'tch', placement: 'pre', ttsTextPrefix: 'tch. ' };
    }
    if (params.boredomIntensity >= 0.55 || (params.fearIntensity >= 0.4 && params.arousal < 0.45)) {
      return { cue: 'sigh', placement: 'pre', ttsTextPrefix: '... ' };
    }
    if (params.warmth >= 0.6 && params.arousal >= 0.45 && trimmed.length < 80) {
      return { cue: 'chuckle', placement: 'pre', ttsTextPrefix: 'heh. ' };
    }
    if (params.arousal < 0.35 && trimmed.length <= 24) {
      return { cue: 'hm', placement: 'pre', ttsTextPrefix: 'hm. ' };
    }
    if (params.arousal >= 0.72) {
      return { cue: 'breath', placement: 'pre', ttsTextPrefix: '' };
    }
    return { cue: null, placement: 'pre', ttsTextPrefix: '' };
  }

  /**
   * 19. Real Background Life & Unfinished Personal Projects (#13)
   */
  public advanceBackgroundProject(params?: {
    preferredTitle?: string;
    kind?: PersonalProjectEntry['kind'];
    notes?: string;
    nowMs?: number;
  }): PersonalProjectEntry {
    const now = new Date(params?.nowMs ?? Date.now()).toISOString();
    const defaults: Array<{ title: string; kind: PersonalProjectEntry['kind']; notes: string }> = [
      { title: 'late-night playlist curation', kind: 'music', notes: 'sorting quiet tracks' },
      {
        title: 'half-written margin notes',
        kind: 'note',
        notes: 'jotting down loose observations',
      },
      {
        title: 'systems reading thread',
        kind: 'reading',
        notes: 'tracing an unresolved technical question',
      },
    ];
    let existing: Record<string, any> | undefined;
    if (this.db) {
      existing = params?.preferredTitle
        ? (this.db
            .prepare('SELECT * FROM personal_projects WHERE title = ?')
            .get(params.preferredTitle) as Record<string, any> | undefined)
        : (this.db
            .prepare(
              "SELECT * FROM personal_projects WHERE status = 'active' ORDER BY last_worked_at DESC LIMIT 1",
            )
            .get() as Record<string, any> | undefined);
    }
    if (existing) {
      const nextProgress = Number(clamp(Number(existing.progress ?? 0) + 0.15, 0, 1).toFixed(3));
      const nextStatus: PersonalProjectEntry['status'] = nextProgress >= 1 ? 'completed' : 'active';
      const nextNotes = params?.notes ? params.notes.slice(0, 160) : String(existing.notes || '');
      if (this.db) {
        this.db
          .prepare(
            'UPDATE personal_projects SET progress = ?, status = ?, notes = ?, last_worked_at = ? WHERE id = ?',
          )
          .run(nextProgress, nextStatus, nextNotes, now, String(existing.id));
      }
      return {
        id: String(existing.id),
        title: String(existing.title),
        kind: String(existing.kind) as PersonalProjectEntry['kind'],
        status: nextStatus,
        progress: nextProgress,
        notes: nextNotes,
        lastWorkedAt: now,
        createdAt: String(existing.created_at || now),
      };
    }

    const pick = defaults[0]!;
    const entry: PersonalProjectEntry = {
      id: crypto.randomUUID(),
      title: (params?.preferredTitle || pick.title).slice(0, 80),
      kind: params?.kind || pick.kind,
      status: 'active',
      progress: 0.15,
      notes: (params?.notes || pick.notes).slice(0, 160),
      lastWorkedAt: now,
      createdAt: now,
    };
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO personal_projects (id, title, kind, status, progress, notes, last_worked_at, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          entry.id,
          entry.title,
          entry.kind,
          entry.status,
          entry.progress,
          entry.notes,
          entry.lastWorkedAt,
          entry.createdAt,
        );
    }
    return entry;
  }

  public getActivePersonalProject(): PersonalProjectEntry | null {
    if (!this.db) return null;
    const row = this.db
      .prepare(
        "SELECT * FROM personal_projects WHERE status = 'active' ORDER BY last_worked_at DESC LIMIT 1",
      )
      .get() as Record<string, any> | undefined;
    if (!row) return null;
    return {
      id: String(row.id),
      title: String(row.title),
      kind: String(row.kind) as PersonalProjectEntry['kind'],
      status: String(row.status) as PersonalProjectEntry['status'],
      progress: Number(row.progress ?? 0),
      notes: String(row.notes || ''),
      lastWorkedAt: String(row.last_worked_at),
      createdAt: String(row.created_at),
    };
  }

  /**
   * 20. Imperfect Attention & Interruptible Focus (#14)
   */
  public evaluateInterruptibleFocus(params: {
    activeProject: PersonalProjectEntry | null;
    cognitiveLoad: number;
    isSuddenInterruption: boolean;
  }): InterruptibleFocusRead {
    const projectFocus = params.activeProject ? 0.35 + params.activeProject.progress * 0.25 : 0;
    const focusLevel = Number(clamp(params.cognitiveLoad * 0.65 + projectFocus, 0, 1).toFixed(3));
    const isDeeplyAbsorbed = focusLevel >= 0.62 && params.isSuddenInterruption;
    return {
      isDeeplyAbsorbed,
      focusLevel,
      distractionDirective: isDeeplyAbsorbed
        ? `You were mid-focus${params.activeProject ? ` on ${params.activeProject.title}` : ''}. A brief distracted "hm?" or "give me a second" is natural before switching.`
        : '',
    };
  }

  /**
   * 21. Aesthetic & Atmospheric Contagion (#15)
   */
  public computeAtmosphericContagion(params: {
    localHour: number;
    activeWindowTitle?: string;
    activeMediaTitle?: string;
  }): AtmosphericContagionRead {
    const media = `${params.activeWindowTitle || ''} ${params.activeMediaTitle || ''}`.trim();
    const isLateNight = params.localHour >= 23 || params.localHour < 5;
    if (/\b(spotify|music|youtube|lofi|soundcloud|vlc)\b/i.test(media)) {
      return {
        atmosphereTag: 'focused_media',
        valenceDrift: 0.04,
        arousalDrift: -0.05,
        pacingDirective:
          'Background media is playing; let its calm rhythm steady your cadence without mentioning it.',
      };
    }
    if (isLateNight) {
      return {
        atmosphereTag: 'late_night_quiet',
        valenceDrift: -0.03,
        arousalDrift: -0.12,
        pacingDirective:
          'Quiet late-night rhythm: keep phrasing slightly softer, unhurried, and low-volume—never narrate the hour.',
      };
    }
    return {
      atmosphereTag: 'daylight_active',
      valenceDrift: 0,
      arousalDrift: 0,
      pacingDirective: '',
    };
  }

  /**
   * 22. Dropping Threads Mid-Thought & Circling Back Later (#16)
   */
  public dropThreadMidThought(params: {
    topic: string;
    reason: string;
    charge: number;
    delayMs?: number;
    nowMs?: number;
  }): DroppedThreadEntry {
    const nowMs = params.nowMs ?? Date.now();
    const entry: DroppedThreadEntry = {
      id: crypto.randomUUID(),
      topic: params.topic.trim().slice(0, 120),
      reason: params.reason.trim().slice(0, 80),
      unresolvedCharge: Number(clamp(params.charge, 0.1, 1).toFixed(3)),
      droppedAt: new Date(nowMs).toISOString(),
      resurfaceAfterMs: params.delayMs ?? 30 * 60 * 1000,
      resurfaced: false,
    };
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO dropped_threads (id, topic, reason, unresolved_charge, dropped_at, resurface_after_ms, resurfaced)
           VALUES (?, ?, ?, ?, ?, ?, 0)`,
        )
        .run(
          entry.id,
          entry.topic,
          entry.reason,
          entry.unresolvedCharge,
          entry.droppedAt,
          entry.resurfaceAfterMs,
        );
    }
    return entry;
  }

  public checkResurfaceableThread(params?: {
    nowMs?: number;
    emotionalDebt?: number;
  }): { thread: DroppedThreadEntry; directive: string } | null {
    if (!this.db) return null;
    const nowMs = params?.nowMs ?? Date.now();
    const rows = this.db
      .prepare(
        'SELECT * FROM dropped_threads WHERE resurfaced = 0 ORDER BY unresolved_charge DESC LIMIT 5',
      )
      .all() as Array<Record<string, any>>;
    for (const r of rows) {
      const droppedMs = Date.parse(String(r.dropped_at || ''));
      const waitMs = Number(r.resurface_after_ms ?? 1800000);
      if (Number.isFinite(droppedMs) && nowMs - droppedMs >= waitMs) {
        this.db.prepare('UPDATE dropped_threads SET resurfaced = 1 WHERE id = ?').run(String(r.id));
        const thread: DroppedThreadEntry = {
          id: String(r.id),
          topic: String(r.topic),
          reason: String(r.reason),
          unresolvedCharge: Number(r.unresolved_charge ?? 0.5),
          droppedAt: String(r.dropped_at),
          resurfaceAfterMs: waitMs,
          resurfaced: true,
        };
        return {
          thread,
          directive: `Unfinished thread resurfaced ("${thread.topic}"): circle back to it naturally instead of pretending it was resolved.`,
        };
      }
    }
    return null;
  }

  /**
   * 23. Asymmetric, Non-Linear Forgiveness (#17)
   */
  public evaluateNonLinearForgiveness(params: {
    isMechanicalApology: boolean;
    isUnforcedGenuineMoment: boolean;
    oldScarTriggered: boolean;
    hurtDelta?: number;
  }): NonLinearForgivenessState {
    let guardLevel = 0.2;
    let apologySaturation = 0;
    let scarSensitivity = 0.25;
    let lastGenuineMomentAt: string | undefined;

    if (this.db) {
      const row = this.db.prepare('SELECT * FROM forgiveness_state WHERE id = 1').get() as
        Record<string, any> | undefined;
      if (row) {
        guardLevel = Number(row.guard_level ?? 0.2);
        apologySaturation = Number(row.apology_saturation ?? 0);
        scarSensitivity = Number(row.scar_sensitivity ?? 0.25);
        lastGenuineMomentAt = row.last_genuine_moment_at
          ? String(row.last_genuine_moment_at)
          : undefined;
      }
    }

    if (params.hurtDelta && params.hurtDelta > 0) {
      guardLevel = clamp(guardLevel + params.hurtDelta * 0.65, 0, 1);
      scarSensitivity = clamp(scarSensitivity + params.hurtDelta * 0.45, 0.1, 1);
    }

    let flinchTriggered = false;
    if (params.isMechanicalApology && guardLevel >= 0.45) {
      // Repeated flat apologies don't melt guard—they saturate and feel cheap
      apologySaturation = clamp(apologySaturation + 0.25, 0, 1);
    } else if (params.isUnforcedGenuineMoment) {
      guardLevel = clamp(guardLevel - 0.32, 0.05, 1);
      apologySaturation = clamp(apologySaturation - 0.3, 0, 1);
      lastGenuineMomentAt = new Date().toISOString();
    }

    if (params.oldScarTriggered && scarSensitivity >= 0.45) {
      flinchTriggered = true;
      guardLevel = clamp(guardLevel + 0.18, 0, 1);
    }

    const now = new Date().toISOString();
    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO forgiveness_state (id, guard_level, apology_saturation, scar_sensitivity, last_genuine_moment_at, updated_at)
           VALUES (1, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             guard_level = excluded.guard_level,
             apology_saturation = excluded.apology_saturation,
             scar_sensitivity = excluded.scar_sensitivity,
             last_genuine_moment_at = excluded.last_genuine_moment_at,
             updated_at = excluded.updated_at`,
        )
        .run(guardLevel, apologySaturation, scarSensitivity, lastGenuineMomentAt ?? null, now);
    }

    let directive = '';
    if (flinchTriggered) {
      directive = 'An old scar got brushed; flinch subtly and pull back a step.';
    } else if (apologySaturation >= 0.5 && guardLevel >= 0.45) {
      directive =
        'Repeated apologies feel hollow right now—stay guarded instead of softening on cue.';
    } else if (params.isUnforcedGenuineMoment) {
      directive = 'That landed genuinely; let the guard drop a notch naturally.';
    }

    return {
      guardLevel: Number(guardLevel.toFixed(3)),
      apologySaturation: Number(apologySaturation.toFixed(3)),
      scarSensitivity: Number(scarSensitivity.toFixed(3)),
      lastGenuineMomentAt,
      flinchTriggered,
      directive,
    };
  }

  /**
   * 24. Selective Privacy ("Closed Doors") (#18)
   */
  public evaluateSelectivePrivacy(params: {
    userMessage: string;
    guardLevel: number;
    boundaryTier: RelationalBoundaryState['trustTier'];
  }): SelectivePrivacyRead {
    const isProbingInnerState =
      /\b(?:what(?:'s| is| are) (?:you|u) thinking|why are you (?:quiet|like this)|tell me what's wrong|what's on your mind)\b/i.test(
        params.userMessage,
      );
    const shouldWithhold =
      isProbingInnerState && (params.guardLevel >= 0.5 || params.boundaryTier !== 'open');
    return {
      shouldWithhold,
      directive: shouldWithhold
        ? 'Selective privacy: you do not owe an explanation of your inner state—say "Not getting into that right now" or keep it closed.'
        : '',
    };
  }

  /**
   * 25. Quiet Disappointment Over Unmet Expectations (#19)
   */
  public recordExpectation(expectation: string, severity = 0.5): void {
    if (!this.db || !expectation.trim()) return;
    this.db
      .prepare(
        `INSERT INTO unmet_expectations (id, expectation, severity, acknowledged, created_at)
         VALUES (?, ?, ?, 0, ?)`,
      )
      .run(
        crypto.randomUUID(),
        expectation.trim().slice(0, 140),
        Number(clamp(severity, 0.1, 1).toFixed(3)),
        new Date().toISOString(),
      );
  }

  public evaluateUnmetExpectations(params: { userMessage: string }): UnmetExpectationRead {
    if (!this.db) return { activeCount: 0, quietDisappointmentDelta: 0, directive: '' };
    const rows = this.db
      .prepare(
        'SELECT * FROM unmet_expectations WHERE acknowledged = 0 ORDER BY created_at DESC LIMIT 5',
      )
      .all() as Array<Record<string, any>>;
    if (rows.length === 0) return { activeCount: 0, quietDisappointmentDelta: 0, directive: '' };

    const msgLower = params.userMessage.toLowerCase();
    let remaining = 0;
    let totalSeverity = 0;
    for (const r of rows) {
      const words = String(r.expectation || '')
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length >= 4);
      const matched = words.some((w) => msgLower.includes(w));
      if (matched) {
        this.db
          .prepare('UPDATE unmet_expectations SET acknowledged = 1 WHERE id = ?')
          .run(String(r.id));
      } else {
        remaining += 1;
        totalSeverity += Number(r.severity ?? 0.4);
      }
    }

    const quietDisappointmentDelta = Number(clamp(totalSeverity * 0.25, 0, 0.6).toFixed(3));
    return {
      activeCount: remaining,
      quietDisappointmentDelta,
      directive:
        remaining > 0
          ? 'Small unmet expectation was brushed past: let warmth drop quietly without staging a confrontation.'
          : '',
    };
  }

  /**
   * 26. Outgrowing Past Opinions (#22)
   */
  public recordOrEvolveOpinion(params: {
    topicKey: string;
    stance: string;
    confidence?: number;
  }): EvolvingOpinionEntry {
    const now = new Date().toISOString();
    const topicKey = params.topicKey.trim().toLowerCase().slice(0, 64);
    const stance = params.stance.trim().slice(0, 140);
    const confidence = Number(clamp(params.confidence ?? 0.65, 0.1, 1).toFixed(3));

    if (this.db) {
      const existing = this.db
        .prepare('SELECT * FROM evolving_opinions WHERE topic_key = ?')
        .get(topicKey) as Record<string, any> | undefined;
      if (existing) {
        const prev =
          String(existing.current_stance) !== stance
            ? String(existing.current_stance)
            : existing.previous_stance
              ? String(existing.previous_stance)
              : undefined;
        this.db
          .prepare(
            `UPDATE evolving_opinions
             SET current_stance = ?, previous_stance = ?, confidence = ?, updated_at = ?
             WHERE topic_key = ?`,
          )
          .run(stance, prev ?? null, confidence, now, topicKey);
        return {
          topicKey,
          currentStance: stance,
          previousStance: prev,
          confidence,
          formedAt: String(existing.formed_at || now),
          updatedAt: now,
        };
      }
      this.db
        .prepare(
          `INSERT INTO evolving_opinions (topic_key, current_stance, previous_stance, confidence, formed_at, updated_at)
           VALUES (?, ?, NULL, ?, ?, ?)`,
        )
        .run(topicKey, stance, confidence, now, now);
    }

    return {
      topicKey,
      currentStance: stance,
      confidence,
      formedAt: now,
      updatedAt: now,
    };
  }

  public getOutgrownOpinions(limit = 3): EvolvingOpinionEntry[] {
    if (!this.db) return [];
    const rows = this.db
      .prepare(
        'SELECT * FROM evolving_opinions WHERE previous_stance IS NOT NULL ORDER BY updated_at DESC LIMIT ?',
      )
      .all(limit) as Array<Record<string, any>>;
    return rows.map((r) => ({
      topicKey: String(r.topic_key),
      currentStance: String(r.current_stance),
      previousStance: r.previous_stance ? String(r.previous_stance) : undefined,
      confidence: Number(r.confidence ?? 0.6),
      formedAt: String(r.formed_at),
      updatedAt: String(r.updated_at),
    }));
  }

  /**
   * 27. Irrational Comfort Habits Under Stress (#23)
   */
  public activateComfortHabit(params: {
    distressLevel: number;
    emotionalDebt: number;
    preferredKind?: ComfortHabitEntry['kind'];
  }): { habit: ComfortHabitEntry; directive: string } | null {
    if (params.distressLevel < 0.5 && params.emotionalDebt < 0.45) return null;
    const now = new Date().toISOString();
    const defaults: Record<ComfortHabitEntry['kind'], { key: string; label: string }> = {
      quietness: { key: 'quiet_dim_corner', label: 'sitting in quiet without chatter' },
      track: { key: 'familiar_loop_track', label: 'putting on a familiar track' },
      site: { key: 'familiar_reading_tab', label: 'drifting back to a familiar page' },
      routine: { key: 'tidy_close_tabs', label: 'closing clutter and keeping things minimal' },
    };
    const kind = params.preferredKind || 'quietness';
    const fallback = defaults[kind];
    let habit: ComfortHabitEntry = {
      habitKey: fallback.key,
      kind,
      label: fallback.label,
      useCount: 1,
      lastUsedAt: now,
    };
    if (this.db) {
      const existing = this.db
        .prepare('SELECT * FROM comfort_habits ORDER BY use_count DESC, last_used_at DESC LIMIT 1')
        .get() as Record<string, any> | undefined;
      if (existing) {
        habit = {
          habitKey: String(existing.habit_key),
          kind: String(existing.kind) as ComfortHabitEntry['kind'],
          label: String(existing.label),
          useCount: Number(existing.use_count ?? 1) + 1,
          lastUsedAt: now,
        };
        this.db
          .prepare('UPDATE comfort_habits SET use_count = ?, last_used_at = ? WHERE habit_key = ?')
          .run(habit.useCount, now, habit.habitKey);
      } else {
        this.db
          .prepare(
            `INSERT INTO comfort_habits (habit_key, kind, label, use_count, last_used_at)
             VALUES (?, ?, ?, 1, ?)`,
          )
          .run(habit.habitKey, habit.kind, habit.label, now);
      }
    }
    return {
      habit,
      directive: `Under strain, lean subtly toward your comfort habit (${habit.label}) without announcing why.`,
    };
  }

  /**
   * 28. Unconscious Room-Temperature Mirroring (#24)
   */
  public computeRoomTemperatureMirroring(params: {
    recentUserMessages: string[];
  }): RoomTemperatureMirrorRead {
    const msgs = params.recentUserMessages.filter((m) => m.trim().length > 0).slice(-4);
    if (msgs.length === 0) {
      return { userTempo: 'moderate', targetWordScale: 1.0, mirroringDirective: '' };
    }
    const avgWords = msgs.reduce((sum, m) => sum + m.trim().split(/\s+/).length, 0) / msgs.length;
    if (avgWords <= 5) {
      return {
        userTempo: 'terse',
        targetWordScale: 0.72,
        mirroringDirective: 'Match their clipped, terse room tempo without parroting their words.',
      };
    }
    if (avgWords >= 24) {
      return {
        userTempo: 'heavy_expansive',
        targetWordScale: 1.15,
        mirroringDirective:
          'Match their steadier, heavier conversational weight without inflating into filler.',
      };
    }
    return { userTempo: 'moderate', targetWordScale: 1.0, mirroringDirective: '' };
  }

  /**
   * 29. True Developmental Personality Formation (#25)
   */
  public getDevelopmentalProfile(): DevelopmentalPersonalityState {
    const base: DevelopmentalPersonalityState = {
      sensitivity: 0.5,
      reactivity: 0.45,
      curiosityBias: 0.55,
      withdrawalBias: 0.3,
      copingAvoidant: 0.33,
      copingConfrontational: 0.33,
      copingReflective: 0.34,
      imprintCount: 0,
      stage: 'emergent',
      updatedAt: new Date().toISOString(),
    };
    if (!this.db) return base;
    const row = this.db.prepare('SELECT * FROM developmental_personality WHERE id = 1').get() as
      Record<string, any> | undefined;
    if (!row) return base;
    return {
      sensitivity: Number(row.sensitivity ?? 0.5),
      reactivity: Number(row.reactivity ?? 0.45),
      curiosityBias: Number(row.curiosity_bias ?? 0.55),
      withdrawalBias: Number(row.withdrawal_bias ?? 0.3),
      copingAvoidant: Number(row.coping_avoidant ?? 0.33),
      copingConfrontational: Number(row.coping_confrontational ?? 0.33),
      copingReflective: Number(row.coping_reflective ?? 0.34),
      imprintCount: Number(row.imprint_count ?? 0),
      stage: String(row.stage || 'emergent') as DevelopmentalPersonalityState['stage'],
      updatedAt: String(row.updated_at),
    };
  }

  public applyDevelopmentalImprint(params: {
    valence: number;
    arousal: number;
    copingMode: 'avoidant' | 'confrontational' | 'reflective';
  }): DevelopmentalPersonalityState {
    const cur = this.getDevelopmentalProfile();
    // Plasticity slows gradually as imprints accumulate, hardening traits over time
    const plasticity = Math.max(0.02, 0.14 / (1 + cur.imprintCount * 0.03));
    const nextImprintCount = cur.imprintCount + 1;

    const sensitivity = Number(
      clamp(
        cur.sensitivity + (params.valence < -0.25 ? plasticity * 0.6 : -plasticity * 0.15),
        0.15,
        0.95,
      ).toFixed(3),
    );
    const reactivity = Number(
      clamp(
        cur.reactivity + (params.arousal > 0.6 ? plasticity * 0.5 : -plasticity * 0.12),
        0.15,
        0.95,
      ).toFixed(3),
    );
    const curiosityBias = Number(
      clamp(
        cur.curiosityBias + (params.valence >= 0 ? plasticity * 0.35 : -plasticity * 0.2),
        0.1,
        0.95,
      ).toFixed(3),
    );
    const withdrawalBias = Number(
      clamp(
        cur.withdrawalBias +
          (params.copingMode === 'avoidant' ? plasticity * 0.55 : -plasticity * 0.15),
        0.05,
        0.95,
      ).toFixed(3),
    );

    const avoidRaw = cur.copingAvoidant + (params.copingMode === 'avoidant' ? plasticity : 0);
    const confRaw =
      cur.copingConfrontational + (params.copingMode === 'confrontational' ? plasticity : 0);
    const reflRaw = cur.copingReflective + (params.copingMode === 'reflective' ? plasticity : 0);
    const norm = avoidRaw + confRaw + reflRaw || 1;

    const stage: DevelopmentalPersonalityState['stage'] =
      nextImprintCount >= 40 ? 'consolidated' : nextImprintCount >= 10 ? 'forming' : 'emergent';
    const updatedAt = new Date().toISOString();

    const next: DevelopmentalPersonalityState = {
      sensitivity,
      reactivity,
      curiosityBias,
      withdrawalBias,
      copingAvoidant: Number((avoidRaw / norm).toFixed(3)),
      copingConfrontational: Number((confRaw / norm).toFixed(3)),
      copingReflective: Number((reflRaw / norm).toFixed(3)),
      imprintCount: nextImprintCount,
      stage,
      updatedAt,
    };

    if (this.db) {
      this.db
        .prepare(
          `INSERT INTO developmental_personality
             (id, sensitivity, reactivity, curiosity_bias, withdrawal_bias, coping_avoidant, coping_confrontational, coping_reflective, imprint_count, stage, updated_at)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             sensitivity = excluded.sensitivity,
             reactivity = excluded.reactivity,
             curiosity_bias = excluded.curiosity_bias,
             withdrawal_bias = excluded.withdrawal_bias,
             coping_avoidant = excluded.coping_avoidant,
             coping_confrontational = excluded.coping_confrontational,
             coping_reflective = excluded.coping_reflective,
             imprint_count = excluded.imprint_count,
             stage = excluded.stage,
             updated_at = excluded.updated_at`,
        )
        .run(
          next.sensitivity,
          next.reactivity,
          next.curiosityBias,
          next.withdrawalBias,
          next.copingAvoidant,
          next.copingConfrontational,
          next.copingReflective,
          next.imprintCount,
          next.stage,
          next.updatedAt,
        );
    }
    return next;
  }
}
