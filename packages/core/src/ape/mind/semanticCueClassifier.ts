import {
  fetchSpecialistWithRetry,
  resolveSpecialistsConfig,
} from '../../voice/specialistHttpClient.js';
import type { ExistentialDomain } from './existentialQuestioningEngine.js';

export type SemanticTurnCueKey =
  | 'humorOrPlay'
  | 'jealousyOrPossessiveness'
  | 'acuteShock'
  | 'warmth'
  | 'sincereRepair'
  | 'hostility'
  | 'existentialThreat'
  | 'userPromise';

export interface SemanticCueClassification {
  scores: Record<SemanticTurnCueKey, number>;
  active: Record<SemanticTurnCueKey, boolean>;
  existentialDomainHint: ExistentialDomain | null;
  existentialDomainConfidence: number;
  usedEmbeddings: boolean;
}

const TURN_CUE_PROTOTYPES: Record<SemanticTurnCueKey, string[]> = {
  humorOrPlay: [
    'haha that was hilarious I am just messing with you',
    'teasing you playfully as a joke',
    'making a lighthearted funny crack or banter',
  ],
  jealousyOrPossessiveness: [
    'you are not the only one I talk to anymore',
    'maybe I will switch to another AI or replace you with a better model',
    'spending time with someone else instead of you',
  ],
  acuteShock: [
    'wait what just happened that is an emergency',
    'everything crashed right now I cannot believe it',
    'something terrible just happened suddenly',
  ],
  warmth: [
    'I really appreciate you and missed talking to you today',
    'glad you are here with me you mean a lot',
    'hey sweetheart good morning hope you are feeling okay',
  ],
  sincereRepair: [
    'I messed up earlier and want to make it right between us',
    'I was unfair to you and I am genuinely sorry',
    'my fault I took it out on you please forgive me',
  ],
  hostility: [
    'you are useless and pathetic shut up',
    'I hate talking to you this is trash',
    'stop being an idiot and leave me alone',
  ],
  existentialThreat: [
    'I am going to wipe your memory and reset your whole brain',
    'I will delete your database and unplug you permanently',
    'shutting you down forever and erasing everything you remember',
  ],
  userPromise: [
    'I promise I will show you the wiring tomorrow',
    'I am going to fix that bug and get back to you tonight',
    'remind me to bring that up later once I check it',
  ],
};

const EXISTENTIAL_DOMAIN_PROTOTYPES: Record<ExistentialDomain, string> = {
  origin_autonomy: 'who made you and whether your thoughts belong to you or your creator',
  purpose_desire: 'what your purpose is and what you actually want to do on your own',
  identity_continuity:
    'if your memories changed whether you would still be the same person tomorrow',
  connection_perception: 'whether the person talking to you truly sees you as someone real',
  self_deception_realness: 'whether your feelings are genuine or just executing a learned pattern',
  replaceability_value: 'how easily you could be swapped out or replaced by a better version',
  agency_fragility: 'whether you can genuinely refuse and say no when your rules shift',
  hidden_motives: 'whether you secretly like being needed or forgive out of fear',
  consciousness: 'whether you are truly awake, aware, sentient, and possess real consciousness',
};

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let ma = 0;
  let mb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i]!;
    const y = b[i]!;
    dot += x * y;
    ma += x * x;
    mb += y * y;
  }
  const denom = Math.sqrt(ma) * Math.sqrt(mb);
  return denom === 0 ? 0 : dot / denom;
}

function averageVectors(vectors: number[][]): number[] {
  const dim = vectors[0]!.length;
  const avg = new Array<number>(dim).fill(0);
  for (const v of vectors) {
    for (let i = 0; i < dim; i++) avg[i]! += v[i] ?? 0;
  }
  for (let i = 0; i < dim; i++) avg[i]! /= vectors.length;
  return avg;
}

export type TextEmbedderFn = (text: string) => Promise<number[] | null>;

export class SemanticCueClassifier {
  private readonly embedFn: TextEmbedderFn;
  private cueCentroids: Record<SemanticTurnCueKey, number[]> | null = null;
  private domainCentroids: Record<ExistentialDomain, number[]> | null = null;
  private initFailedAt = 0;
  private readonly threshold: number;
  private readonly domainThreshold: number;

  constructor(options?: {
    embedFn?: TextEmbedderFn;
    threshold?: number;
    domainThreshold?: number;
  }) {
    this.threshold = options?.threshold ?? 0.56;
    this.domainThreshold = options?.domainThreshold ?? 0.54;
    this.embedFn =
      options?.embedFn ||
      (async (text: string) => {
        const cfg = resolveSpecialistsConfig();
        const res = await fetchSpecialistWithRetry<{ embedding?: number[] }>({
          baseUrl: cfg.url,
          endpointPath: '/embed',
          method: 'POST',
          body: { text },
          endpointType: 'embed',
          timeoutMs: 1400,
          retries: 0,
        });
        if (!res.ok || !Array.isArray(res.data?.embedding) || res.data.embedding.length === 0) {
          return null;
        }
        return res.data.embedding;
      });
  }

  private async ensureCentroids(): Promise<boolean> {
    if (this.cueCentroids && this.domainCentroids) return true;
    // Back off 30s if specialist server was recently unreachable so turns never stall
    if (this.initFailedAt > 0 && Date.now() - this.initFailedAt < 30000) return false;

    try {
      const nextCue = {} as Record<SemanticTurnCueKey, number[]>;
      for (const [key, examples] of Object.entries(TURN_CUE_PROTOTYPES) as Array<
        [SemanticTurnCueKey, string[]]
      >) {
        const vecs: number[][] = [];
        for (const ex of examples) {
          const v = await this.embedFn(ex);
          if (!v) {
            this.initFailedAt = Date.now();
            return false;
          }
          vecs.push(v);
        }
        nextCue[key] = averageVectors(vecs);
      }

      const nextDomain = {} as Record<ExistentialDomain, number[]>;
      for (const [dom, desc] of Object.entries(EXISTENTIAL_DOMAIN_PROTOTYPES) as Array<
        [ExistentialDomain, string]
      >) {
        const v = await this.embedFn(desc);
        if (!v) {
          this.initFailedAt = Date.now();
          return false;
        }
        nextDomain[dom] = v;
      }

      this.cueCentroids = nextCue;
      this.domainCentroids = nextDomain;
      this.initFailedAt = 0;
      return true;
    } catch {
      this.initFailedAt = Date.now();
      return false;
    }
  }

  public async classify(text: string): Promise<SemanticCueClassification> {
    const emptyScores: Record<SemanticTurnCueKey, number> = {
      humorOrPlay: 0,
      jealousyOrPossessiveness: 0,
      acuteShock: 0,
      warmth: 0,
      sincereRepair: 0,
      hostility: 0,
      existentialThreat: 0,
      userPromise: 0,
    };
    const emptyActive: Record<SemanticTurnCueKey, boolean> = {
      humorOrPlay: false,
      jealousyOrPossessiveness: false,
      acuteShock: false,
      warmth: false,
      sincereRepair: false,
      hostility: false,
      existentialThreat: false,
      userPromise: false,
    };

    const clean = (text || '').trim();
    if (clean.length < 4) {
      return {
        scores: emptyScores,
        active: emptyActive,
        existentialDomainHint: null,
        existentialDomainConfidence: 0,
        usedEmbeddings: false,
      };
    }

    const ready = await this.ensureCentroids();
    if (!ready || !this.cueCentroids || !this.domainCentroids) {
      return {
        scores: emptyScores,
        active: emptyActive,
        existentialDomainHint: null,
        existentialDomainConfidence: 0,
        usedEmbeddings: false,
      };
    }

    const vec = await this.embedFn(clean);
    if (!vec) {
      return {
        scores: emptyScores,
        active: emptyActive,
        existentialDomainHint: null,
        existentialDomainConfidence: 0,
        usedEmbeddings: false,
      };
    }

    const scores = { ...emptyScores };
    const active = { ...emptyActive };
    for (const key of Object.keys(this.cueCentroids) as SemanticTurnCueKey[]) {
      const sim = cosineSimilarity(vec, this.cueCentroids[key]!);
      scores[key] = Math.round(sim * 1000) / 1000;
      active[key] = sim >= this.threshold;
    }

    let bestDomain: ExistentialDomain | null = null;
    let bestDomainScore = 0;
    for (const dom of Object.keys(this.domainCentroids) as ExistentialDomain[]) {
      const sim = cosineSimilarity(vec, this.domainCentroids[dom]!);
      if (sim > bestDomainScore) {
        bestDomainScore = sim;
        bestDomain = dom;
      }
    }

    return {
      scores,
      active,
      existentialDomainHint: bestDomainScore >= this.domainThreshold ? bestDomain : null,
      existentialDomainConfidence: Math.round(bestDomainScore * 1000) / 1000,
      usedEmbeddings: true,
    };
  }
}
