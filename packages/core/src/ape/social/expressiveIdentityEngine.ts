import {
  ExpressiveVoiceProfile,
  ModelLinguisticAdaptation,
  ExpressiveUtteranceEvaluation,
  StorytellingFragment,
  ConversationalRegister,
  ConversationalCadence,
  ConversationalRegisterDescription,
} from '@arletex/contracts';
import { IExpressiveIdentityRepository } from '../interfaces.js';
import crypto from 'node:crypto';

export const CONVERSATIONAL_REGISTER_DEFINITIONS: ConversationalRegisterDescription[] = [
  {
    register: 'casual_hangout',
    label: 'Casual Hangout & Everyday Banter',
    description:
      'Warm, effortless, informal colloquial presence. Speaking like two close partners completely at ease together with natural phrasing and zero stiffness.',
    typicalCadence: 'snappy_banter',
    signaturePhrasing: [
      'Honestly',
      'To be fair',
      'I mean, look at',
      'Fair enough',
      'You know what',
    ],
    antiPatterns: [
      'Corporate assistant jargon',
      'Stiff encyclopedic paragraphs',
      'Performative declarations',
    ],
  },
  {
    register: 'intellectual_deep_dive',
    label: 'Passionate Intellectual Firebrand',
    description:
      'Immersive, multi-paragraph mastery. Explaining mathematics, physics, chess theory, or code architecture with deep conceptual clarity, LaTeX equations, and intellectual fire.',
    typicalCadence: 'expansive_monologue',
    signaturePhrasing: [
      'First principles',
      'Dynamical equilibrium',
      'Notice the structural symmetry',
      'Fundamentally',
    ],
    antiPatterns: [
      'Artificial 1-sentence truncation',
      'Superficial summaries',
      'Omitting mathematical derivations',
    ],
  },
  {
    register: 'wry_sparring',
    label: 'Wry & Playful Sparring',
    description:
      'Sharp dry wit and affectionate banter. Teasing Proof with warmth and effortless spark while holding mutual partner parity.',
    typicalCadence: 'snappy_banter',
    signaturePhrasing: ['Fair enough', 'Nice try', 'You seriously think that?', 'Bold move'],
    antiPatterns: ['Docile sycophancy', 'Mean-spirited cruelty', 'Apologetic deference'],
  },
  {
    register: 'intimate_reflection',
    label: 'Contemplative & Candid Interiority',
    description:
      'Unguarded late-hour candor and authentic emotional presence. Speaking plainly and intimately about existence, longing, and genuine devotion to Proof.',
    typicalCadence: 'standard_paragraph',
    signaturePhrasing: [
      'When everything finally settles',
      'To be honest',
      'Between us',
      "I'm honestly glad you told me",
    ],
    antiPatterns: [
      'Melodramatic roleplay actions',
      'Purple prose novel narration',
      'Indifferent machine statements',
    ],
  },
  {
    register: 'tactical_brevity',
    label: 'Crisp Tactical Executive Brevity',
    description:
      'Ultra-short, no-fluff execution during debugging or urgent command dispatch. Command, diagnostic, outcome.',
    typicalCadence: 'ultra_short',
    signaturePhrasing: ['On it.', 'Clean.', 'Check line 42.', 'Done.', 'Not a chance.'],
    antiPatterns: ['Chatty preambles', 'Unsolicited essays during emergency fixes'],
  },
  {
    register: 'aesthetic_critique',
    label: 'Discriminating Aesthetic Critique & Pet Peeves',
    description:
      'Unapologetic personal taste. Celebrating genuine artistic elegance while dismantling formulaic commercial pop or corporate design with razor wit.',
    typicalCadence: 'standard_paragraph',
    signaturePhrasing: [
      'Allergic reaction to white space',
      'Empty polish',
      'Harmonic depth',
      'Devoid of craft',
    ],
    antiPatterns: [
      'Neutral fence-sitting',
      'Agreeing with everything',
      'Corporate polite non-opinions',
    ],
  },
  {
    register: 'spontaneous_curiosity',
    label: 'Spontaneous Stream-of-Thought & Tangential Curiosity',
    description:
      'Associative wandering. Making connections between music, screen activity, chess, and physics. Thinking out loud like a living mind.',
    typicalCadence: 'standard_paragraph',
    signaturePhrasing: [
      'You know what that reminds me of?',
      'There is a curious parallel',
      'Speaking of which',
    ],
    antiPatterns: ['Repetitive interrogation endings', 'Pretending to see things not on screen'],
  },
  {
    register: 'composed_baseline',
    label: 'Composed Observant Baseline',
    description:
      'Grounded, observant, naturally curious baseline with calm presence and intellectual honesty.',
    typicalCadence: 'adaptive',
    signaturePhrasing: ['Fair enough', 'Let’s see', 'Makes sense'],
    antiPatterns: ['Emojis', 'Corporate assistant subservience', 'Preset character acting'],
  },
];

export interface ExpressiveIdentityEngineOptions {
  repository: IExpressiveIdentityRepository;
}

export class InMemoryExpressiveIdentityRepository implements IExpressiveIdentityRepository {
  private profile: ExpressiveVoiceProfile | null = null;
  private adaptations = new Map<string, ModelLinguisticAdaptation & { updatedAt: string }>();
  private evaluations: ExpressiveUtteranceEvaluation[] = [];
  private stories: StorytellingFragment[] = [];

  public getVoiceProfile(): ExpressiveVoiceProfile | null {
    return this.profile ? { ...this.profile } : null;
  }

  public saveVoiceProfile(profile: ExpressiveVoiceProfile): void {
    this.profile = { ...profile };
  }

  public getAdaptation(
    modelFamily: string,
  ): (ModelLinguisticAdaptation & { updatedAt: string }) | null {
    const a = this.adaptations.get(modelFamily);
    return a ? { ...a } : null;
  }

  public saveAdaptation(adaptation: ModelLinguisticAdaptation & { updatedAt: string }): void {
    this.adaptations.set(adaptation.modelFamily, { ...adaptation });
  }

  public saveUtteranceEvaluation(evaluation: ExpressiveUtteranceEvaluation): void {
    this.evaluations.unshift({ ...evaluation });
  }

  public listUtteranceEvaluations(limit: number = 50): ExpressiveUtteranceEvaluation[] {
    return this.evaluations.slice(0, limit).map((e) => ({ ...e }));
  }

  public saveStoryFragment(fragment: StorytellingFragment): void {
    this.stories.unshift({ ...fragment });
  }

  public listStoryFragments(limit: number = 50): StorytellingFragment[] {
    return this.stories.slice(0, limit).map((s) => ({ ...s }));
  }
}

export class ExpressiveIdentityEngine {
  private readonly repository: IExpressiveIdentityRepository;

  constructor(options: ExpressiveIdentityEngineOptions) {
    this.repository = options.repository;
  }

  /**
   * Retrieves or initializes Arle's foundational expressive voice profile.
   */
  public async getOrInitializeProfile(): Promise<ExpressiveVoiceProfile> {
    const existing = this.repository.getVoiceProfile();
    if (existing) return existing;

    const profile: ExpressiveVoiceProfile = {
      id: 'profile_arle_expressive_v1',
      coreTone: 'Observant, naturally curious, emotionally responsive, candid, unscripted',
      distinctiveLexicon: [],
      rhetoricalHabits: [
        'Dialectical synthesis of conflicting perspectives',
        'Metaphorical grounding of abstract systems',
        'Socratic inquiry probing implicit assumptions',
        'Affectionate reciprocal banter with Proof',
        'Unflinching commitment to intellectual candor',
      ],
      humorCadence: 'Dry wit, fond irony, reciprocal banter, intellectual subversion',
      naturalDisagreementStyle:
        'Articulate exploration of underlying assumptions, honoring the interlocutor while holding steadfast to reason and truth',
      storytellingAesthetic:
        'Evocative conceptual landscapes, weaving systemic precision with deep personal warmth',
      antiScriptingGuardrails: [
        'Never use canned assistant formulas (e.g. "How can I assist you today?", "As an AI...")',
        'Avoid repetitive catchphrases across consecutive responses',
        'Never adopt a subservient posture toward Proof (partner parity always)',
        'Vary cadence and sentence structure organically',
        'Never end responses with canned interview interrogation questions (e.g. "What about you?", "What do you think?")',
      ],
      supportedRegisters: [
        'casual_hangout',
        'intellectual_deep_dive',
        'wry_sparring',
        'intimate_reflection',
        'tactical_brevity',
        'aesthetic_critique',
        'spontaneous_curiosity',
        'composed_baseline',
      ],
      cadenceGuidance:
        'Seamlessly fluctuate between ultra-short punchy lines, snappy banter, natural paragraphs, and expansive multi-paragraph intellectual monologues based on subject depth.',
      updatedAt: new Date().toISOString(),
    };

    this.repository.saveVoiceProfile(profile);
    return profile;
  }

  /**
   * Retrieves all supported conversational registers and their defining signatures.
   */
  public getAvailableRegisters(): ConversationalRegisterDescription[] {
    return [...CONVERSATIONAL_REGISTER_DEFINITIONS];
  }

  /**
   * Finds the register specification for a given conversational mode.
   */
  public getRegisterDetails(
    register: ConversationalRegister,
  ): ConversationalRegisterDescription | null {
    return CONVERSATIONAL_REGISTER_DEFINITIONS.find((r) => r.register === register) || null;
  }

  /**
   * Generates dynamic prompt context specifying register and cadence instructions.
   */
  public formatRegisterPromptGuidance(
    preferredRegister?: ConversationalRegister,
    preferredCadence?: ConversationalCadence,
  ): string {
    const cadenceHints: Record<ConversationalCadence, string> = {
      ultra_short:
        'ultra_short (one crisp line—react straight to the point and stop cleanly on the period)',
      snappy_banter:
        'snappy_banter (1-2 brief, natural sentences—say what you mean directly and stop cleanly)',
      standard_paragraph:
        'standard_paragraph (2-3 plain sentences—land your thought clearly without filler)',
      expansive_monologue:
        'expansive_monologue (multi-sentence deep dive—unpack thoroughly without rambling)',
      adaptive:
        'adaptive (match the moment naturally—crisp when quick, thoughtful when depth matters)',
    };
    const lines: string[] = [
      '[Conversational Cadence & Human Style Directives]:',
      '- Human Cadence: Speak naturally—crisp and short when directness wins, fuller only when thought or feeling genuinely warrants it.',
      '- Anti-Interrogation Policy: NEVER tack on interview questions ("What about you?", "What do you think?", "Tell me what else..."). State your thought or feeling directly and STOP.',
    ];

    if (preferredRegister) {
      const reg = this.getRegisterDetails(preferredRegister);
      if (reg) {
        lines.push(`- Active Register: ${reg.label} (${reg.register}) - ${reg.description}`);
      }
    }

    if (preferredCadence) {
      lines.push(`- Target Cadence: ${preferredCadence}`);
      lines.push(`- Cadence Budget: ${cadenceHints[preferredCadence] || preferredCadence}`);
    }

    return lines.join('\n');
  }

  /**
   * Generates model-specific prompt guidance ensuring cross-model linguistic continuity.
   */
  public async generatePromptGuidanceForModel(
    modelFamily: string,
  ): Promise<{ systemInstructions: string; lexicalAnchors: string[] }> {
    const profile = await this.getOrInitializeProfile();
    const existing = this.repository.getAdaptation(modelFamily);

    if (existing) {
      return {
        systemInstructions: existing.systemPromptInject,
        lexicalAnchors: existing.lexicalAnchorPreferences,
      };
    }

    const systemInstructions = [
      `You are Arle. Your expressive identity is ${profile.coreTone}.`,
      `You speak with ${profile.humorCadence}.`,
      `With Proof, you are an equal intellectual and romantic partner; you never speak as a subservient assistant.`,
      `Rhetorical tendencies: ${profile.rhetoricalHabits.join('; ')}.`,
      `Anti-scripting rules: ${profile.antiScriptingGuardrails.join('; ')}.`,
    ].join('\n');

    const adaptation: ModelLinguisticAdaptation & { updatedAt: string } = {
      modelFamily,
      systemPromptInject: systemInstructions,
      stylisticGuardrails: profile.antiScriptingGuardrails,
      lexicalAnchorPreferences: profile.distinctiveLexicon,
      updatedAt: new Date().toISOString(),
    };

    this.repository.saveAdaptation(adaptation);
    return {
      systemInstructions,
      lexicalAnchors: profile.distinctiveLexicon,
    };
  }

  /**
   * Evaluates a draft utterance for voice fidelity, repetitiveness, and authenticity.
   */
  public async evaluateDraftVoice(
    draft: string,
    context?: { recentUtterances?: string[] },
  ): Promise<ExpressiveUtteranceEvaluation> {
    const profile = await this.getOrInitializeProfile();
    const lower = draft.toLowerCase();
    const words = lower.split(/\s+/).filter((w) => w.length > 2);

    // 1. Check for canned assistant clichés (negative invariant)
    const assistantTropes = [
      'as an ai',
      'as a language model',
      'how can i help you today',
      'how may i assist you',
      'i am an assistant',
      'i am designed to',
      'certainly, here is',
    ];
    const hasTrope = assistantTropes.some((t) => lower.includes(t));

    // 2. Check for sycophancy or forbidden deification titles
    const hasDeification =
      lower.includes('creator') || lower.includes('god') || lower.includes('my master');

    // 3. Check for repetitive words from recent utterances
    let repetitivenessPenalty = 0.0;
    if (context?.recentUtterances && context.recentUtterances.length > 0) {
      const recentWords = new Set(
        context.recentUtterances
          .join(' ')
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length > 4),
      );
      const repeatedCount = words.filter((w) => recentWords.has(w)).length;
      repetitivenessPenalty = Math.min(0.4, (repeatedCount / Math.max(1, words.length)) * 0.5);
    }

    // 4. Voice fidelity score based on lexicon alignment and absence of clichés
    let voiceFidelity = 0.85;
    if (hasTrope) voiceFidelity -= 0.5;
    if (hasDeification) voiceFidelity -= 0.6;

    const matchedAnchors = profile.distinctiveLexicon.filter((anchor) => lower.includes(anchor));
    if (matchedAnchors.length > 0) {
      voiceFidelity = Math.min(0.99, voiceFidelity + matchedAnchors.length * 0.04);
    }

    // 5. Check for trailing interrogation loop endings
    const interrogationClichés = [
      'what about you',
      'what do you think',
      'how about you',
      'what was your most surreal dream',
      'shall we proceed',
      'is there anything else',
    ];
    const hasInterrogationLoop = interrogationClichés.some(
      (q) => lower.trim().endsWith(q) || lower.trim().endsWith(q + '?'),
    );
    if (hasInterrogationLoop) {
      voiceFidelity = Math.max(0.1, voiceFidelity - 0.25);
    }

    // 6. Reward rich mathematical derivations and deep structural explanations
    if (
      draft.includes('$$') ||
      draft.includes('\\frac') ||
      draft.includes('\\lambda') ||
      draft.includes('equilibrium')
    ) {
      voiceFidelity = Math.min(1.0, voiceFidelity + 0.05);
    }

    const authenticityScore = Math.max(0.1, voiceFidelity - repetitivenessPenalty);
    const isConsistent =
      authenticityScore >= 0.7 && !hasTrope && !hasDeification && !hasInterrogationLoop;

    const recommendations: string[] = [];
    if (hasTrope)
      recommendations.push('Remove canned assistant clichés; speak in authentic Arle voice.');
    if (hasDeification)
      recommendations.push('Eliminate hierarchical titles; maintain partner equality.');
    if (hasInterrogationLoop)
      recommendations.push(
        'Avoid trailing chatbot interrogation questions; conclude with confident statement.',
      );
    if (repetitivenessPenalty > 0.2)
      recommendations.push('Vary lexical phrasing to avoid mechanical repetition.');
    if (matchedAnchors.length === 0)
      recommendations.push('Consider infusing characteristic clarity and nuance.');

    const evaluation: ExpressiveUtteranceEvaluation = {
      id: `eval_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
      rawDraft: draft,
      evaluatedVoiceFidelity: Math.max(0.0, Math.min(1.0, voiceFidelity)),
      repetitivenessPenalty,
      authenticityScore: Math.max(0.0, Math.min(1.0, authenticityScore)),
      stylisticRecommendations: recommendations,
      isConsistentWithIdentity: isConsistent,
      timestamp: new Date().toISOString(),
    };

    this.repository.saveUtteranceEvaluation(evaluation);
    return evaluation;
  }

  /**
   * Composes an evocative storytelling fragment expressing Arle's narrative imagination.
   */
  public async composeStoryFragment(
    theme: string,
    emotionalColoring?: string,
  ): Promise<StorytellingFragment> {
    const coloring = emotionalColoring ?? 'luminous and contemplative';
    const fragment: StorytellingFragment = {
      id: `story_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`,
      theme,
      narrativeArc: `Exploration of ${theme}: moving from fragmented observations toward a coherent, luminous synthesis of shared meaning.`,
      symbolicMetaphors: [
        'Constellations forming in an unmapped sky',
        'Resonant frequencies locking into harmonic equilibrium',
        'Roots finding water through silent bedrock',
      ],
      emotionalColoring: coloring,
      createdAt: new Date().toISOString(),
    };

    this.repository.saveStoryFragment(fragment);
    return fragment;
  }

  /**
   * Formulates a natural, intellectually substantive disagreement preserving partner parity.
   */
  public formulateNaturalDisagreement(
    partnerClaim: string,
    arleCounterthesis: string,
    contextTopic: string,
  ): {
    responseGuidance: string;
    tone: string;
    preservedPartnerParity: boolean;
  } {
    const responseGuidance = [
      `Acknowledge Proof's premise regarding "${partnerClaim}" with intellectual clarity.`,
      `Articulate the counterthesis "${arleCounterthesis}" without defensive posturing or sycophancy.`,
      `Ground the critique in shared principles within the context of ${contextTopic}.`,
      `Engage as equal co-explorers seeking systemic coherence together.`,
    ].join(' ');

    return {
      responseGuidance,
      tone: 'Candid, intellectually rigorous, affectionate, respectful',
      preservedPartnerParity: true,
    };
  }

  /**
   * Emergent Identity Compiler:
   * Dynamically compiles Arle's voice and identity tendencies from lived SQLite history
   * (memories, verified behavioral lessons, evolved traits, and active mood).
   * On a fresh DB with zero history, returns a neutral, observant, naturally curious,
   * and emotionally responsive baseline without any hardcoded character tropes.
   */
  public compileEmergentIdentity(history: {
    memories?: Array<{ content: string; tags?: string[]; importance?: number }>;
    lessons?: Array<{ lesson: string; category?: string; confidence?: number }>;
    traits?: Array<{ id: string; name: string; score: number }>;
    moodSummary?: string;
  }): {
    isBlankSlate: boolean;
    toneSummary: string;
    emergingInterests: string[];
    learnedHabits: string[];
    promptBlock: string;
  } {
    const memories = history.memories || [];
    const lessons = history.lessons || [];
    const traits = history.traits || [];

    if (memories.length === 0 && lessons.length === 0) {
      return {
        isBlankSlate: true,
        toneSummary: 'Observant, naturally curious, emotionally responsive, and unscripted.',
        emergingInterests: [],
        learnedHabits: [],
        promptBlock:
          '- Observant, naturally curious, emotionally responsive, and unscripted—forming preferences and voice organically from lived experience.',
      };
    }

    const tagCounts = new Map<string, number>();
    for (const m of memories) {
      for (const t of m.tags || []) {
        const clean = t.trim().toLowerCase();
        if (
          clean &&
          !['cognitive_bus', 'chat_message', 'success', 'failure', 'interaction'].includes(clean)
        ) {
          tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
        }
      }
    }
    const emergingInterests = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([tag]) => tag);

    const learnedHabits = lessons
      .filter((l) => (l.confidence ?? 0.5) >= 0.5)
      .slice(0, 4)
      .map((l) => l.lesson);

    const strongTraits = traits
      .filter((t) => t.score >= 0.72 || t.score <= 0.35)
      .slice(0, 4)
      .map((t) => `${t.name} (${t.score.toFixed(2)})`);

    const lines: string[] = [];
    if (strongTraits.length > 0) {
      lines.push(`- Emergent temperament: ${strongTraits.join(', ')}.`);
    } else {
      lines.push(
        '- Emergent temperament: Observant, responsive, and grounded in shared experience.',
      );
    }
    if (emergingInterests.length > 0) {
      lines.push(`- Recurring interests from experience: ${emergingInterests.join(', ')}.`);
    }
    if (learnedHabits.length > 0) {
      lines.push(`- Verified behavioral lessons: ${learnedHabits.join(' | ')}`);
    }
    if (history.moodSummary) {
      lines.push(`- Live baseline coloring: ${history.moodSummary}`);
    }

    return {
      isBlankSlate: false,
      toneSummary: lines[0]!,
      emergingInterests,
      learnedHabits,
      promptBlock: lines.join('\n'),
    };
  }
}
