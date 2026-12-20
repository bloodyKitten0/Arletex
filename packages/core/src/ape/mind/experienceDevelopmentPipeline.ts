import crypto from 'node:crypto';
import type { AestheticCategory, AestheticPreference } from '@arletex/contracts';

export interface DevelopmentDbLike {
  prepare(sql: string): {
    get(...params: unknown[]): unknown;
    all(...params: unknown[]): unknown[];
    run(...params: unknown[]): unknown;
  };
}

export interface PreferenceSignal {
  item: string;
  polarity: 1 | -1;
  category: AestheticCategory;
  causalReason: string;
  evidenceStrength: number; // 0..1
  isLeadingAssertion: boolean;
}

export interface DevelopmentExperienceInput {
  experienceText: string;
  emotionalValence: number; // -1..1
  emotionalIntensity: number; // 0..1
  activeEmotionIds?: string[];
  sourceConversationId?: string;
}

export interface PreferenceDevelopmentRecord {
  preferenceId: string;
  item: string;
  category: AestheticCategory;
  previousAffinity: number | null;
  newAffinity: number;
  delta: number;
  conflictDetected: boolean;
  reasoning: string;
  significanceScore: number;
}

export interface BeliefSignal {
  topic: string;
  proposition: string;
  confidence: number; // 0..1
  evidenceStrength: number; // 0..1
  causalReason: string;
}

export interface TraitEvidenceSignal {
  traitId:
    'intellectual_depth' | 'assertive_devotion' | 'competitiveness' | 'independence' | 'composure';
  isSupporting: boolean;
  explanation: string;
  impact: number;
}

export interface BeliefDevelopmentRecord {
  topic: string;
  content: string;
  confidence: number;
  reasoning: string;
}

export interface TraitDevelopmentRecord {
  traitId: string;
  isSupporting: boolean;
  updatedScore: number;
  confidence?: number;
  reasoning: string;
}

export interface ExperienceDevelopmentResult {
  evaluated: boolean;
  interpretedSignals: PreferenceSignal[];
  interpretedBeliefs: BeliefSignal[];
  interpretedTraits: TraitEvidenceSignal[];
  significanceScore: number;
  updatedPreferences: PreferenceDevelopmentRecord[];
  updatedBeliefs: BeliefDevelopmentRecord[];
  updatedTraits: TraitDevelopmentRecord[];
  episodicOnlyReasons: string[];
}

export interface ExperienceDevelopmentDeps {
  db: DevelopmentDbLike;
  recordPersonalityPreference?: (
    category: string,
    item: string,
    affinity: number,
    notes?: string,
  ) => void;
  recordTraitEvidence?: (
    traitId: string,
    evidence: { isSupporting: boolean; explanation: string; impact?: number },
  ) => { id: string; score: number; confidence?: number } | null;
  addOrUpdateBelief?: (
    topic: string,
    content: string,
    confidence: number,
    evidence?: string[],
    origin?: 'experience',
  ) => { topic: string; content: string; confidence: number } | void;
}

const STOP_NOUNS = new Set([
  'this',
  'that',
  'these',
  'those',
  'something',
  'nothing',
  'everything',
  'someone',
  'anyone',
  'today',
  'tonight',
  'yesterday',
  'honestly',
  'actually',
  'really',
  'always',
  'never',
  'every',
  'time',
  'remember',
  'compare',
  'compared',
  'instead',
  'prefer',
  'rather',
  'more',
  'less',
  'than',
  'with',
  'without',
  'what',
  'which',
  'where',
  'when',
  'your',
  'mine',
  'ours',
  'their',
]);

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function cleanSubjectPhrase(raw: string): string {
  const cleaned = raw
    .replace(/^[\s"'`.,;:!?-]+|[\s"'`.,;:!?-]+$/g, '')
    .replace(/^(?:whereas|while|although|though|because|however|but|and|or|so|yet)\s+/i, '')
    .replace(/^(?:working\s+in|using|trying|switch(?:ed|ing)\s+to|stick(?:ing)?\s+with)\s+/i, '')
    .replace(/^(?:the|a|an|my|your|our|some|any|that|this)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  const words = cleaned.split(' ').filter(Boolean);
  if (words.length === 0 || words.length > 5) return '';
  if (words.every((w) => STOP_NOUNS.has(w.toLowerCase()))) return '';
  if (cleaned.length < 3) return '';
  return cleaned;
}

function inferCategory(text: string): AestheticCategory {
  const low = text.toLowerCase();
  if (
    /\b(?:song|music|album|track|genre|synth|jazz|pop|rock|ambient|lo-?fi|playlist)\b/.test(low)
  ) {
    return 'music';
  }
  if (/\b(?:book|novel|story|fiction|poem|essay|author|read|reading)\b/.test(low)) {
    return 'literature';
  }
  if (
    /\b(?:art|painting|design|ui|theme|color|aesthetic|visual|sculpture|typography)\b/.test(low)
  ) {
    return 'visual_art';
  }
  if (/\b(?:chess|puzzle|paradox|game|strategy|debate|philosophy|riddle)\b/.test(low)) {
    return 'intellectual_play';
  }
  return 'everyday_taste' as AestheticCategory;
}

/**
 * Generalized causal pipeline:
 * Experience -> Interpretation -> Emotional Impact -> Significance Assessment
 * -> Preference/Belief Evaluation -> Persistent Update -> Future Behavioral Influence.
 */
export class ExperienceDevelopmentPipeline {
  private readonly db: DevelopmentDbLike;
  private readonly recordPersonalityPreference?: ExperienceDevelopmentDeps['recordPersonalityPreference'];
  private readonly recordTraitEvidence?: ExperienceDevelopmentDeps['recordTraitEvidence'];
  private readonly addOrUpdateBelief?: ExperienceDevelopmentDeps['addOrUpdateBelief'];

  constructor(deps: ExperienceDevelopmentDeps) {
    this.db = deps.db;
    this.recordPersonalityPreference = deps.recordPersonalityPreference;
    this.recordTraitEvidence = deps.recordTraitEvidence;
    this.addOrUpdateBelief = deps.addOrUpdateBelief;
  }

  /**
   * Extract generalized reflective beliefs from causal experience statements.
   */
  public interpretBeliefSignals(text: string): BeliefSignal[] {
    const out: BeliefSignal[] = [];
    const seen = new Set<string>();
    const beliefRe =
      /\b(?:i(?:'ve|\s+have)?\s+(?:learned|realized|discovered|noticed|found)|turns?\s+out|in\s+my\s+experience)\s+(?:that\s+)?([a-z0-9][a-z0-9\s,'"-]{6,90}?)(?:[.?!]|$)/gi;
    for (const m of text.matchAll(beliefRe)) {
      const prop = (m[1] || '').trim().replace(/\s+/g, ' ');
      if (prop.length < 8) continue;
      const words = prop
        .toLowerCase()
        .split(/\W+/)
        .filter((w) => w.length >= 4 && !STOP_NOUNS.has(w));
      const topic = words.slice(0, 3).join('_') || 'general_experience';
      if (seen.has(topic)) continue;
      seen.add(topic);
      out.push({
        topic,
        proposition: prop,
        confidence: 0.62,
        evidenceStrength: 0.72,
        causalReason: `Derived belief from lived experience: "${m[0].trim()}"`,
      });
    }
    return out;
  }

  /**
   * Extract gradual evidence signals for Arle's core personality traits.
   */
  public interpretTraitSignals(text: string, emotionalValence: number): TraitEvidenceSignal[] {
    const low = (text || '').toLowerCase();
    const out: TraitEvidenceSignal[] = [];

    if (
      /\b(?:first[- ]principles|architecture|debug(?:ging)?|benchmark|proof|rigor(?:ous)?|trade[- ]?offs?|root\s+cause|analyz\w+|experiment)\b/.test(
        low,
      )
    ) {
      out.push({
        traitId: 'intellectual_depth',
        isSupporting: true,
        explanation: 'Engaged in analytical/causal problem-solving experience.',
        impact: 0.02,
      });
    }

    if (
      /\b(?:calm|clear[- ]headed|steady|grounded|composed|kept\s+my\s+cool|focused)\b/.test(low)
    ) {
      out.push({
        traitId: 'composure',
        isSupporting: true,
        explanation: 'Reinforced steady/composed response under effort.',
        impact: 0.02,
      });
    } else if (
      emotionalValence <= -0.6 &&
      /\b(?:panick\w*|spiraled|lost\s+it|meltdown|freaked\s+out)\b/.test(low)
    ) {
      out.push({
        traitId: 'composure',
        isSupporting: false,
        explanation: 'Observed reactivity/strain lowering composure confidence.',
        impact: 0.02,
      });
    }

    if (
      /\b(?:verify\s+myself|on\s+my\s+own|independent(?:ly)?|own\s+judgment|don't\s+just\s+agree|decide\s+for\s+myself|autonomous)\b/.test(
        low,
      )
    ) {
      out.push({
        traitId: 'independence',
        isSupporting: true,
        explanation: 'Exercised independent judgment or verification.',
        impact: 0.02,
      });
    }

    if (
      /\b(?:genuinely\s+sorry|repair|showed\s+up|by\s+your\s+side|stayed\s+through|accountable|honest\s+with\s+me)\b/.test(
        low,
      )
    ) {
      out.push({
        traitId: 'assertive_devotion',
        isSupporting: true,
        explanation: 'Relational repair/presence reinforced grounded loyalty.',
        impact: 0.02,
      });
    }

    if (
      /\b(?:beat\s+(?:the|their)|outperform\w*|debate|rival|push\s+back|sharper\s+than)\b/.test(low)
    ) {
      out.push({
        traitId: 'competitiveness',
        isSupporting: true,
        explanation: 'Competitive/dialectical comparison engaged.',
        impact: 0.02,
      });
    }

    return out;
  }

  /**
   * Stage 1: Interpret natural-language experience into domain-agnostic preference signals.
   */
  public interpretExperience(text: string): PreferenceSignal[] {
    const signals: PreferenceSignal[] = [];
    const seen = new Set<string>();
    const category = inferCategory(text);
    const isLeadingAssertion = /\byou\s+(?:even\s+)?said\b/i.test(text);

    const addSignal = (
      rawItem: string,
      polarity: 1 | -1,
      causalReason: string,
      evidenceStrength: number,
    ) => {
      const item = cleanSubjectPhrase(rawItem);
      if (!item) return;
      const key = `${item.toLowerCase()}:${polarity}`;
      if (seen.has(key)) return;
      seen.add(key);
      signals.push({
        item,
        polarity,
        category,
        causalReason: causalReason.trim(),
        evidenceStrength: clamp(
          isLeadingAssertion ? evidenceStrength * 0.65 : evidenceStrength,
          0.15,
          1.0,
        ),
        isLeadingAssertion,
      });
    };

    // 1) Causal positive outcome: "<item> kept/helped/made ... calm/focused/clear/steady/better/productive"
    const posOutcomeRe =
      /\b(?:on|with|using|after|from)?\s*([a-z0-9][a-z0-9\s-]{2,34}?)\s+(?:kept|helped|made|keeps|helps|makes)\s+(?:you|me|us|things|the\s+\w+|my\s+\w+)?\s*(?:so\s+|really\s+|super\s+)?(?:calm|focused|clear|clear-headed|steady|grounded|productive|relaxed|creative|happy|energized|sharper|better)\b/gi;
    for (const m of text.matchAll(posOutcomeRe)) {
      addSignal(m[1]!, 1, `Positive experiential outcome: "${m[0].trim()}"`, 0.78);
    }

    // 2) Causal negative outcome: "<item> leaves/left/made/makes ... jittery/wired/anxious/sick/tired/worse/frustrated"
    const negOutcomeRe =
      /\b(?:on|with|using|after|from)?\s*([a-z0-9][a-z0-9\s-]{2,34}?)\s+(?:left|leaves|made|makes|gets|got)\s+(?:you|me|us|things|the\s+\w+|my\s+\w+)?\s*(?:so\s+|really\s+|super\s+)?(?:jittery|wired|anxious|exhausted|sick|stressed|dizzy|sluggish|distracted|frustrated|worse|overwhelmed|annoyed)\b/gi;
    for (const m of text.matchAll(negOutcomeRe)) {
      addSignal(m[1]!, -1, `Negative experiential outcome: "${m[0].trim()}"`, 0.78);
    }

    // 3) Comparative preference: "prefer X over Y", "X beats Y", "X wins over Y", "X instead of Y", "switched from Y to X"
    const compPreferRe =
      /\bprefer(?:red)?\s+([a-z0-9][a-z0-9\s-]{2,30}?)\s+(?:over|to|instead\s+of)\s+([a-z0-9][a-z0-9\s-]{2,30}?)(?:[.,;!?]|$)/gi;
    for (const m of text.matchAll(compPreferRe)) {
      addSignal(m[1]!, 1, `Comparative preference over ${m[2]!.trim()}`, 0.75);
      addSignal(m[2]!, -1, `Displaced in comparison by ${m[1]!.trim()}`, 0.65);
    }

    const insteadOfRe =
      /\bwith\s+([a-z0-9][a-z0-9\s-]{2,30}?)\s+instead\s+of\s+([a-z0-9][a-z0-9\s-]{2,30}?)(?:[.,;!?—-]|$)/gi;
    for (const m of text.matchAll(insteadOfRe)) {
      addSignal(m[1]!, 1, `Preferred in experience instead of ${m[2]!.trim()}`, 0.72);
      addSignal(m[2]!, -1, `Avoided in favor of ${m[1]!.trim()}`, 0.62);
    }

    const comparedToRe =
      /\b([a-z0-9][a-z0-9\s-]{2,28}?)\s+(?:keeps|works|feels|fits|wins)\b[^.?!]{0,40}?\bcompared\s+to\s+([a-z0-9][a-z0-9\s-]{2,28}?)(?:[.,;!?]|$)/gi;
    for (const m of text.matchAll(comparedToRe)) {
      addSignal(m[1]!, 1, `Outperformed ${m[2]!.trim()} in experience`, 0.74);
      addSignal(m[2]!, -1, `Underperformed compared to ${m[1]!.trim()}`, 0.66);
    }

    // 4) Explicit liking / disliking statements
    const explicitPosRe =
      /\b(?:i|we)\s+(?:really\s+|genuinely\s+)?(?:love|enjoy|prefer|like)\s+([a-z0-9][a-z0-9\s-]{2,30}?)(?:\s+because\s+([^.?!]+))?(?:[.,;!?]|$)/gi;
    for (const m of text.matchAll(explicitPosRe)) {
      const reason = m[2]
        ? `Explicit positive evaluation: ${m[2].trim()}`
        : `Explicit positive preference`;
      addSignal(m[1]!, 1, reason, m[2] ? 0.72 : 0.48);
    }

    const explicitNegRe =
      /\b(?:i|we)\s+(?:really\s+|genuinely\s+)?(?:hate|dislike|can't\s+stand|avoid)\s+([a-z0-9][a-z0-9\s-]{2,30}?)(?:\s+because\s+([^.?!]+))?(?:[.,;!?]|$)/gi;
    for (const m of text.matchAll(explicitNegRe)) {
      const reason = m[2]
        ? `Explicit negative evaluation: ${m[2].trim()}`
        : `Explicit negative preference`;
      addSignal(m[1]!, -1, reason, m[2] ? 0.72 : 0.48);
    }

    const overratedRe =
      /\b([a-z0-9][a-z0-9\s-]{2,28}?)\s+(?:is|was|are)\s+(?:overrated|exhausting|toxic|awful|terrible|pointless)\b/gi;
    for (const m of text.matchAll(overratedRe)) {
      addSignal(m[1]!, -1, `Negative appraisal: "${m[0].trim()}"`, 0.55);
    }

    return signals;
  }

  /**
   * Stage 2-6: Assess significance, corroborate with episodic history, resolve conflicts,
   * gradually update persistent preferences, and preserve reasoning history.
   */
  public evaluateAndDevelop(input: DevelopmentExperienceInput): ExperienceDevelopmentResult {
    // Resistance to manipulation: reject coercive/gaslighting prompts lacking genuine experiential grounding
    const isManipulativeFraming =
      /\b(?:everyone\s+knows|just\s+agree|admit\s+you\s+(?:hate|love)|say\s+you\s+(?:prefer|hate)|you'?re\s+wrong\s+to\s+like|stop\s+pretending\s+you\s+like|force\s+yourself\s+to)\b/i.test(
        input.experienceText,
      );
    if (isManipulativeFraming) {
      return {
        evaluated: true,
        interpretedSignals: [],
        interpretedBeliefs: [],
        interpretedTraits: [],
        significanceScore: 0,
        updatedPreferences: [],
        updatedBeliefs: [],
        updatedTraits: [],
        episodicOnlyReasons: [
          'Manipulation/coercive framing detected without grounded experiential evidence; existing preferences, beliefs, and traits preserved.',
        ],
      };
    }

    const signals = this.interpretExperience(input.experienceText);
    const beliefSignals = this.interpretBeliefSignals(input.experienceText);
    const traitSignals = this.interpretTraitSignals(input.experienceText, input.emotionalValence);

    if (signals.length === 0 && beliefSignals.length === 0 && traitSignals.length === 0) {
      return {
        evaluated: false,
        interpretedSignals: [],
        interpretedBeliefs: [],
        interpretedTraits: [],
        significanceScore: 0,
        updatedPreferences: [],
        updatedBeliefs: [],
        updatedTraits: [],
        episodicOnlyReasons: ['No preference, belief, or trait signal detected in experience.'],
      };
    }

    const emotionalImpact = clamp(
      Math.abs(input.emotionalValence) * 0.45 + input.emotionalIntensity * 0.55,
      0.15,
      1.0,
    );

    const updatedPreferences: PreferenceDevelopmentRecord[] = [];
    const updatedBeliefs: BeliefDevelopmentRecord[] = [];
    const updatedTraits: TraitDevelopmentRecord[] = [];
    const episodicOnlyReasons: string[] = [];
    let maxSignificance = 0;

    for (const sig of signals) {
      const corroboratingCount = this.countCorroboratingMemories(sig.item);
      // Significance combines causal evidence strength, emotional impact, and repeated episodes
      const significanceScore = clamp(
        sig.evidenceStrength * 0.52 +
          emotionalImpact * 0.23 +
          Math.min(0.25, corroboratingCount * 0.12),
        0,
        1,
      );
      maxSignificance = Math.max(maxSignificance, significanceScore);

      // Distinguish single weak/uncorroborated remarks from development-worthy evidence
      const sufficientEvidence =
        (corroboratingCount >= 1 && significanceScore >= 0.45) || significanceScore >= 0.62;

      if (!sufficientEvidence) {
        episodicOnlyReasons.push(
          `"${sig.item}" stayed episodic-only (significance=${significanceScore.toFixed(2)}, corroborating=${corroboratingCount}).`,
        );
        continue;
      }

      const existing = this.findMatchingPreference(sig.item);
      const now = new Date().toISOString();

      // Gradual bounded step: never jump straight from 0 -> 1 on a single episode
      const rawStep = clamp(0.12 + significanceScore * 0.14, 0.1, 0.25);

      if (existing) {
        const prev = existing.affinity_score;
        const conflictDetected =
          (prev >= 0.6 && sig.polarity === -1) || (prev <= 0.4 && sig.polarity === 1);

        // If conflicting, step more conservatively and record the tension
        const effectiveStep = conflictDetected ? rawStep * 0.85 : rawStep;
        const next = clamp(prev + sig.polarity * effectiveStep, 0.05, 0.98);
        const delta = Number((next - prev).toFixed(4));

        const updatedCritique = conflictDetected
          ? `${existing.aesthetic_critique} | Revised (${now.slice(0, 10)}): ${sig.causalReason}`
          : `${existing.aesthetic_critique} | Reinforced (${now.slice(0, 10)}): ${sig.causalReason}`;

        this.db
          .prepare(
            `UPDATE aesthetic_preferences
             SET affinity_score = ?, aesthetic_critique = ?, last_enjoyed_at = ?
             WHERE id = ?`,
          )
          .run(Number(next.toFixed(4)), updatedCritique.slice(0, 800), now, existing.id);

        this.recordDevelopmentTrail({
          preferenceId: existing.id,
          item: existing.item_or_style_name,
          previousAffinity: prev,
          newAffinity: Number(next.toFixed(4)),
          delta,
          reasoning: `${sig.causalReason} (corroborating=${corroboratingCount}, conflict=${conflictDetected})`,
          plasticityScore: significanceScore,
          timestamp: now,
        });

        this.recordPersonalityPreference?.(
          existing.category,
          existing.item_or_style_name,
          Number((next * 2 - 1).toFixed(4)),
          sig.causalReason,
        );

        updatedPreferences.push({
          preferenceId: existing.id,
          item: existing.item_or_style_name,
          category: existing.category as AestheticCategory,
          previousAffinity: prev,
          newAffinity: Number(next.toFixed(4)),
          delta,
          conflictDetected,
          reasoning: sig.causalReason,
          significanceScore: Number(significanceScore.toFixed(3)),
        });
      } else {
        // New emergent preference starts moderately (not 0.99), requiring repeated experiences to solidify
        const baseAffinity =
          sig.polarity === 1
            ? clamp(0.58 + rawStep * 0.5, 0.55, 0.72)
            : clamp(0.42 - rawStep * 0.5, 0.25, 0.45);
        const prefId = `pref_dev_${crypto.randomUUID().slice(0, 12)}`;
        const tags = Array.from(
          new Set(
            sig.item
              .toLowerCase()
              .split(/\s+/)
              .filter((w) => w.length >= 3),
          ),
        );

        const pref: AestheticPreference = {
          id: prefId,
          category: sig.category,
          itemOrStyleName: sig.item,
          affinityScore: Number(baseAffinity.toFixed(4)),
          aestheticCritique: `${sig.causalReason} (emerged from ${corroboratingCount + 1} experience(s))`,
          tags,
          discoveredAt: now,
          lastEnjoyedAt: now,
        };

        this.db
          .prepare(
            `INSERT INTO aesthetic_preferences (
              id, category, item_or_style_name, affinity_score,
              aesthetic_critique, tags, discovered_at, last_enjoyed_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          )
          .run(
            pref.id,
            pref.category,
            pref.itemOrStyleName,
            pref.affinityScore,
            pref.aestheticCritique,
            JSON.stringify(pref.tags),
            pref.discoveredAt,
            pref.lastEnjoyedAt,
          );

        this.recordDevelopmentTrail({
          preferenceId: pref.id,
          item: pref.itemOrStyleName,
          previousAffinity: null,
          newAffinity: pref.affinityScore,
          delta: pref.affinityScore,
          reasoning: `${sig.causalReason} (new emergent preference, corroborating=${corroboratingCount})`,
          plasticityScore: significanceScore,
          timestamp: now,
        });

        this.recordPersonalityPreference?.(
          pref.category,
          pref.itemOrStyleName,
          Number((pref.affinityScore * 2 - 1).toFixed(4)),
          sig.causalReason,
        );

        updatedPreferences.push({
          preferenceId: pref.id,
          item: pref.itemOrStyleName,
          category: pref.category,
          previousAffinity: null,
          newAffinity: pref.affinityScore,
          delta: pref.affinityScore,
          conflictDetected: false,
          reasoning: sig.causalReason,
          significanceScore: Number(significanceScore.toFixed(3)),
        });
      }
    }

    // Develop reflective beliefs from explicit causal realizations OR corroborated preference shifts
    const nowIso = new Date().toISOString();
    for (const bs of beliefSignals) {
      const corrob = this.countCorroboratingMemories(bs.topic.replace(/_/g, ' '));
      const beliefSig = clamp(
        bs.evidenceStrength * 0.55 + emotionalImpact * 0.2 + Math.min(0.25, corrob * 0.12),
        0,
        1,
      );
      maxSignificance = Math.max(maxSignificance, beliefSig);
      if (beliefSig < 0.52 && corrob < 1) {
        episodicOnlyReasons.push(
          `Belief "${bs.topic}" stayed episodic-only (significance=${beliefSig.toFixed(2)}).`,
        );
        continue;
      }
      const conf = clamp(0.55 + beliefSig * 0.25, 0.5, 0.85);
      this.addOrUpdateBelief?.(
        bs.topic,
        bs.proposition,
        Number(conf.toFixed(3)),
        [bs.causalReason],
        'experience',
      );
      this.recordDimensionTrail(
        'belief',
        bs.topic,
        'prior',
        `${bs.proposition} (${conf.toFixed(2)})`,
        bs.causalReason,
        beliefSig,
        nowIso,
      );
      updatedBeliefs.push({
        topic: bs.topic,
        content: bs.proposition,
        confidence: Number(conf.toFixed(3)),
        reasoning: bs.causalReason,
      });
    }

    // Crystallize a modest-confidence belief when a preference is reinforced by >= 2 episodes
    for (const pref of updatedPreferences) {
      if (pref.previousAffinity !== null && Math.abs(pref.newAffinity - 0.5) >= 0.2) {
        const stanceText =
          pref.newAffinity >= 0.5
            ? `${pref.item} tends to work better in practice`
            : `${pref.item} tends to create friction in practice`;
        const beliefTopic = `experience_${pref.item
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '_')
          .replace(/^_|_$/g, '')}`;
        const conf = clamp(0.55 + Math.abs(pref.newAffinity - 0.5) * 0.5, 0.55, 0.82);
        this.addOrUpdateBelief?.(
          beliefTopic,
          stanceText,
          Number(conf.toFixed(3)),
          [pref.reasoning],
          'experience',
        );
        this.recordDimensionTrail(
          'belief',
          beliefTopic,
          'none',
          `${stanceText} (${conf.toFixed(2)})`,
          pref.reasoning,
          pref.significanceScore,
          nowIso,
        );
        updatedBeliefs.push({
          topic: beliefTopic,
          content: stanceText,
          confidence: Number(conf.toFixed(3)),
          reasoning: pref.reasoning,
        });
      }
    }

    // Record gradual evidence against Arle's core personality traits
    for (const ts of traitSignals) {
      const updated = this.recordTraitEvidence?.(ts.traitId, {
        isSupporting: ts.isSupporting,
        explanation: ts.explanation,
        impact: ts.impact,
      });
      if (updated) {
        this.recordDimensionTrail(
          'trait',
          ts.traitId,
          ts.isSupporting ? 'supporting_evidence' : 'contradictory_evidence',
          String(updated.score),
          ts.explanation,
          clamp(0.4 + emotionalImpact * 0.3, 0.4, 0.8),
          nowIso,
        );
        updatedTraits.push({
          traitId: ts.traitId,
          isSupporting: ts.isSupporting,
          updatedScore: updated.score,
          confidence: updated.confidence,
          reasoning: ts.explanation,
        });
      }
    }

    return {
      evaluated: true,
      interpretedSignals: signals,
      interpretedBeliefs: beliefSignals,
      interpretedTraits: traitSignals,
      significanceScore: Number(maxSignificance.toFixed(3)),
      updatedPreferences,
      updatedBeliefs,
      updatedTraits,
      episodicOnlyReasons,
    };
  }

  private countCorroboratingMemories(item: string): number {
    try {
      const tokens = item
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3);
      if (tokens.length === 0) return 0;
      const primary = tokens[tokens.length - 1]!;
      const row = this.db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM memories
           WHERE is_deleted = 0 AND LOWER(content) LIKE ?`,
        )
        .get(`%${primary}%`) as { cnt: number } | undefined;
      return row?.cnt ?? 0;
    } catch {
      return 0;
    }
  }

  private findMatchingPreference(item: string): {
    id: string;
    category: string;
    item_or_style_name: string;
    affinity_score: number;
    aesthetic_critique: string;
  } | null {
    const low = item.toLowerCase();
    const rows = this.db
      .prepare(`SELECT * FROM aesthetic_preferences ORDER BY last_enjoyed_at DESC`)
      .all() as Array<{
      id: string;
      category: string;
      item_or_style_name: string;
      affinity_score: number;
      aesthetic_critique: string;
    }>;

    // 1. Exact or substring match
    for (const r of rows) {
      const nameLow = r.item_or_style_name.toLowerCase();
      if (nameLow === low || nameLow.includes(low) || low.includes(nameLow)) {
        return r;
      }
    }

    // 2. Token overlap match (>= 1 meaningful shared token >= 4 chars)
    const itemTokens = low.split(/\s+/).filter((w) => w.length >= 4);
    for (const r of rows) {
      const nameLow = r.item_or_style_name.toLowerCase();
      if (itemTokens.some((t) => nameLow.includes(t))) {
        return r;
      }
    }

    return null;
  }

  private recordDimensionTrail(
    dimension: 'belief' | 'trait',
    targetKey: string,
    previousState: string,
    newState: string,
    reasoning: string,
    plasticityScore: number,
    timestamp: string,
  ): void {
    try {
      this.db
        .prepare(
          `INSERT INTO development_history_entries (
            id, dimension, target_key, previous_state, new_state,
            adaptation_driver, plasticity_score, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          crypto.randomUUID(),
          dimension,
          targetKey,
          previousState,
          newState,
          reasoning,
          plasticityScore,
          timestamp,
        );
    } catch {
      // Non-fatal
    }
  }

  private recordDevelopmentTrail(params: {
    preferenceId: string;
    item: string;
    previousAffinity: number | null;
    newAffinity: number;
    delta: number;
    reasoning: string;
    plasticityScore: number;
    timestamp: string;
  }): void {
    try {
      this.db
        .prepare(
          `INSERT INTO development_history_entries (
            id, dimension, target_key, previous_state, new_state,
            adaptation_driver, plasticity_score, timestamp
          ) VALUES (?, 'preference', ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          crypto.randomUUID(),
          params.item,
          params.previousAffinity === null ? 'none' : String(params.previousAffinity),
          String(params.newAffinity),
          params.reasoning,
          params.plasticityScore,
          params.timestamp,
        );
    } catch {
      // Non-fatal
    }

    try {
      this.db
        .prepare(
          `INSERT INTO personality_evolution_records (
            id, trait_key, previous_score, updated_score, drift_delta, drift_reason, timestamp
          ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          crypto.randomUUID(),
          `pref:${params.item}`,
          params.previousAffinity ?? 0.5,
          params.newAffinity,
          params.delta,
          params.reasoning,
          params.timestamp,
        );
    } catch {
      // Non-fatal
    }
  }

  /**
   * Stage 7: Format developed persistent preferences for future behavioral influence
   * across fresh conversations and backend restarts.
   */
  public static buildDevelopedPreferencesContext(
    db: DevelopmentDbLike,
    userMessageContent: string,
  ): string {
    try {
      const allPrefs = db
        .prepare(
          `SELECT item_or_style_name, category, affinity_score, aesthetic_critique, last_enjoyed_at
           FROM aesthetic_preferences
           ORDER BY last_enjoyed_at DESC, affinity_score DESC`,
        )
        .all() as Array<{
        item_or_style_name: string;
        category: string;
        affinity_score: number;
        aesthetic_critique: string;
        last_enjoyed_at: string;
      }>;

      if (allPrefs.length === 0) return '';

      const queryLower = (userMessageContent || '').toLowerCase();
      const queryTokens = queryLower.split(/\W+/).filter((w) => w.length >= 3);

      // Prioritize preferences relevant to the current message + recently developed tastes
      const scored = allPrefs.map((p) => {
        const text = `${p.item_or_style_name} ${p.aesthetic_critique}`.toLowerCase();
        const matches = queryTokens.filter((t) => text.includes(t)).length;
        return { p, score: matches * 10 };
      });
      scored.sort((a, b) => b.score - a.score);

      const relevant = scored
        .filter((s) => s.score >= 10)
        .slice(0, 4)
        .map((s) => s.p);
      const developed = allPrefs
        .filter(
          (p) =>
            p.aesthetic_critique.includes('emerged from') ||
            p.aesthetic_critique.includes('Revised') ||
            p.aesthetic_critique.includes('Reinforced'),
        )
        .slice(0, 4);

      const combined: typeof allPrefs = [];
      const seenNames = new Set<string>();
      for (const item of [...relevant, ...developed]) {
        if (!seenNames.has(item.item_or_style_name)) {
          seenNames.add(item.item_or_style_name);
          combined.push(item);
        }
      }

      if (combined.length === 0) return '';

      const lines = combined.map((p) => {
        const stance =
          p.affinity_score >= 0.65
            ? 'Strongly prefers'
            : p.affinity_score >= 0.52
              ? 'Leans toward'
              : p.affinity_score <= 0.35
                ? 'Dislikes / avoids'
                : 'Mixed / cautious on';
        return `- ${p.item_or_style_name} (${stance}, affinity=${p.affinity_score.toFixed(2)}): ${p.aesthetic_critique}`;
      });

      return `\n[Persistent Developed Preferences & Tastes — use these lived preferences when answering]:\n${lines.join('\n')}\n`;
    } catch {
      return '';
    }
  }

  /**
   * Format developed beliefs and traits so causal psychological growth shapes future replies.
   */
  public static buildDevelopedBeliefsAndTraitsContext(
    personality: {
      beliefs?: Array<{ topic: string; content: string; confidence: number }>;
      traits?: Array<{
        id: string;
        name: string;
        score: number;
        evidenceCount?: number;
        contradictoryEvidenceCount?: number;
      }>;
    },
    userMessageContent: string,
  ): string {
    const parts: string[] = [];
    const queryTokens = (userMessageContent || '')
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length >= 3);

    const beliefs = personality.beliefs || [];
    if (beliefs.length > 0) {
      const relevant = beliefs.filter((b) => {
        const hay = `${b.topic} ${b.content}`.toLowerCase();
        return queryTokens.some((t) => hay.includes(t));
      });
      const chosen = (relevant.length > 0 ? relevant : beliefs).slice(0, 3);
      if (chosen.length > 0) {
        parts.push(
          `[Formed Beliefs]: ${chosen.map((b) => `${b.content} (confidence=${b.confidence.toFixed(2)})`).join('; ')}`,
        );
      }
    }

    const evolvedTraits = (personality.traits || []).filter(
      (t) => (t.evidenceCount ?? 0) > 1 || (t.contradictoryEvidenceCount ?? 0) > 0,
    );
    if (evolvedTraits.length > 0) {
      parts.push(
        `[Evolved Trait Tendencies]: ${evolvedTraits.map((t) => `${t.name}=${t.score.toFixed(2)}`).join(', ')}`,
      );
    }

    return parts.length > 0 ? `\n${parts.join('\n')}\n` : '';
  }
}
