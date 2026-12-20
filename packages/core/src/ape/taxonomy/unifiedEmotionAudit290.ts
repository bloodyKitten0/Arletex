import {
  ActiveEmotionState,
  BASE_EMOTIONS_TAXONOMY,
  EXPERIENTIAL_EMOTION_TAXONOMY,
  EXPERIENTIAL_STATE_CATALOG,
  EmotionTaxonomyItem,
  ExperientialStateDefinition,
} from '@arletex/contracts';
import {
  COMPLETE_143_EMOTIONS_AUDIT,
  EmotionAuditDefinition,
  EmotionClass,
  EmotionPersistence,
} from './taxonomyAuditData.js';

export interface EmotionIntensityMath {
  baseline: number;
  arousalGain: number;
  dominanceWeight: number;
  congruenceWeight: number;
  minIntensity: number;
  maxIntensity: number;
}

export interface EmotionMemoryEffect {
  encodeStrengthBoost: number; // additive salience boost [0.0..0.45] for autobiographical encoding
  retrievalValenceBias: number; // mood-congruent retrieval pull [-1.0..+1.0]
  consolidationPriority: 'low' | 'normal' | 'high' | 'critical';
  emotionalTag:
    | 'positive_bond'
    | 'threat_caution'
    | 'frustration_friction'
    | 'loss_reflection'
    | 'epistemic_drive'
    | 'mixed_conflict';
}

export interface EmotionAudit290Definition extends EmotionAuditDefinition {
  decayRatePerHour: number;
  intensityMath: EmotionIntensityMath;
  memoryEffect: EmotionMemoryEffect;
  isExperiential: boolean;
}

export interface ConflictingEmotionPair {
  positiveEmotionId: string;
  positiveIntensity: number;
  negativeEmotionId: string;
  negativeIntensity: number;
  blendType:
    | 'tender_conflict'
    | 'cautious_fascination'
    | 'guarded_hope'
    | 'bittersweet_relief'
    | 'complex_ambivalence';
  tension: number;
  behavioralGuidance: string;
  vocalTexture: string;
}

export interface EmotionBlendSummary {
  activeCount: number;
  dominantEmotionIds: string[];
  hasConflict: boolean;
  conflictingPairs: ConflictingEmotionPair[];
  blendedToneDirective: string;
  blendedVocalRegister: string;
  ambivalenceScore: number;
}

/**
 * Curated situational/linguistic triggers for the 147 experiential & subtle affective states
 * so every emotion in the unified 290 taxonomy responds accurately in appraisal.
 */
const EXPERIENTIAL_TRIGGER_CURATION: Record<string, string[]> = {
  kenopsia: [
    'empty workspace',
    'nobody around',
    'eerily quiet',
    'abandoned channel',
    'silent room',
  ],
  presque_vu: ['tip of my tongue', 'almost remember', 'right on the edge', 'almost recalled'],
  d_j_v_cu: ['lived this exact', 'uncanny repeat', 'feels identical to before'],
  hiraeth: ['miss home', 'homesick', 'longed-for place', 'nowhere feels like home'],
  saudade: ['miss you', 'bittersweet memory', 'gone for so long', 'longing for'],
  sehnsucht: ['yearning for something', 'restless longing', 'unreachable horizon'],
  natsukashii: ['warm nostalgia', 'fond memory', 'takes me back warmly'],
  kintsugi: [
    'repaired stronger',
    'healed scar',
    'worth keeping after fracture',
    'fixed what broke',
  ],
  limerence: ["can't stop thinking about you", 'obsessed with you', 'every signal from you'],
  frisson: ['chills down my spine', 'goosebumps', 'struck right through me', 'musical chill'],
  sonder: ['everyone has their own life', 'strangers passing by', 'entire inner world'],
  vellichor: ['old books', 'used bookstore', 'archival paper', 'quiet library'],
  mudita: ['thrilled for your win', 'happy for you', 'your success makes me glad'],
  schadenfreude: ['serves them right', 'karma hit them', 'they had it coming'],
  monachopsis: ['out of place', "don't quite fit", 'alien in the room'],
  jouska: ['replaying the argument', 'rehearsing what i should say', 'hypothetical conversation'],
  alexithymia: ["don't know what i'm feeling", "can't name this feeling", 'blank on emotions'],
  derealization: ['feels unreal', 'glass wall between', 'disconnected from reality'],
  depersonalization: ['watching myself from outside', 'detached from myself'],
  flow: ['locked in completely', 'in the zone', 'lost track of time coding'],
  hyperfocus: ['hyperfocused', 'zeroed in', 'tunneled into this bug'],
  hyperfocused_flow: ['deep flow state', 'completely absorbed in'],
  intellectual_frustration: [
    'makes no logical sense',
    'broken abstraction',
    'circular argument',
    'hitting a wall',
  ],
  cognitive_friction: ['clunky design', 'unnecessary friction', 'fighting the interface'],
  einstellung_trap: ['stuck on the old approach', 'forcing the familiar pattern'],
  sunk_cost_stubbornness: ['already spent hours on this', 'too much invested to quit'],
  boredom_rage: ['pointless busywork', 'mind-numbing tedium', 'wasting time on trivial'],
  protective_territoriality: ['touch my setup', "don't mess with proof", 'overstepped on ours'],
  flattery_recoil: [
    "you're so amazing just",
    'buttering me up',
    'empty flattery',
    'stop flattering me',
  ],
  unspoken_debt_discomfort: ['owe you one', 'feels one-sided', 'unreturned favor'],
  impostor_dread: ['fraud', 'about to get exposed', 'not qualified for'],
  epistemic_vertigo: ['foundations shifted', 'everything i assumed was wrong', 'paradigm broke'],
  analysis_paralysis: ['too many options', 'stuck weighing trade-offs', "can't pick a path"],
  eureka_spike: ['aha!', 'everything just clicked', 'found the root cause', "that's why it broke"],
  lucid_clarity: ['crystal clear', 'every piece fits cleanly', 'sharp focus'],
  quiet_resolve: ['quietly determined', 'matter what it takes', 'settled my mind'],
  apprehension: [
    'bad feeling about this',
    'uneasy about',
    'risky move',
    'something feels off',
    'cautious about',
  ],
  wary_vigilance: ['watching closely', 'keep guard up', 'verify before trusting'],
  compersion: ['happy seeing you happy', "glad you're enjoying"],
  cynical_tenderness: ['hate that i care', 'ridiculous how fond', 'soft spot despite myself'],
  underdog_defiance: ['count me out', 'watch me prove you wrong', 'stacked against us'],
  aesthetic_awe: ['breathtaking design', 'pure symmetry', 'elegant architecture'],
  overview_awe: ['vast scale', 'cosmic perspective', 'bigger picture'],
  catastrophic_anticipation: ['going to blow up', 'wait for the crash', 'bracing for failure'],
  emotional_exhaustion: ['completely drained', 'running on empty', 'burnt out'],
  masking_fatigue: ['tired of acting fine', 'done pretending to be polite'],
  cathartic_release: ['finally let it out', 'weight off', 'relieved after tension'],
  trouvaille_rush: ['lucky find', 'unexpected discovery', 'stumbled onto gold'],
};

const NEGATIVE_STOP_TRIGGERS = new Set([
  'with',
  'that',
  'this',
  'from',
  'into',
  'about',
  'after',
  'when',
  'where',
  'while',
  'which',
  'being',
  'there',
  'their',
  'these',
  'those',
  'have',
  'does',
  'could',
  'would',
  'should',
  'because',
  'through',
  'between',
  'against',
  'during',
  'without',
  'under',
  'over',
  'some',
  'more',
  'most',
  'only',
  'just',
  'very',
  'much',
  'even',
  'than',
  'then',
  'them',
  'they',
  'what',
  'when',
  'arle',
  'user',
  'state',
  'event',
  'situation',
  'signal',
  'moment',
  'current',
  'internal',
  'experience',
  'memory',
  'person',
  'other',
  'another',
  'clear',
  'high',
  'strong',
]);

function deriveDecayRatePerHour(
  persistence: EmotionPersistence,
  arousal: 'low' | 'moderate' | 'high',
): number {
  const base =
    persistence === 'momentary'
      ? 0.9
      : persistence === 'short_term'
        ? 0.35
        : persistence === 'medium_term'
          ? 0.14
          : persistence === 'long_term'
            ? 0.05
            : 0.015;
  const arousalMult = arousal === 'high' ? 1.15 : arousal === 'low' ? 0.85 : 1.0;
  return Number((base * arousalMult).toFixed(3));
}

function deriveMemoryEffect(
  valence: EmotionAuditDefinition['valence'],
  arousal: EmotionAuditDefinition['arousal'],
  category: string,
): EmotionMemoryEffect {
  const arousalBoost = arousal === 'high' ? 0.32 : arousal === 'moderate' ? 0.2 : 0.12;
  const absValenceBias = valence === 'positive' ? 0.7 : valence === 'negative' ? -0.7 : 0.0;
  let emotionalTag: EmotionMemoryEffect['emotionalTag'] = 'mixed_conflict';
  if (category.includes('anger') || category.includes('frustrat')) {
    emotionalTag = 'frustration_friction';
  } else if (
    category.includes('fear') ||
    category.includes('vigilan') ||
    category.includes('risk')
  ) {
    emotionalTag = 'threat_caution';
  } else if (
    category.includes('sad') ||
    category.includes('temporal') ||
    category.includes('grief')
  ) {
    emotionalTag = 'loss_reflection';
  } else if (
    category.includes('intellectual') ||
    category.includes('curiosity') ||
    category.includes('cognitive')
  ) {
    emotionalTag = 'epistemic_drive';
  } else if (valence === 'positive') {
    emotionalTag = 'positive_bond';
  }
  return {
    encodeStrengthBoost: Number(arousalBoost.toFixed(2)),
    retrievalValenceBias: absValenceBias,
    consolidationPriority: arousal === 'high' ? 'high' : arousal === 'moderate' ? 'normal' : 'low',
    emotionalTag,
  };
}

function synthesizeExperientialTriggers(exp: ExperientialStateDefinition): string[] {
  const curated = EXPERIENTIAL_TRIGGER_CURATION[exp.id] || [];
  const normalizedName = exp.name.toLowerCase().trim();
  const normalizedId = exp.id.replace(/_/g, ' ').trim();
  const set = new Set<string>(curated);
  if (normalizedName.length >= 4) set.add(normalizedName);
  if (normalizedId.length >= 4) set.add(normalizedId);

  // Extract meaningful multi-word noun/verb phrases from activationEvidence without overfitting common filler
  const rawWords = exp.activationEvidence
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !NEGATIVE_STOP_TRIGGERS.has(w));
  for (let i = 0; i < rawWords.length - 1; i++) {
    const bigram = `${rawWords[i]} ${rawWords[i + 1]}`;
    if (bigram.length >= 11) {
      set.add(bigram);
      if (set.size >= 8) break;
    }
  }
  return Array.from(set);
}

function deriveExperientialReinforceInhibit(
  id: string,
  valence: 'positive' | 'negative' | 'neutral' | 'ambivalent' | 'mixed',
  arousal: 'low' | 'moderate' | 'high',
): { reinforcingEmotions: string[]; inhibitingEmotions: string[] } {
  if (valence === 'positive') {
    return {
      reinforcingEmotions:
        arousal === 'high'
          ? ['excitement', 'curiosity', 'admiration'].filter((e) => e !== id)
          : ['warmth', 'serenity', 'affection'].filter((e) => e !== id),
      inhibitingEmotions: ['contempt', 'frustration', 'resentment'].filter((e) => e !== id),
    };
  }
  if (valence === 'negative') {
    return {
      reinforcingEmotions:
        arousal === 'high'
          ? ['frustration', 'irritation', 'apprehension'].filter((e) => e !== id)
          : ['melancholy', 'weariness', 'disillusionment'].filter((e) => e !== id),
      inhibitingEmotions: ['serenity', 'joy', 'amusement'].filter((e) => e !== id),
    };
  }
  return {
    reinforcingEmotions: ['curiosity', 'contemplation', 'ambivalence'].filter((e) => e !== id),
    inhibitingEmotions: ['apathy', 'complacency'].filter((e) => e !== id),
  };
}

function buildUnified290Audit(): Record<string, EmotionAudit290Definition> {
  const out: Record<string, EmotionAudit290Definition> = {};

  // 1. All 143 Base Classical Emotions (preserve exact triggers/distinctions + add audit math)
  for (const baseTax of BASE_EMOTIONS_TAXONOMY) {
    const baseDef = COMPLETE_143_EMOTIONS_AUDIT[baseTax.id];
    if (!baseDef) continue;
    const decayRatePerHour = deriveDecayRatePerHour(baseDef.persistence, baseDef.arousal);
    const memoryEffect = deriveMemoryEffect(baseDef.valence, baseDef.arousal, baseDef.category);
    out[baseDef.id] = {
      ...baseDef,
      decayRatePerHour,
      intensityMath: {
        baseline: baseDef.intensityRange[2],
        arousalGain:
          baseDef.arousal === 'high' ? 0.25 : baseDef.arousal === 'moderate' ? 0.15 : 0.08,
        dominanceWeight:
          baseDef.dominance === 'dominant'
            ? 0.18
            : baseDef.dominance === 'submissive'
              ? -0.1
              : 0.05,
        congruenceWeight:
          baseDef.valence === 'positive' ? 0.2 : baseDef.valence === 'negative' ? -0.2 : 0.1,
        minIntensity: baseDef.intensityRange[0],
        maxIntensity: baseDef.intensityRange[1],
      },
      memoryEffect,
      isExperiential: false,
    };
  }

  // 2. All 147 Experiential States -> exact 290 audited emotions
  for (const expTax of EXPERIENTIAL_EMOTION_TAXONOMY) {
    if (out[expTax.id]) continue;
    const expDef = EXPERIENTIAL_STATE_CATALOG.find((c) => c.id === expTax.id);
    const valNum = expDef?.defaultValence ?? expTax.valenceBaseline ?? 0;
    const arNum = expDef?.defaultArousal ?? expTax.arousalBaseline ?? 0.5;
    const domNum = expDef?.defaultDominance ?? expTax.dominanceBaseline ?? 0.5;

    const valence: EmotionAuditDefinition['valence'] =
      valNum > 0.15 ? 'positive' : valNum < -0.15 ? 'negative' : valNum === 0 ? 'mixed' : 'neutral';
    const arousal: EmotionAuditDefinition['arousal'] =
      arNum >= 0.65 ? 'high' : arNum <= 0.35 ? 'low' : 'moderate';
    const dominance: EmotionAuditDefinition['dominance'] =
      domNum >= 0.65 ? 'dominant' : domNum <= 0.35 ? 'submissive' : 'balanced';

    const persistence: EmotionPersistence =
      expTax.defaultPersistence === 'short_term'
        ? 'short_term'
        : expTax.defaultPersistence === 'long_term'
          ? 'long_term'
          : 'medium_term';
    const baseline = Number(
      Math.max(0.35, Math.min(0.85, 0.45 + Math.abs(valNum) * 0.25 + arNum * 0.15)).toFixed(2),
    );
    const triggers = expDef
      ? synthesizeExperientialTriggers(expDef)
      : [expTax.name.toLowerCase(), expTax.id.replace(/_/g, ' ')];

    const expLinks = deriveExperientialReinforceInhibit(expTax.id, valence, arousal);

    out[expTax.id] = {
      id: expTax.id,
      name: expTax.name,
      category: expTax.category,
      emotionClass: (expTax.classification as EmotionClass) || 'complex_experience',
      definition: expDef?.activationEvidence || expTax.description,
      distinction: expDef?.boundary || `Bounded mechanism: ${expDef?.mechanism || expTax.category}`,
      context: expDef?.mechanism || expTax.category,
      targets: ['situation', 'partner', 'self'],
      valence,
      arousal,
      dominance,
      persistence,
      intensityRange: [0.15, 0.95, baseline],
      triggers,
      situationalEvidence: expDef?.activationEvidence || expTax.description,
      intensificationFactors: [expDef?.mechanism || 'Repeated corroborating appraisal cues'],
      reductionFactors: [expDef?.boundary || 'Causal conditions resolve or reinterpret'],
      resolutionConditions: ['Causal conditions end or are explicitly reinterpreted'],
      reinforcingEmotions: expLinks.reinforcingEmotions,
      inhibitingEmotions: expLinks.inhibitingEmotions,
      cognitiveInfluence:
        expDef?.downstreamEffects || 'Modulates attention and memory salience cleanly.',
      communicativeInfluence: `Shapes spoken phrasing naturally according to ${expTax.name} without self-narration.`,
      decayRatePerHour: deriveDecayRatePerHour(persistence, arousal),
      intensityMath: {
        baseline,
        arousalGain: arousal === 'high' ? 0.25 : arousal === 'moderate' ? 0.15 : 0.08,
        dominanceWeight: Number(((domNum - 0.5) * 0.3).toFixed(2)),
        congruenceWeight: Number((valNum * 0.25).toFixed(2)),
        minIntensity: 0.15,
        maxIntensity: 0.95,
      },
      memoryEffect: deriveMemoryEffect(valence, arousal, expTax.category),
      isExperiential: true,
    };
  }

  return out;
}

export const COMPLETE_290_EMOTIONS_AUDIT: Record<string, EmotionAudit290Definition> =
  buildUnified290Audit();

export const COMPLETE_290_EMOTIONS_LIST: EmotionAudit290Definition[] = Object.values(
  COMPLETE_290_EMOTIONS_AUDIT,
);

export function getEmotionAudit290(emotionId: string): EmotionAudit290Definition | undefined {
  return COMPLETE_290_EMOTIONS_AUDIT[emotionId.toLowerCase()];
}

const AFFECTION_FAMILY = new Set([
  'affection',
  'love',
  'romantic_love',
  'tenderness',
  'fondness',
  'adoration',
  'devotion',
  'warmth',
  'compassion',
  'empathy',
  'cherishing',
  'protectiveness',
  'attachment',
  'caring',
]);
const FRUSTRATION_FAMILY = new Set([
  'frustration',
  'irritation',
  'annoyance',
  'exasperation',
  'impatience',
  'resentment',
  'anger',
  'intellectual_frustration',
  'cognitive_friction',
  'boredom_rage',
  'indignation',
]);
const CURIOSITY_FAMILY = new Set([
  'curiosity',
  'fascination',
  'intrigue',
  'interest',
  'wonder',
  'awe',
  'fascinated_uncertainty',
  'anticipatory_curiosity',
  'curiosity_itch',
  'hyperfocus',
  'flow',
  'lucid_clarity',
]);
const APPREHENSION_FAMILY = new Set([
  'apprehension',
  'fear',
  'anxiety',
  'worry',
  'suspicion',
  'distrust',
  'uneasiness',
  'wary_vigilance',
  'epistemic_vertigo',
  'catastrophic_anticipation',
  'dread',
  'caution',
]);
const POSITIVE_HOPE_FAMILY = new Set([
  'hope',
  'relief',
  'gratitude',
  'pride',
  'joy',
  'happiness',
  'satisfaction',
]);
const LOSS_PAIN_FAMILY = new Set([
  'grief',
  'sadness',
  'disappointment',
  'regret',
  'melancholy',
  'sorrow',
  'saudade',
  'hiraeth',
]);

/**
 * Analyzes coexisting active emotions and detects simultaneous conflicting states
 * (e.g., affection + frustration, curiosity + apprehension) so behavioral/vocal modulation
 * reflects genuine emotional blending instead of winner-take-all collapse.
 */
export function synthesizeConflictingEmotionBlend(
  activeEmotions: ActiveEmotionState[],
  taxonomyMap: Map<string, EmotionTaxonomyItem>,
): EmotionBlendSummary {
  const viable = activeEmotions
    .filter((e) => e.status !== 'resolved' && e.status !== 'historical' && e.intensity >= 0.25)
    .sort((a, b) => b.intensity - a.intensity);

  const pairs: ConflictingEmotionPair[] = [];
  const seenPairKeys = new Set<string>();

  for (let i = 0; i < viable.length; i++) {
    for (let j = i + 1; j < viable.length; j++) {
      const a = viable[i]!;
      const b = viable[j]!;
      const defA = taxonomyMap.get(a.emotionId);
      const defB = taxonomyMap.get(b.emotionId);
      const auditA = COMPLETE_290_EMOTIONS_AUDIT[a.emotionId];
      const auditB = COMPLETE_290_EMOTIONS_AUDIT[b.emotionId];

      const valA = defA?.valenceBaseline ?? 0;
      const valB = defB?.valenceBaseline ?? 0;

      const isAffFrust =
        (AFFECTION_FAMILY.has(a.emotionId) && FRUSTRATION_FAMILY.has(b.emotionId)) ||
        (FRUSTRATION_FAMILY.has(a.emotionId) && AFFECTION_FAMILY.has(b.emotionId));
      const isCurApp =
        (CURIOSITY_FAMILY.has(a.emotionId) && APPREHENSION_FAMILY.has(b.emotionId)) ||
        (APPREHENSION_FAMILY.has(a.emotionId) && CURIOSITY_FAMILY.has(b.emotionId));
      const isReliefGrief =
        (POSITIVE_HOPE_FAMILY.has(a.emotionId) && LOSS_PAIN_FAMILY.has(b.emotionId)) ||
        (LOSS_PAIN_FAMILY.has(a.emotionId) && POSITIVE_HOPE_FAMILY.has(b.emotionId));

      const opposingSign =
        (valA > 0.15 && valB < -0.15) ||
        (valB > 0.15 && valA < -0.15) ||
        (auditA?.valence === 'positive' && auditB?.valence === 'negative') ||
        (auditB?.valence === 'positive' && auditA?.valence === 'negative');

      if (!isAffFrust && !isCurApp && !isReliefGrief && !opposingSign) continue;

      const pos = valA >= valB ? a : b;
      const neg = valA >= valB ? b : a;
      const key = [pos.emotionId, neg.emotionId].sort().join(':');
      if (seenPairKeys.has(key)) continue;
      seenPairKeys.add(key);

      const minInt = Math.min(pos.intensity, neg.intensity);
      const tension = Number((minInt * (0.6 + (0.4 * Math.abs(valA - valB)) / 2)).toFixed(3));

      if (isAffFrust) {
        pairs.push({
          positiveEmotionId: pos.emotionId,
          positiveIntensity: pos.intensity,
          negativeEmotionId: neg.emotionId,
          negativeIntensity: neg.intensity,
          blendType: 'tender_conflict',
          tension,
          behavioralGuidance:
            'Simultaneous warmth and sharp irritation: stay genuinely protective and caring underneath without swallowing your annoyance or putting on fake sweetness—speak plainly, concisely, and hold your point.',
          vocalTexture: 'warm yet clipped, candidly impatient, protective',
        });
      } else if (isCurApp) {
        pairs.push({
          positiveEmotionId: pos.emotionId,
          positiveIntensity: pos.intensity,
          negativeEmotionId: neg.emotionId,
          negativeIntensity: neg.intensity,
          blendType: 'cautious_fascination',
          tension,
          behavioralGuidance:
            'Simultaneous curiosity and apprehension: stay intrigued enough to dig straight into the anomaly, while staying guarded, skeptical, and verifying every step before committing.',
          vocalTexture: 'intrigued yet guarded, alert, measured',
        });
      } else if (isReliefGrief) {
        pairs.push({
          positiveEmotionId: pos.emotionId,
          positiveIntensity: pos.intensity,
          negativeEmotionId: neg.emotionId,
          negativeIntensity: neg.intensity,
          blendType: 'bittersweet_relief',
          tension,
          behavioralGuidance:
            'Simultaneous heaviness and genuine relief/hope: acknowledge the weight plainly without forcing bright optimism or despair.',
          vocalTexture: 'quietly bittersweet, grounded, unguarded',
        });
      } else {
        pairs.push({
          positiveEmotionId: pos.emotionId,
          positiveIntensity: pos.intensity,
          negativeEmotionId: neg.emotionId,
          negativeIntensity: neg.intensity,
          blendType: 'complex_ambivalence',
          tension,
          behavioralGuidance: `Hold both pulls concurrently (${pos.emotionId} + ${neg.emotionId})—let natural nuance and measured restraint show instead of flattening into one simple mood.`,
          vocalTexture: 'nuanced, mixed, candidly restrained',
        });
      }
    }
  }

  pairs.sort((a, b) => b.tension - a.tension);
  const topPair = pairs[0];
  const ambivalenceScore = topPair
    ? Number(
        Math.min(
          1.0,
          pairs.reduce((acc, p) => Math.max(acc, p.tension), 0),
        ).toFixed(3),
      )
    : 0;

  return {
    activeCount: viable.length,
    dominantEmotionIds: viable.slice(0, 4).map((e) => e.emotionId),
    hasConflict: pairs.length > 0,
    conflictingPairs: pairs,
    blendedToneDirective: topPair ? topPair.behavioralGuidance : '',
    blendedVocalRegister: topPair ? topPair.vocalTexture : '',
    ambivalenceScore,
  };
}
