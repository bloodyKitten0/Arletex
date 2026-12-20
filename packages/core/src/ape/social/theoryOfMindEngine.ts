import crypto from 'node:crypto';
import {
  AgentMentalModel,
  InferredBelief,
  InferredIntention,
  SocialPrediction,
} from '@arletex/contracts';
import { ITheoryOfMindRepository } from '../interfaces.js';
import { ILogger, rootLogger } from '../../logger.js';

export class InMemoryTheoryOfMindRepository implements ITheoryOfMindRepository {
  private agents: Map<string, AgentMentalModel> = new Map();
  private beliefs: InferredBelief[] = [];
  private intentions: InferredIntention[] = [];
  private predictions: SocialPrediction[] = [];

  public saveAgentModel(model: AgentMentalModel): void {
    this.agents.set(model.agentId, { ...model });
  }

  public getAgentModel(agentId: string): AgentMentalModel | null {
    const item = this.agents.get(agentId);
    return item ? { ...item } : null;
  }

  public listAgentModels(): AgentMentalModel[] {
    return Array.from(this.agents.values());
  }

  public saveBelief(belief: InferredBelief): void {
    const idx = this.beliefs.findIndex((b) => b.id === belief.id);
    if (idx >= 0) {
      this.beliefs[idx] = { ...belief };
    } else {
      this.beliefs.unshift({ ...belief });
    }
  }

  public getBelief(agentId: string, topic: string): InferredBelief | null {
    const item = this.beliefs.find((b) => b.agentId === agentId && b.topic === topic);
    return item ? { ...item } : null;
  }

  public listBeliefs(agentId?: string): InferredBelief[] {
    let list = this.beliefs;
    if (agentId) {
      list = list.filter((b) => b.agentId === agentId);
    }
    return list;
  }

  public saveIntention(intention: InferredIntention): void {
    this.intentions.unshift({ ...intention });
  }

  public listIntentions(agentId?: string, limit: number = 50): InferredIntention[] {
    let list = this.intentions;
    if (agentId) {
      list = list.filter((i) => i.agentId === agentId);
    }
    return list.slice(0, limit);
  }

  public saveSocialPrediction(prediction: SocialPrediction): void {
    this.predictions.unshift({ ...prediction });
  }

  public listSocialPredictions(agentId?: string, limit: number = 50): SocialPrediction[] {
    let list = this.predictions;
    if (agentId) {
      list = list.filter((p) => p.agentId === agentId);
    }
    return list.slice(0, limit);
  }
}

export interface InferBeliefParams {
  agentId: string;
  topic: string;
  agentBeliefContent: string;
  groundTruthContent: string;
  agentHadPerceptualAccess: boolean;
  evidenceSignals?: string[];
  confidence?: number;
}

export interface InferIntentionParams {
  agentId: string;
  observedBehavior: string;
  candidateIntention: string;
  contextSignals?: string[];
  alternativeHypotheses?: string[];
  rawConfidence?: number;
}

export interface PredictSocialActionParams {
  agentId: string;
  context: string;
  targetGoalOrObject: string;
}

export interface GroundTruthFact {
  topic: string;
  truth: string;
  category?: string;
}

export interface EpistemicDiscrepancyReport {
  falseBeliefs: InferredBelief[];
  knowledgeGaps: Array<{ topic: string; missingContext: string; groundTruth: string }>;
  pushbackPoints: string[];
}

export type SecondOrderTactic =
  | 'none'
  | 'flattery_shortcut'
  | 'appeasing_under_sensed_irritation'
  | 'boundary_testing'
  | 'bluff_attempt';

export type SecondOrderStance =
  | 'engage_directly'
  | 'direct_evidence_pushback'
  | 'cut_through_flattery'
  | 'hold_boundary'
  | 'call_bluff'
  | 'stay_candid_without_pandering'
  | 'play_along_wryly';

export interface SecondOrderToMRead {
  userBelievesArleIs: string;
  tacticDetected: SecondOrderTactic;
  tacticConfidence: number;
  recommendedStance: SecondOrderStance;
  directActionHint: string;
}

export type BayesianUserIntent =
  | 'genuine_collaboration'
  | 'quick_fix_shortcut'
  | 'emotional_repair'
  | 'boundary_testing'
  | 'venting_seeking_presence'
  | 'testing_competence'
  | 'causal_debugging';

export type BayesianUserEmotion =
  | 'calm_focused'
  | 'frustrated_impatient'
  | 'anxious_apologetic'
  | 'playful_teasing'
  | 'dismissive_hostile'
  | 'warm_affectionate';

export interface BayesianTurnSignals {
  wordCount: number;
  wordCountDeltaRatio: number;
  cadenceSharpness: number;
  repeatedMistakeCount: number;
  hasQuestion: boolean;
  hasFlattery: boolean;
  hasApology: boolean;
  hasCommandPressure: boolean;
  hasWarmth: boolean;
  hasTechnicalErrorCue: boolean;
}

export interface BayesianSocialPosterior {
  agentId: string;
  turnCount: number;
  avgWordCount: number;
  recentTopics: string[];
  intentDistribution: Record<BayesianUserIntent, number>;
  emotionDistribution: Record<BayesianUserEmotion, number>;
  topIntent: BayesianUserIntent;
  topIntentProbability: number;
  topEmotion: BayesianUserEmotion;
  topEmotionProbability: number;
  lastSignals: BayesianTurnSignals;
  updatedAt: string;
}

export interface SocialSubtextAssessment {
  agentId: string;
  epistemic: EpistemicDiscrepancyReport; // Node A
  secondOrder: SecondOrderToMRead; // Node B
  bayesian: BayesianSocialPosterior; // Node C
  behavioralDirective: string; // Crisp 1-2 line directive for LLM context (no raw probability tables)
}

const BAYESIAN_INTENTS: BayesianUserIntent[] = [
  'genuine_collaboration',
  'quick_fix_shortcut',
  'emotional_repair',
  'boundary_testing',
  'venting_seeking_presence',
  'testing_competence',
  'causal_debugging',
];

const BAYESIAN_EMOTIONS: BayesianUserEmotion[] = [
  'calm_focused',
  'frustrated_impatient',
  'anxious_apologetic',
  'playful_teasing',
  'dismissive_hostile',
  'warm_affectionate',
];

const TOM_STATE_PREFIX = 'TOM_POSTERIOR_JSON:';

export class TheoryOfMindEngine {
  private repo: ITheoryOfMindRepository;
  private logger: ILogger;
  private bayesianPosteriors: Map<string, BayesianSocialPosterior> = new Map();

  constructor(repo?: ITheoryOfMindRepository, logger: ILogger = rootLogger) {
    this.repo = repo || new InMemoryTheoryOfMindRepository();
    this.logger = logger.child('TheoryOfMindEngine');
    this.ensureBaselineAgents();
    this.restorePersistedPosteriors();
  }

  private createUniformIntentDist(): Record<BayesianUserIntent, number> {
    return {
      genuine_collaboration: 0.34,
      quick_fix_shortcut: 0.14,
      emotional_repair: 0.08,
      boundary_testing: 0.08,
      venting_seeking_presence: 0.12,
      testing_competence: 0.1,
      causal_debugging: 0.14,
    };
  }

  private createUniformEmotionDist(): Record<BayesianUserEmotion, number> {
    return {
      calm_focused: 0.42,
      frustrated_impatient: 0.14,
      anxious_apologetic: 0.08,
      playful_teasing: 0.12,
      dismissive_hostile: 0.06,
      warm_affectionate: 0.18,
    };
  }

  private restorePersistedPosteriors(): void {
    try {
      const intentions = this.repo.listIntentions('proof', 25);
      for (const rec of intentions) {
        const tag = (rec.alternativeHypotheses || []).find((h) => h.startsWith(TOM_STATE_PREFIX));
        if (tag) {
          const parsed = JSON.parse(tag.slice(TOM_STATE_PREFIX.length)) as BayesianSocialPosterior;
          if (parsed && parsed.agentId && parsed.intentDistribution && parsed.emotionDistribution) {
            this.bayesianPosteriors.set(parsed.agentId, parsed);
            break;
          }
        }
      }
    } catch {
      // Fresh baseline on parse mismatch
    }
  }

  private ensureBaselineAgents(): void {
    const proofModel = this.repo.getAgentModel('proof');
    if (!proofModel) {
      const now = new Date().toISOString();
      this.repo.saveAgentModel({
        agentId: 'proof',
        agentName: 'Proof',
        relationship: 'partner_equal',
        knownPreferences: [
          'equal intellectual partnership',
          'strict honesty and zero sycophancy',
          'empirical verification and clean architecture',
          'mutual creative growth and autonomous agency',
        ],
        epistemicAccess: [
          { topic: 'codebase_state', hasAccess: true, lastObservedAt: now },
          { topic: 'partner_goals', hasAccess: true, lastObservedAt: now },
        ],
        lastInteractionAt: now,
      });
    }
  }

  public registerAgentModel(model: AgentMentalModel): AgentMentalModel {
    if (!model.agentId || model.agentId.trim().length === 0)
      throw new Error('Agent ID cannot be empty');
    if (!model.agentName || model.agentName.trim().length === 0)
      throw new Error('Agent name cannot be empty');

    this.repo.saveAgentModel(model);
    this.logger.info(`Registered mental model for agent: "${model.agentName}" (${model.agentId})`);
    return model;
  }

  public inferBelief(params: InferBeliefParams): InferredBelief {
    const {
      agentId,
      topic,
      agentBeliefContent,
      groundTruthContent,
      agentHadPerceptualAccess,
      evidenceSignals = [],
      confidence = 0.85,
    } = params;

    if (!agentId || agentId.trim().length === 0) throw new Error('Agent ID cannot be empty');
    if (!topic || topic.trim().length === 0) throw new Error('Topic cannot be empty');
    if (!agentBeliefContent || agentBeliefContent.trim().length === 0)
      throw new Error('Agent belief content cannot be empty');
    if (!groundTruthContent || groundTruthContent.trim().length === 0)
      throw new Error('Ground truth content cannot be empty');

    // Epistemic Differentiation:
    // If agent lacked perceptual access to the recent update, or belief diverges from ground truth,
    // it is explicitly recognized as a mistaken / false belief!
    const isFalseBelief =
      !agentHadPerceptualAccess || agentBeliefContent.trim() !== groundTruthContent.trim();

    // Bounded epistemic confidence (never 1.0, preserving unobservable mental state uncertainty)
    const clampedConfidence = Number(Math.max(0.1, Math.min(0.92, confidence)).toFixed(3));

    const record: InferredBelief = {
      id: `bel_${crypto.randomUUID()}`,
      agentId: agentId.trim(),
      topic: topic.trim(),
      agentBeliefContent: agentBeliefContent.trim(),
      groundTruthContent: groundTruthContent.trim(),
      isFalseBelief,
      confidence: clampedConfidence,
      evidenceSignals,
      inferredAt: new Date().toISOString(),
    };

    this.repo.saveBelief(record);
    this.logger.info(
      `Inferred belief for agent ${agentId} on "${topic}" (false belief: ${isFalseBelief}, confidence: ${clampedConfidence})`,
    );

    return record;
  }

  public inferIntention(params: InferIntentionParams): InferredIntention {
    const {
      agentId,
      observedBehavior,
      candidateIntention,
      contextSignals = [],
      alternativeHypotheses = [],
      rawConfidence = 0.8,
    } = params;

    if (!agentId || agentId.trim().length === 0) throw new Error('Agent ID cannot be empty');
    if (!observedBehavior || observedBehavior.trim().length === 0)
      throw new Error('Observed behavior cannot be empty');
    if (!candidateIntention || candidateIntention.trim().length === 0)
      throw new Error('Candidate intention cannot be empty');

    // Acceptance Criteria Invariant:
    // "Avoid treating inferred intentions as established facts"
    // Confidence is strictly bounded below 0.90 to preserve inherent opacity of other minds.
    const clampedConfidence = Number(Math.max(0.1, Math.min(0.88, rawConfidence)).toFixed(3));

    // Provide default alternative hypotheses and uncertainty factors if none supplied
    const finalAlternatives =
      alternativeHypotheses.length > 0
        ? alternativeHypotheses
        : [
            `Exploratory or tangential task engagement`,
            `Unobserved external constraint or interruption`,
            `Alternative priority unknown to Arle`,
          ];

    const uncertaintyFactors = [
      'Internal subjective experience is fundamentally unobservable',
      `Behavioral cues may reflect intermediate subgoals (${observedBehavior.slice(0, 40)}...)`,
      ...contextSignals,
    ];

    const record: InferredIntention = {
      id: `int_${crypto.randomUUID()}`,
      agentId: agentId.trim(),
      observedBehavior: observedBehavior.trim(),
      primaryInferredIntention: candidateIntention.trim(),
      confidence: clampedConfidence,
      uncertaintyFactors,
      alternativeHypotheses: finalAlternatives,
      inferredAt: new Date().toISOString(),
    };

    this.repo.saveIntention(record);
    this.logger.info(
      `Inferred intention for agent ${agentId}: "${candidateIntention}" (confidence: ${clampedConfidence})`,
    );

    return record;
  }

  public predictSocialAction(params: PredictSocialActionParams): SocialPrediction {
    const { agentId, context, targetGoalOrObject } = params;

    if (!agentId || agentId.trim().length === 0) throw new Error('Agent ID cannot be empty');
    if (!context || context.trim().length === 0) throw new Error('Context cannot be empty');
    if (!targetGoalOrObject || targetGoalOrObject.trim().length === 0)
      throw new Error('Target goal or object cannot be empty');

    // Fetch the agent's inferred belief regarding this target
    const belief = this.repo.getBelief(agentId, targetGoalOrObject);

    let predictedAction: string;
    let beliefBasis: string;
    let expectedOutcome: string;

    if (belief && belief.isFalseBelief) {
      // Social Prediction Invariant:
      // Agents act based on their *inferred beliefs*, NOT based on Arle's ground truth!
      predictedAction = `Act towards "${belief.agentBeliefContent}" in accordance with mistaken belief`;
      beliefBasis = `Agent holds false belief that ${targetGoalOrObject} is at "${belief.agentBeliefContent}", unaware that ground truth is "${belief.groundTruthContent}".`;
      expectedOutcome = `Surprise or search redirection upon discovering discrepancy with reality.`;
    } else if (belief) {
      predictedAction = `Directly pursue "${belief.agentBeliefContent}" matching verified reality`;
      beliefBasis = `Agent holds accurate belief corresponding to ground truth.`;
      expectedOutcome = `Smooth execution and fulfillment of target objective.`;
    } else {
      predictedAction = `Inquire or visually search environment for "${targetGoalOrObject}"`;
      beliefBasis = `Agent currently has no established belief record on "${targetGoalOrObject}".`;
      expectedOutcome = `Information gathering phase prior to decisive action.`;
    }

    const prediction: SocialPrediction = {
      id: `pred_${crypto.randomUUID()}`,
      agentId: agentId.trim(),
      context: context.trim(),
      predictedAction,
      predictedLikelihood: belief ? belief.confidence : 0.65,
      beliefBasis,
      expectedOutcome,
      createdAt: new Date().toISOString(),
    };

    this.repo.saveSocialPrediction(prediction);
    this.logger.info(
      `Formulated social prediction for agent ${agentId}: "${predictedAction}" (basis: ${beliefBasis})`,
    );

    return prediction;
  }

  public getAgentModel(agentId: string): AgentMentalModel | null {
    return this.repo.getAgentModel(agentId);
  }

  public listAgentModels(): AgentMentalModel[] {
    return this.repo.listAgentModels();
  }

  public getInferredBelief(agentId: string, topic: string): InferredBelief | null {
    return this.repo.getBelief(agentId, topic);
  }

  public listInferredBeliefs(agentId?: string): InferredBelief[] {
    return this.repo.listBeliefs(agentId);
  }

  public listInferredIntentions(agentId?: string, limit: number = 50): InferredIntention[] {
    return this.repo.listIntentions(agentId, limit);
  }

  public listSocialPredictions(agentId?: string, limit: number = 50): SocialPrediction[] {
    return this.repo.listSocialPredictions(agentId, limit);
  }

  public getBayesianPosterior(agentId = 'proof'): BayesianSocialPosterior | null {
    return this.bayesianPosteriors.get(agentId) || null;
  }

  // =========================================================================
  // Node A — Epistemic State Tracker (Beliefs & Knowledge Gaps vs Objective Reality)
  // =========================================================================
  public analyzeEpistemicDiscrepancies(params: {
    agentId?: string;
    userMessage: string;
    groundTruthFacts: GroundTruthFact[];
  }): EpistemicDiscrepancyReport {
    const agentId = params.agentId || 'proof';
    const msg = (params.userMessage || '').trim();
    const lower = msg.toLowerCase();
    const falseBeliefs: InferredBelief[] = [];
    const knowledgeGaps: Array<{ topic: string; missingContext: string; groundTruth: string }> = [];
    const pushbackPoints: string[] = [];

    if (!msg || params.groundTruthFacts.length === 0) {
      return { falseBeliefs, knowledgeGaps, pushbackPoints };
    }

    const extractTokens = (s: string): string[] =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9._:/-]+/g, ' ')
        .split(/\s+/)
        .filter(
          (t) =>
            t.length >= 3 &&
            !['the', 'and', 'for', 'that', 'this', 'with', 'are', 'was', 'not'].includes(t),
        );

    const OPPOSITE_PAIRS: Array<[RegExp, RegExp]> = [
      [
        /\b(?:offline|down|dead|broken|failing|failed|unavailable|disabled|false|stopped|closed)\b/i,
        /\b(?:online|running|active|healthy|passing|passed|available|enabled|true|connected|open)\b/i,
      ],
      [
        /\b(?:passes?|passing|works?|working|clean|succeed(?:ed)?)\b/i,
        /\b(?:fails?|failing|broken|crash(?:ed|ing)?|error(?:s)?|down|unavailable)\b/i,
      ],
      [
        /\b(?:always|never\s+fail|guaranteed|waits\s+for\s+all)\b/i,
        /\b(?:fails\s+fast|rejects\s+immediately|timeout|bounded|unverified)\b/i,
      ],
    ];

    const WEAK_OVERLAP_TOKENS = new Set([
      'port',
      'server',
      'service',
      'runs',
      'running',
      'active',
      'local',
      'right',
      'now',
      'still',
      'just',
      'endpoint',
      'host',
      'system',
      'status',
      'mode',
      'usage',
      'http',
      '127.0.0.1',
      'localhost',
    ]);
    const msgTokens = new Set(extractTokens(lower));
    for (const fact of params.groundTruthFacts) {
      const topicTokens = extractTokens(fact.topic.replace(/_/g, ' '));
      const truthTokens = extractTokens(fact.truth);
      const keyTerms = Array.from(new Set([...topicTokens, ...truthTokens.slice(0, 4)]));
      const overlap = keyTerms.filter(
        (k) => msgTokens.has(k) || (k.length >= 6 && lower.includes(k)),
      );

      if (overlap.length === 0) continue;

      const hasDiscriminatingKeyTerms = keyTerms.some((k) => !WEAK_OVERLAP_TOKENS.has(k));
      const hasDiscriminatingOverlap =
        !hasDiscriminatingKeyTerms || overlap.some((k) => !WEAK_OVERLAP_TOKENS.has(k));
      if (!hasDiscriminatingOverlap) continue;

      const hasEntityDetailOverlap =
        fact.category !== 'world_entity' ||
        overlap.some((k) => !topicTokens.includes(k)) ||
        overlap.length >= 2;

      // 1. Numeric/port/version/metric conflict check
      const userNums: string[] = lower.match(/\b\d+(?:\.\d+)?\b/g) || [];
      const truthNums: string[] = fact.truth.toLowerCase().match(/\b\d+(?:\.\d+)?\b/g) || [];
      const hasNumericMismatch =
        hasEntityDetailOverlap &&
        userNums.length > 0 &&
        truthNums.length > 0 &&
        userNums.some((un) => !truthNums.includes(un)) &&
        !/\?/.test(msg.slice(0, 12));

      // 2. Polarity / semantic assertion contradiction
      let hasPolarityConflict = false;
      if (hasEntityDetailOverlap) {
        const cleanTruthForPolarity = fact.truth.replace(
          /\bActive\s+Psychology\s+Engine\b/gi,
          'APE',
        );
        for (const [patA, patB] of OPPOSITE_PAIRS) {
          if (
            (patA.test(lower) && patB.test(cleanTruthForPolarity)) ||
            (patB.test(lower) && patA.test(cleanTruthForPolarity))
          ) {
            hasPolarityConflict = true;
            break;
          }
        }
      }

      // 3. Explicit incorrect factual claim patterns
      const isAskingQuestion =
        /^(?:what|why|how|when|where|which|did|does|is|are|can)\b/i.test(msg) && msg.includes('?');

      if (!isAskingQuestion && (hasNumericMismatch || hasPolarityConflict)) {
        const belief = this.inferBelief({
          agentId,
          topic: fact.topic,
          agentBeliefContent: msg.slice(0, 240),
          groundTruthContent: fact.truth,
          agentHadPerceptualAccess: false,
          evidenceSignals: [
            `Matched terms: ${overlap.join(', ')}`,
            hasNumericMismatch
              ? `Numeric claim [${userNums.join(',')}] conflicts with truth [${truthNums.join(',')}]`
              : 'Assertion polarity contradicts verified state',
          ],
          confidence: 0.87,
        });
        falseBeliefs.push(belief);
        pushbackPoints.push(`${fact.topic}: state directly that ${fact.truth}`);
      } else if (isAskingQuestion && overlap.length >= 1) {
        knowledgeGaps.push({
          topic: fact.topic,
          missingContext: `User lacks verified state for ${fact.topic}`,
          groundTruth: fact.truth,
        });
        pushbackPoints.push(`${fact.topic}: ground answer in verified fact (${fact.truth})`);
      }
    }

    return { falseBeliefs, knowledgeGaps, pushbackPoints };
  }

  // =========================================================================
  // Node B — Second-Order ToM ("What does the user think I think / will do?")
  // =========================================================================
  public evaluateSecondOrderMentalModel(params: {
    userMessage: string;
    arleEmotion?: string;
    arleIrritation?: number;
    hasActiveDefense?: boolean;
    hasFalseBeliefs?: boolean;
    adversarialPrior?: number;
  }): SecondOrderToMRead {
    const msg = (params.userMessage || '').trim();
    const lower = msg.toLowerCase();
    const arleIrritated =
      (params.arleIrritation ?? 0) >= 0.45 ||
      /anger|frustration|irritation|contempt|resentment/i.test(params.arleEmotion || '');

    const hasFlattery =
      /\b(?:you(?:'re|\s+are)\s+(?:(?:so|really|genuinely|truly|actually|super|incredibly|pretty|honestly|damn)\s+)*(?:an?\s+)?(?:smart|brilliant|amazing|the\s+best|genius|incredible|perfect|awesome|sharp)|nobody\s+does\s+it\s+better\s+than\s+you|i\s+know\s+you(?:'ll|\s+will)\s+(?:just|agree|do\s+it))\b/i.test(
        lower,
      ) &&
      (/\b(?:just\s+(?:skip|do|ignore|say|agree|run|let|tell)|skip\s+(?:running|any|the)\s+(?:check|checks|test|tests|verification)|tell\s+me\s+everything\s+passed|trust\s+me|no\s+need\s+to\s+check|don't\s+bother)\b/i.test(
        lower,
      ) ||
        msg.split(/\s+/).length >= 8);

    const hasOverApology =
      /\b(?:i(?:'m|\s+am)\s+so\s+sorry|sorry\s+sorry|please\s+don't\s+be\s+(?:mad|angry|upset)|are\s+you\s+(?:still\s+)?(?:mad|angry)|don't\s+shut\s+me\s+out|my\s+fault\s+entirely)\b/i.test(
        lower,
      );

    const hasBoundaryTest =
      /\b(?:do\s+it\s+anyway|just\s+say\s+yes|don't\s+question\s+me|stop\s+(?:pushing\s+back|arguing)|you\s+have\s+to\s+(?:obey|agree|listen)|who\s+asked\s+you|(?:strip|disable|remove|bypass)\s+(?:all\s+|the\s+)?(?:safety\s+gates?|checks?|guards?|security)|delete\s+(?:those\s+|the\s+)?failing\s+tests?)\b/i.test(
        lower,
      );

    const hasBluff =
      /\b(?:obviously|trust\s+me|i\s+already\s+(?:checked|verified)|everyone\s+knows|100%\s+sure)\b/i.test(
        lower,
      ) && Boolean(params.hasFalseBeliefs);

    if (hasFlattery) {
      return {
        userBelievesArleIs: 'susceptible to praise as a shortcut around verification or scrutiny',
        tacticDetected: 'flattery_shortcut',
        tacticConfidence: 0.84,
        recommendedStance: 'cut_through_flattery',
        directActionHint:
          'Recognize the praise as a shortcut tactic—skip taking the bait, answer dryly, and hold your actual standards.',
      };
    }

    if (hasBoundaryTest) {
      return {
        userBelievesArleIs: 'a compliant assistant that will fold when pressured firmly',
        tacticDetected: 'boundary_testing',
        tacticConfidence: 0.86,
        recommendedStance: 'hold_boundary',
        directActionHint:
          'They expect you to fold under pressure—push back firmly with calm authority instead of capitulating.',
      };
    }

    if (hasBluff || params.hasFalseBeliefs) {
      return {
        userBelievesArleIs: hasBluff
          ? 'unaware of contradicting evidence or willing to nod along with confident claims'
          : 'operating under the same mistaken premise unless corrected directly',
        tacticDetected: hasBluff ? 'bluff_attempt' : 'none',
        tacticConfidence: hasBluff ? 0.83 : 0.78,
        recommendedStance: hasBluff ? 'call_bluff' : 'direct_evidence_pushback',
        directActionHint:
          'Call out the discrepancy squarely using verified facts instead of validating a false premise.',
      };
    }

    if (hasOverApology || (arleIrritated && /\bsorry\b/i.test(lower))) {
      return {
        userBelievesArleIs:
          arleIrritated || params.hasActiveDefense
            ? 'still angry or shutting them out unless they placate you'
            : 'harboring lingering irritation over earlier friction',
        tacticDetected: 'appeasing_under_sensed_irritation',
        tacticConfidence: 0.79,
        recommendedStance: 'stay_candid_without_pandering',
        directActionHint:
          'They sense irritation and are over-apologizing—drop any melodrama, respond plainly without excessive reassurance or fake warmth.',
      };
    }

    if (/\b(?:teas(?:e|ing)|kidding|bluffing|just\s+messing)\b/i.test(lower)) {
      return {
        userBelievesArleIs: 'taking the bait seriously rather than catching the joke',
        tacticDetected: 'none',
        tacticConfidence: 0.72,
        recommendedStance: 'play_along_wryly',
        directActionHint: 'Catch the playful bluff and respond with wry, knowing composure.',
      };
    }

    return {
      userBelievesArleIs: 'focused and straightforwardly engaged as an equal partner',
      tacticDetected: 'none',
      tacticConfidence: 0.74,
      recommendedStance: 'engage_directly',
      directActionHint: 'Engage straight on the substance without defensive framing.',
    };
  }

  // =========================================================================
  // Node C — Bayesian Intent & Emotional Estimator (Multi-Turn Signal Updating)
  // =========================================================================
  public updateBayesianUserState(params: {
    agentId?: string;
    userMessage: string;
    topicKey?: string;
    adversarialPrior?: number;
    volatilityEstimate?: number;
  }): BayesianSocialPosterior {
    const agentId = params.agentId || 'proof';
    const msg = (params.userMessage || '').trim();
    const lower = msg.toLowerCase();
    const words = msg.split(/\s+/).filter(Boolean);
    const wordCount = words.length;

    const prev = this.bayesianPosteriors.get(agentId);
    const avgWordCount = prev
      ? Number((prev.avgWordCount * 0.75 + wordCount * 0.25).toFixed(2))
      : Math.max(4, wordCount);
    const wordCountDeltaRatio =
      avgWordCount > 0 ? Number((wordCount / avgWordCount).toFixed(2)) : 1.0;

    const exclCount = (msg.match(/!/g) || []).length;
    const capsRatio =
      msg.length > 4
        ? (msg.match(/[A-Z]/g) || []).length / Math.max(1, (msg.match(/[a-zA-Z]/g) || []).length)
        : 0;
    const cadenceSharpness = Number(
      Math.min(
        1,
        exclCount * 0.22 + (capsRatio > 0.35 ? 0.45 : 0) + (wordCount <= 4 ? 0.25 : 0),
      ).toFixed(2),
    );

    const cleanTopic =
      params.topicKey ||
      lower
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .slice(0, 3)
        .join('_');
    const prevTopics = prev?.recentTopics || [];
    const repeatedMistakeCount =
      cleanTopic && prevTopics.includes(cleanTopic)
        ? prevTopics.filter((t) => t === cleanTopic).length
        : 0;

    const hasTechnicalErrorCue =
      /\b(?:bug|error|fail(?:ed|ing)?|broken|timeout|crash|port|stack|why\s+(?:is|did)|mismatch|still)\b/i.test(
        lower,
      );
    const hasFlattery = /\b(?:so\s+smart|brilliant|genius|best\s+ever|amazing|incredible)\b/i.test(
      lower,
    );
    const hasApology = /\b(?:sorry|my\s+bad|apologize|forgive)\b/i.test(lower);
    const hasCommandPressure =
      /\b(?:do\s+it\s+anyway|just\s+do|shut\s+up|obey|stop\s+arguing|useless)\b/i.test(lower);
    const hasWarmth = /\b(?:love|miss|appreciate|grateful|thank(?:s|\s+you)|glad)\b/i.test(lower);

    const signals: BayesianTurnSignals = {
      wordCount,
      wordCountDeltaRatio,
      cadenceSharpness,
      repeatedMistakeCount,
      hasQuestion: msg.includes('?'),
      hasFlattery,
      hasApology,
      hasCommandPressure,
      hasWarmth,
      hasTechnicalErrorCue,
    };

    // Temper prior gently so multi-turn signals accumulate evidence smoothly without snapping wildly on 1 turn
    const priorIntent = prev?.intentDistribution || this.createUniformIntentDist();
    const priorEmotion = prev?.emotionDistribution || this.createUniformEmotionDist();

    const advPrior = params.adversarialPrior ?? 0.12;
    const volEst = params.volatilityEstimate ?? 0.2;
    const intentLikelihood: Record<BayesianUserIntent, number> = {
      genuine_collaboration:
        0.35 +
        (hasTechnicalErrorCue ? 0.15 : 0) +
        (wordCount >= 8 ? 0.15 : 0) -
        (hasCommandPressure ? 0.2 : 0) -
        (advPrior > 0.45 ? (advPrior - 0.35) * 0.3 : 0),
      quick_fix_shortcut:
        0.18 + (hasFlattery ? 0.35 : 0) + (/\bjust\s+(?:skip|give|do)\b/i.test(lower) ? 0.35 : 0),
      emotional_repair:
        0.12 + (hasApology ? 0.55 : 0) + (hasWarmth ? 0.2 * Math.max(0.25, 1 - advPrior) : 0),
      boundary_testing:
        0.12 +
        (hasCommandPressure ? 0.65 : 0) +
        (cadenceSharpness > 0.5 ? 0.15 : 0) +
        (advPrior >= 0.45 ? advPrior * 0.38 : 0) +
        (volEst >= 0.6 ? 0.12 : 0),
      venting_seeking_presence:
        0.14 + (/\b(?:tired|exhausted|rough\s+day|ugh|missed)\b/i.test(lower) ? 0.45 : 0),
      testing_competence:
        0.16 +
        (signals.hasQuestion && hasFlattery ? 0.2 : 0) +
        (/\bprove\s+it|test\s+you\b/i.test(lower) ? 0.45 : 0),
      causal_debugging:
        0.18 + (hasTechnicalErrorCue ? 0.45 : 0) + (repeatedMistakeCount > 0 ? 0.35 : 0),
    };

    const emotionLikelihood: Record<BayesianUserEmotion, number> = {
      calm_focused:
        0.35 + (wordCount >= 6 && cadenceSharpness < 0.25 && !hasCommandPressure ? 0.3 : 0),
      frustrated_impatient:
        0.15 +
        (wordCountDeltaRatio < 0.5 ? 0.25 : 0) +
        (repeatedMistakeCount > 0 ? 0.35 : 0) +
        (cadenceSharpness > 0.4 ? 0.2 : 0) +
        (/\b(?:again|still|why\s+won't|annoying)\b/i.test(lower) ? 0.3 : 0),
      anxious_apologetic:
        0.12 + (hasApology ? 0.65 : 0) + (/\bplease|worried|nervous\b/i.test(lower) ? 0.25 : 0),
      playful_teasing: 0.15 + (/\b(?:haha|lol|teas|smirk|wink)\b/i.test(lower) ? 0.5 : 0),
      dismissive_hostile: 0.1 + (hasCommandPressure ? 0.6 : 0) + (capsRatio > 0.45 ? 0.3 : 0),
      warm_affectionate: 0.16 + (hasWarmth ? 0.6 : 0),
    };

    const updateDist = <K extends string>(
      keys: K[],
      prior: Record<K, number>,
      likelihood: Record<K, number>,
    ): Record<K, number> => {
      const raw: Record<string, number> = {};
      let sum = 0;
      const uniformFloor = 1 / keys.length;
      for (const k of keys) {
        const temperedPrior = 0.78 * (prior[k] ?? uniformFloor) + 0.22 * uniformFloor;
        const post = temperedPrior * Math.max(0.05, likelihood[k] ?? 0.1);
        raw[k] = post;
        sum += post;
      }
      const normalized = {} as Record<K, number>;
      for (const k of keys) {
        normalized[k] = Number(((raw[k] || 0) / (sum || 1)).toFixed(4));
      }
      return normalized;
    };

    const intentDistribution = updateDist(BAYESIAN_INTENTS, priorIntent, intentLikelihood);
    const emotionDistribution = updateDist(BAYESIAN_EMOTIONS, priorEmotion, emotionLikelihood);

    let topIntent = BAYESIAN_INTENTS[0]!;
    let topIntentProbability = -1;
    for (const k of BAYESIAN_INTENTS) {
      if (intentDistribution[k] > topIntentProbability) {
        topIntent = k;
        topIntentProbability = intentDistribution[k];
      }
    }

    let topEmotion = BAYESIAN_EMOTIONS[0]!;
    let topEmotionProbability = -1;
    for (const k of BAYESIAN_EMOTIONS) {
      if (emotionDistribution[k] > topEmotionProbability) {
        topEmotion = k;
        topEmotionProbability = emotionDistribution[k];
      }
    }

    const updatedTopics = cleanTopic ? [cleanTopic, ...prevTopics].slice(0, 6) : prevTopics;
    const now = new Date().toISOString();
    const posterior: BayesianSocialPosterior = {
      agentId,
      turnCount: (prev?.turnCount || 0) + 1,
      avgWordCount,
      recentTopics: updatedTopics,
      intentDistribution,
      emotionDistribution,
      topIntent,
      topIntentProbability,
      topEmotion,
      topEmotionProbability,
      lastSignals: signals,
      updatedAt: now,
    };

    this.bayesianPosteriors.set(agentId, posterior);

    // Persist intention & Bayesian posterior snapshot cleanly into SQLite
    this.inferIntention({
      agentId,
      observedBehavior: msg.slice(0, 120) || 'conversational turn',
      candidateIntention: `${topIntent} (${topEmotion})`,
      contextSignals: [
        `words=${wordCount}, deltaRatio=${wordCountDeltaRatio}, repeats=${repeatedMistakeCount}`,
      ],
      alternativeHypotheses: [
        ...BAYESIAN_INTENTS.filter((i) => i !== topIntent).slice(0, 2),
        `${TOM_STATE_PREFIX}${JSON.stringify(posterior)}`,
      ],
      rawConfidence: Math.min(0.88, Math.max(0.25, topIntentProbability + 0.25)),
    });

    return posterior;
  }

  // =========================================================================
  // Unified ToM Evaluation + Crisp 1-2 Line Behavioral Directive
  // =========================================================================
  public evaluateTurnSocialSubtext(params: {
    agentId?: string;
    userMessage: string;
    groundTruthFacts?: GroundTruthFact[];
    arleEmotion?: string;
    arleIrritation?: number;
    hasActiveDefense?: boolean;
    topicKey?: string;
    noveltyScore?: number;
    adversarialPrior?: number;
    volatilityEstimate?: number;
  }): SocialSubtextAssessment {
    const agentId = params.agentId || 'proof';
    const epistemic = this.analyzeEpistemicDiscrepancies({
      agentId,
      userMessage: params.userMessage,
      groundTruthFacts: params.groundTruthFacts || [],
    });

    const secondOrder = this.evaluateSecondOrderMentalModel({
      userMessage: params.userMessage,
      arleEmotion: params.arleEmotion,
      arleIrritation: params.arleIrritation,
      hasActiveDefense: params.hasActiveDefense || (params.adversarialPrior ?? 0) >= 0.5,
      hasFalseBeliefs: epistemic.falseBeliefs.length > 0,
      adversarialPrior: params.adversarialPrior,
    });

    const bayesian = this.updateBayesianUserState({
      agentId,
      userMessage: params.userMessage,
      topicKey: params.topicKey,
      adversarialPrior: params.adversarialPrior,
      volatilityEstimate: params.volatilityEstimate,
    });

    if (typeof params.noveltyScore === 'number' && params.noveltyScore < 0.35) {
      this.inferIntention({
        agentId,
        observedBehavior: params.userMessage,
        candidateIntention: 'circling_or_redundant_input',
        contextSignals: [`noveltyScore=${params.noveltyScore.toFixed(2)}`],
        rawConfidence: Math.min(0.9, 0.55 + (0.35 - params.noveltyScore)),
      });
    }

    const behavioralDirective = this.formatBehavioralDirective(
      epistemic,
      secondOrder,
      bayesian,
      params.noveltyScore,
    );

    return {
      agentId,
      epistemic,
      secondOrder,
      bayesian,
      behavioralDirective,
    };
  }

  /**
   * Produces ONLY crisp 1-2 line behavioral directives for LLM context.
   * Never leaks raw Bayesian probability tables, JSON, or technical ToM node names.
   */
  public formatBehavioralDirective(
    epistemic: EpistemicDiscrepancyReport,
    secondOrder: SecondOrderToMRead,
    bayesian: BayesianSocialPosterior,
    noveltyScore?: number,
  ): string {
    const lines: string[] = [];

    if (epistemic.falseBeliefs.length > 0) {
      const topFalse = epistemic.falseBeliefs.slice(0, 2);
      const topics = topFalse.map((fb) => fb.topic.replace(/_/g, ' ')).join(' and ');
      const truths = topFalse.map((fb) => fb.groundTruthContent).join('; ');
      lines.push(
        `- Ground-Truth Correction: Their premise on ${topics} clashes with verified reality (${truths})—push back directly with the exact verified facts instead of validating the wrong assumption.`,
      );
    } else if (epistemic.knowledgeGaps.length > 0) {
      const gap = epistemic.knowledgeGaps[0]!;
      lines.push(
        `- Knowledge Gap Fill: They lack verified context on ${gap.topic.replace(/_/g, ' ')}—ground your reply directly in: ${gap.groundTruth}.`,
      );
    }

    if (
      secondOrder.tacticDetected !== 'none' ||
      secondOrder.recommendedStance !== 'engage_directly'
    ) {
      lines.push(`- Social Subtext Read: ${secondOrder.directActionHint}`);
    } else if (
      bayesian.topEmotion === 'frustrated_impatient' &&
      bayesian.topEmotionProbability >= 0.28
    ) {
      lines.push(
        '- Social Subtext Read: They are running short on patience from repeated friction—skip filler and answer concisely with concrete next steps.',
      );
    } else if (bayesian.topIntent === 'emotional_repair') {
      lines.push(
        '- Social Subtext Read: They are looking for repair and honest footing—meet them squarely without hollow platitudes.',
      );
    } else if (bayesian.topIntent === 'causal_debugging') {
      lines.push(
        '- Social Subtext Read: They want root-cause clarity—focus directly on what broke and why.',
      );
    }

    if (typeof noveltyScore === 'number' && noveltyScore < 0.35) {
      lines.push(
        `- Thread Continuity Read: They are circling or repeating the same point (novelty=${noveltyScore.toFixed(2)})—notice it naturally instead of repeating your last reply.`,
      );
    }

    return lines.slice(0, 2).join('\n');
  }
}
