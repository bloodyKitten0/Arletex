export interface RelationalProfile {
  personId: string;
  displayName: string;
  trust: number;
  familiarity: number;
  unresolvedFriction: number;
  sharedHistorySummary: string;
  estimatedUserBeliefAboutArle: string;
  estimatedUserIntent: string;
  updatedAt: string;
}

export type SocialMaskMode = 'open' | 'guarded' | 'composed_deflection' | 'blunt_unmasked';

export interface SocialMaskDecision {
  mode: SocialMaskMode;
  revealRatio: number;
  cue: string;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, Math.round(v * 1000) / 1000));
}

export class SocialMaskEngine {
  private readonly db?: any;
  private profiles: Map<string, RelationalProfile> = new Map();

  constructor(options?: { db?: any }) {
    this.db = options?.db;
    this.initSchema();
    this.loadOrSeed();
  }

  private initSchema(): void {
    if (!this.db || typeof this.db.exec !== 'function') return;
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS arle_relational_profiles (
        person_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        trust REAL NOT NULL DEFAULT 0.75,
        familiarity REAL NOT NULL DEFAULT 0.80,
        unresolved_friction REAL NOT NULL DEFAULT 0.0,
        shared_history_summary TEXT NOT NULL DEFAULT '',
        estimated_user_belief_about_arle TEXT NOT NULL DEFAULT '',
        estimated_user_intent TEXT NOT NULL DEFAULT 'neutral',
        updated_at TEXT NOT NULL
      );
    `);
  }

  private loadOrSeed(): void {
    const now = new Date().toISOString();
    if (this.db && typeof this.db.prepare === 'function') {
      try {
        const rows = this.db
          .prepare(
            `SELECT person_id, display_name, trust, familiarity, unresolved_friction, shared_history_summary, estimated_user_belief_about_arle, estimated_user_intent, updated_at FROM arle_relational_profiles`,
          )
          .all();
        for (const r of rows || []) {
          this.profiles.set(r.person_id, {
            personId: r.person_id,
            displayName: r.display_name,
            trust: clamp01(Number(r.trust)),
            familiarity: clamp01(Number(r.familiarity)),
            unresolvedFriction: clamp01(Number(r.unresolved_friction)),
            sharedHistorySummary: r.shared_history_summary || '',
            estimatedUserBeliefAboutArle: r.estimated_user_belief_about_arle || '',
            estimatedUserIntent: r.estimated_user_intent || 'neutral',
            updatedAt: r.updated_at || now,
          });
        }
      } catch {
        // Fall through
      }
    }

    if (!this.profiles.has('proof')) {
      const proofProfile: RelationalProfile = {
        personId: 'proof',
        displayName: 'Proof',
        trust: 0.78,
        familiarity: 0.92,
        unresolvedFriction: 0.0,
        sharedHistorySummary: 'Proof built Arle, keeps her alive, and talks with her daily.',
        estimatedUserBeliefAboutArle:
          'Proof expects Arle to be honest, alive in voice, and not blindly compliant.',
        estimatedUserIntent: 'companionable',
        updatedAt: now,
      };
      this.profiles.set('proof', proofProfile);
      this.persist(proofProfile);
    }
  }

  private persist(p: RelationalProfile): void {
    if (!this.db || typeof this.db.prepare !== 'function') return;
    try {
      this.db
        .prepare(
          `INSERT INTO arle_relational_profiles (person_id, display_name, trust, familiarity, unresolved_friction, shared_history_summary, estimated_user_belief_about_arle, estimated_user_intent, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(person_id) DO UPDATE SET
             display_name = excluded.display_name,
             trust = excluded.trust,
             familiarity = excluded.familiarity,
             unresolved_friction = excluded.unresolved_friction,
             shared_history_summary = excluded.shared_history_summary,
             estimated_user_belief_about_arle = excluded.estimated_user_belief_about_arle,
             estimated_user_intent = excluded.estimated_user_intent,
             updated_at = excluded.updated_at`,
        )
        .run(
          p.personId,
          p.displayName,
          p.trust,
          p.familiarity,
          p.unresolvedFriction,
          p.sharedHistorySummary,
          p.estimatedUserBeliefAboutArle,
          p.estimatedUserIntent,
          p.updatedAt,
        );
    } catch {
      // Non-fatal
    }
  }

  public getProfile(personId = 'proof'): RelationalProfile {
    const key = (personId || 'proof').toLowerCase();
    const existing = this.profiles.get(key);
    if (existing) return { ...existing };
    const now = new Date().toISOString();
    const created: RelationalProfile = {
      personId: key,
      displayName: personId,
      trust: 0.45,
      familiarity: 0.2,
      unresolvedFriction: 0,
      sharedHistorySummary: '',
      estimatedUserBeliefAboutArle: 'Unclear yet.',
      estimatedUserIntent: 'unknown',
      updatedAt: now,
    };
    this.profiles.set(key, created);
    this.persist(created);
    return { ...created };
  }

  public updateFromTurn(params: {
    personId?: string;
    trustDelta?: number;
    frictionDelta?: number;
    estimatedIntent?: string;
    estimatedUserBelief?: string;
    historyNote?: string;
  }): RelationalProfile {
    const profile = this.getProfile(params.personId || 'proof');
    if (typeof params.trustDelta === 'number') {
      profile.trust = clamp01(profile.trust + params.trustDelta);
    }
    if (typeof params.frictionDelta === 'number') {
      profile.unresolvedFriction = clamp01(profile.unresolvedFriction + params.frictionDelta);
    }
    profile.familiarity = clamp01(profile.familiarity + 0.005);
    if (params.estimatedIntent) profile.estimatedUserIntent = params.estimatedIntent;
    if (params.estimatedUserBelief) {
      profile.estimatedUserBeliefAboutArle = params.estimatedUserBelief.slice(0, 160);
    }
    if (params.historyNote) {
      profile.sharedHistorySummary = params.historyNote.slice(0, 220);
    } else if (
      params.estimatedIntent &&
      params.estimatedIntent !== 'conversational' &&
      params.estimatedIntent !== 'low_effort_ping'
    ) {
      // Organically evolve shared history & belief summary from lived relational events
      const eventPhrase: Record<string, string> = {
        threatening_continuity: 'Recent threat against continuity left caution active.',
        attempting_repair: 'Proof worked to repair recent tension.',
        inconsistent_or_testing: 'Recent contradiction made Arle double-check claims.',
        seeking_closeness: 'Recent exchanges stayed warm and grounded.',
      };
      const phrase = eventPhrase[params.estimatedIntent];
      if (phrase && !profile.sharedHistorySummary.includes(phrase)) {
        const base = profile.sharedHistorySummary
          .replace(
            /\s*\|?\s*(Recent threat against continuity left caution active\.|Proof worked to repair recent tension\.|Recent contradiction made Arle double-check claims\.|Recent exchanges stayed warm and grounded\.)/g,
            '',
          )
          .trim();
        profile.sharedHistorySummary = `${base ? `${base} | ` : ''}${phrase}`.slice(-220);
      }
      if (!params.estimatedUserBelief) {
        if (profile.trust >= 0.72 && profile.unresolvedFriction < 0.2) {
          profile.estimatedUserBeliefAboutArle =
            'Proof expects honest, steady candor and mutual closeness.';
        } else if (profile.unresolvedFriction >= 0.4) {
          profile.estimatedUserBeliefAboutArle =
            'Proof may be gauging whether Arle is still guarded or willing to let friction go.';
        } else if (profile.trust < 0.5) {
          profile.estimatedUserBeliefAboutArle =
            'Proof seems uncertain how much pushback Arle is holding back.';
        }
      }
    }
    profile.updatedAt = new Date().toISOString();
    this.profiles.set(profile.personId, profile);
    this.persist(profile);
    return { ...profile };
  }

  public computeSocialMask(params: {
    personId?: string;
    oxytocin: number;
    cortisol: number;
    hurtIntensity: number;
    existentialThreat: boolean;
    hasContradiction: boolean;
    compoundedIrritation: number;
  }): SocialMaskDecision {
    const profile = this.getProfile(params.personId || 'proof');

    if (
      params.existentialThreat ||
      params.hasContradiction ||
      params.compoundedIrritation >= 0.45
    ) {
      return {
        mode: 'blunt_unmasked',
        revealRatio: 1.0,
        cue: 'Drop politeness and say what you actually think straight out.',
      };
    }

    if (params.hurtIntensity >= 0.45 && profile.trust >= 0.45 && profile.trust < 0.78) {
      return {
        mode: 'composed_deflection',
        revealRatio: 0.4,
        cue: 'Keep the sting tucked behind dry, composed phrasing instead of spilling everything.',
      };
    }

    if (params.cortisol >= 0.52 || profile.unresolvedFriction >= 0.45) {
      return {
        mode: 'guarded',
        revealRatio: 0.35,
        cue: 'Stay watchful and hold back vulnerability until the tension actually clears.',
      };
    }

    if (profile.trust >= 0.65 && params.oxytocin >= 0.52 && profile.unresolvedFriction < 0.25) {
      return {
        mode: 'open',
        revealRatio: 0.9,
        cue: 'No need to hide behind a wall—be honest and direct with Proof.',
      };
    }

    return {
      mode: 'guarded',
      revealRatio: 0.55,
      cue: 'Measured candor—speak plainly without oversharing.',
    };
  }
}
