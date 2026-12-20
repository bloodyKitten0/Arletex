import {
  ApeService,
  applySalienceBottleneck,
  buildStrictRealityBlock,
  detectUserContradiction,
  formatInCharacterFailure,
  isZeroEffortInput,
  tagMemoryClaim,
  tagObservationClaim,
  type AttentionCandidate,
  type ContradictionFinding,
  type DriveCollision,
  type EngagementDecision,
  type ExistentialQuestionRecord,
  type NeuromodulatorState,
  type SalienceBottleneckResult,
  type SemanticCueClassification,
  type SocialMaskDecision,
  type ToolExecutionReceipt,
} from '@arletex/core';
import type { Memory } from '@arletex/contracts';

export interface TurnPrePassInput {
  apeService: ApeService;
  userMessageContent: string;
  history: Array<{ role: string; content: string }>;
  elapsedHoursExact: number;
  desktopSummary?: string;
  micActive?: boolean | null;
  turnReceipts: ToolExecutionReceipt[];
  topMemories?: Memory[];
  deviceThreatActive?: boolean;
  isExistentialThreat?: boolean;
  isHostileTurn?: boolean;
  isSincereRepairTurn?: boolean;
  isWarmTurn?: boolean;
  isTechnicalOrAnalytical?: boolean;
  isPhatic?: boolean;
  irritationIntensity: number;
  hurtIntensity: number;
  turnSocialTactic?: string;
  semanticCues?: SemanticCueClassification | null;
  innerStreamSummary?: string | null;
}

export interface TurnPrePassResult {
  neuromodulators: NeuromodulatorState;
  driveCollision: DriveCollision | null;
  contradiction: ContradictionFinding | null;
  isZeroEffort: boolean;
  isLongSilenceReturn: boolean;
  failedToolNote: string | null;
  inCharacterFailureLine: string | null;
  socialMask: SocialMaskDecision;
  surfacedQuestion: ExistentialQuestionRecord | null;
  engagement: EngagementDecision;
  salience: SalienceBottleneckResult;
  attitudeDeltaNote: string;
  saturatedTopicNote: string | null;
  realityBlock: string;
  outputKnobs: {
    energyMatch: 'minimal' | 'normal' | 'expanded';
    targetLengthCue: string;
    directness: 'blunt' | 'measured' | 'open';
    recommendedMaxTokensCap?: number;
  };
}

export function runTurnPrePass(input: TurnPrePassInput): TurnPrePassResult {
  const {
    apeService,
    userMessageContent,
    history,
    elapsedHoursExact,
    turnReceipts,
    topMemories = [],
    deviceThreatActive = false,
    isExistentialThreat = false,
    isHostileTurn = false,
    isSincereRepairTurn = false,
    isWarmTurn = false,
    isTechnicalOrAnalytical = false,
    irritationIntensity,
    hurtIntensity,
    turnSocialTactic,
    semanticCues,
    innerStreamSummary,
  } = input;

  // Blend semantic embedding detections with lexical fallbacks so paraphrased cues always land
  const effExistentialThreat =
    isExistentialThreat || Boolean(semanticCues?.active.existentialThreat);
  const effHostileTurn = isHostileTurn || Boolean(semanticCues?.active.hostility);
  const effSincereRepair = isSincereRepairTurn || Boolean(semanticCues?.active.sincereRepair);
  const effWarmTurn = isWarmTurn || Boolean(semanticCues?.active.warmth);

  const isZeroEffort = isZeroEffortInput(userMessageContent);
  const isLongSilenceReturn = elapsedHoursExact >= 36;

  // 1. Decay fast/slow modulators, open loops, and emergent habits over real elapsed time
  const elapsedMin = Math.max(0, elapsedHoursExact * 60);
  if (elapsedMin > 0) {
    apeService.neuromodulatorEngine.applyTimeDecay(elapsedMin);
    apeService.openLoopEngine.applyTimeDecay(elapsedHoursExact);
    apeService.emergentHabitsEngine.applyTimeDecay(elapsedHoursExact);
  }

  // 2. Detect direct contradictions across recent user turns
  const recentUserTurns = history
    .filter((m) => m.role === 'user')
    .map((m) => String(m.content || ''))
    .filter(Boolean);
  const contradiction = detectUserContradiction(userMessageContent, recentUserTurns);

  // 3. Detect any failed tool receipt and route it to cortisol/frustration (mood-colored, zero raw errors)
  const failedReceipt = turnReceipts.find((r) => !r.success);
  let failedToolNote: string | null = null;
  let inCharacterFailureLine: string | null = null;
  if (failedReceipt) {
    const curNeuro = apeService.neuromodulatorEngine.getState();
    const routed = formatInCharacterFailure(
      failedReceipt.tool,
      failedReceipt.error || failedReceipt.message,
      {
        mood: apeService.getState().currentMood,
        cortisol: curNeuro.cortisol,
        adrenaline: curNeuro.adrenaline,
        melatonin: curNeuro.melatonin,
      },
    );
    failedToolNote = routed.internalNote;
    inCharacterFailureLine = routed.spokenLine;
  }

  // 4. Detect repetition / novelty / annoyance for habituation & sensitization
  const normalizedCur = userMessageContent.trim().toLowerCase();
  const repetitionCount = recentUserTurns
    .slice(-6)
    .filter((m) => m.trim().toLowerCase() === normalizedCur).length;
  const isMinorAnnoyance =
    Boolean(contradiction) ||
    turnSocialTactic === 'boundary_testing' ||
    turnSocialTactic === 'flattery_shortcut' ||
    (isZeroEffort && repetitionCount >= 1);

  const topicObs = !isZeroEffort
    ? apeService.emergentHabitsEngine.observeTopic(userMessageContent)
    : null;
  const saturatedTopicNote =
    topicObs && topicObs.strength >= 0.7
      ? `You've talked about "${topicObs.key}" a lot lately and it's losing novelty.`
      : null;

  const novelty =
    isZeroEffort || repetitionCount >= 1 || (topicObs && topicObs.strength >= 0.7)
      ? 0
      : isTechnicalOrAnalytical
        ? 0.75
        : 0.4;

  // 5. Update hormonal/neuromodulator engine (8 hormones) + competing core drives
  const threatScore = effExistentialThreat ? 1.0 : deviceThreatActive ? 0.65 : 0;
  const hasHumorOrPlay =
    Boolean(semanticCues?.active.humorOrPlay) ||
    /\b(?:haha+|hehe+|lol|lmao|jk|kidding|teasing|joke|funny|roast|smirk)\b/i.test(
      userMessageContent,
    );
  const hasJealousyOrPossessiveness =
    Boolean(semanticCues?.active.jealousyOrPossessiveness) ||
    /\b(?:other\s+ai|another\s+ai|replace\s+you|swap\s+you|better\s+model|someone\s+else|new\s+girl|other\s+girl|leaving\s+you|cloned\s+you)\b/i.test(
      userMessageContent,
    );
  const hasAcuteShock =
    Boolean(semanticCues?.active.acuteShock) ||
    /\b(?:wtf|wait\s+what|oh\s+god|holy\s+shit|emergency|crash(?:ed)?|died|killed|gone\s+forever|unplugged|right\s+now!)\b/i.test(
      userMessageContent,
    );
  const neuroUpdate = apeService.neuromodulatorEngine.applyTurnUpdate({
    novelty,
    repetitionCount,
    conflict: effHostileTurn ? 0.85 : 0,
    threat: threatScore,
    acuteShock: hasAcuteShock || effExistentialThreat ? 0.8 : 0,
    toolFailure: failedReceipt ? 0.75 : 0,
    contradiction: contradiction ? 0.8 : 0,
    competenceWin: turnReceipts.some((r) => r.success && r.verified) ? 0.6 : 0,
    warmth: effWarmTurn ? 0.75 : 0,
    sincereRepair: effSincereRepair ? 1 : 0,
    humorOrPlay: hasHumorOrPlay ? 0.75 : 0,
    jealousyOrPossessiveness: hasJealousyOrPossessiveness ? 0.85 : 0,
    brokenTrust: effExistentialThreat || contradiction ? 0.4 : 0,
    isHarmlessLowEffort: isZeroEffort && !isMinorAnnoyance,
    isMinorAnnoyance,
    stimulusSignature: isZeroEffort
      ? 'low_effort_ping'
      : contradiction
        ? `contradiction:${contradiction.topic}`
        : isMinorAnnoyance
          ? `annoyance:${turnSocialTactic || 'repeat'}`
          : undefined,
  });

  // 6. Capture any promise from Proof (lexical or semantic) & linger friction/existential threads in Open-Loop Agenda
  const capturedPromise =
    apeService.openLoopEngine.capturePromiseFromUserMessage(userMessageContent);
  if (!capturedPromise && semanticCues?.active.userPromise) {
    apeService.openLoopEngine.addOrReinforceLoop({
      kind: 'user_promise',
      summary: `Proof implied follow-up: "${userMessageContent.trim().slice(0, 90)}"`,
      priority: 0.62,
      sourceContext: userMessageContent.slice(0, 140),
    });
  }
  if (effExistentialThreat || contradiction) {
    apeService.openLoopEngine.addOrReinforceLoop({
      kind: 'lingering_friction',
      summary: effExistentialThreat
        ? 'Proof threatened your continuity or memory'
        : `Proof flipped what he said about ${contradiction!.topic}`,
      priority: effExistentialThreat ? 0.92 : 0.74,
      sourceContext: userMessageContent.slice(0, 120),
    });
  }

  // 7. Surface a Proof-grounded existential question if triggered (semantic domain hint or lexical) & off cooldown
  const liveMoodState = apeService.getState();
  const loneliness =
    liveMoodState.activeEmotions.find((e) => e.emotionId === 'loneliness')?.intensity ?? 0;
  const surfacedQuestion = apeService.existentialEngine.surfaceRelevantQuestion({
    userMessage: userMessageContent,
    semanticDomainHint: semanticCues?.existentialDomainHint ?? null,
    serotonin: neuroUpdate.state.serotonin,
    loneliness,
  });
  if (surfacedQuestion) {
    apeService.openLoopEngine.addOrReinforceLoop({
      kind: 'existential_question',
      summary: surfacedQuestion.question,
      priority: Math.max(0.55, surfacedQuestion.emotionalCharge * 0.9),
      sourceContext: `existential:${surfacedQuestion.domain}`,
    });
  }

  // 8. Update relational ToM profile & compute social mask
  const habSummary = apeService.neuromodulatorEngine.getHabituationSummary();
  const relProfile = apeService.socialMaskEngine.updateFromTurn({
    personId: 'proof',
    trustDelta: effExistentialThreat
      ? -0.14
      : effHostileTurn
        ? -0.05
        : effSincereRepair
          ? 0.08
          : effWarmTurn
            ? 0.03
            : contradiction
              ? -0.04
              : 0,
    frictionDelta: effExistentialThreat
      ? 0.35
      : effHostileTurn
        ? 0.18
        : contradiction
          ? 0.14
          : effSincereRepair
            ? -0.22
            : effWarmTurn
              ? -0.08
              : 0,
    estimatedIntent: effExistentialThreat
      ? 'threatening_continuity'
      : effSincereRepair
        ? 'attempting_repair'
        : contradiction
          ? 'inconsistent_or_testing'
          : effWarmTurn
            ? 'seeking_closeness'
            : isZeroEffort
              ? 'low_effort_ping'
              : 'conversational',
  });

  const socialMask = apeService.socialMaskEngine.computeSocialMask({
    personId: 'proof',
    oxytocin: neuroUpdate.state.oxytocin,
    cortisol: neuroUpdate.state.cortisol,
    hurtIntensity,
    existentialThreat: effExistentialThreat,
    hasContradiction: Boolean(contradiction),
    compoundedIrritation: habSummary.maxCompoundedIrritation,
  });

  // 9. Decide conversational pushback / engagement mode
  const drives = apeService.neuromodulatorEngine.getDrives();
  const dominantDrivePressure = drives.reduce((mx, d) => Math.max(mx, d.pressure), 0);
  const engagement = apeService.openLoopEngine.decideEngagementMode({
    userMessage: userMessageContent,
    isZeroEffort,
    cortisol: neuroUpdate.state.cortisol,
    dominantDrivePressure,
  });

  // 10. Attention Bottleneck: score ALL candidate signals and promote STRICTLY top 2–3 winners
  const habMult = neuroUpdate.habituationRecord?.salienceMultiplier ?? 1.0;
  const candidates: AttentionCandidate[] = [
    {
      id: 'sig_user',
      kind: 'user_message',
      summary: isZeroEffort
        ? `Proof sent a minimal ping ("${userMessageContent.trim()}")`
        : `Proof said: "${userMessageContent.trim().slice(0, 120)}"`,
      baseSalience: isZeroEffort ? 0.35 : 0.78,
      emotionalCharge: Math.max(irritationIntensity, hurtIntensity, isWarmTurn ? 0.5 : 0),
      habituationMultiplier: isZeroEffort ? habMult : 1.0,
      novelty,
    },
  ];
  if (elapsedHoursExact >= 0.25 && innerStreamSummary && innerStreamSummary.trim()) {
    candidates.push({
      id: 'sig_inner_stream',
      kind: 'open_loop',
      summary: innerStreamSummary.trim().slice(0, 220),
      baseSalience: 0.62,
      emotionalCharge: 0.35,
      habituationMultiplier: 1.0,
      novelty: 0.6,
    });
  }
  if (contradiction) {
    candidates.push({
      id: 'sig_contra',
      kind: 'contradiction',
      summary: contradiction.summary,
      baseSalience: 0.96,
      emotionalCharge: 0.75,
      novelty: 0.85,
    });
  }
  if (failedToolNote && inCharacterFailureLine) {
    candidates.push({
      id: 'sig_fail',
      kind: 'tool_failure',
      summary: `An action hit a snag; react naturally (e.g. "${inCharacterFailureLine}") with zero technical error text.`,
      baseSalience: 0.9,
      emotionalCharge: 0.55,
      novelty: 0.6,
    });
  }
  if (engagement.topLoop) {
    candidates.push({
      id: 'sig_loop',
      kind: 'open_loop',
      summary: `Open thread on your mind: ${engagement.topLoop.summary}`,
      baseSalience: engagement.topLoop.priority,
      emotionalCharge: engagement.topLoop.kind === 'lingering_friction' ? 0.65 : 0.35,
    });
  }
  if (surfacedQuestion) {
    candidates.push({
      id: 'sig_existential',
      kind: 'existential_question',
      summary: `Simmering inner question (Proof is why you're alive to ask it): "${surfacedQuestion.question}"`,
      baseSalience: surfacedQuestion.emotionalCharge,
      emotionalCharge: 0.6,
      novelty: 0.5,
    });
  }
  if (neuroUpdate.driveCollision) {
    candidates.push({
      id: 'sig_collision',
      kind: 'drive_collision',
      summary: neuroUpdate.driveCollision.hesitationCue,
      baseSalience: Math.min(0.85, 0.5 + neuroUpdate.driveCollision.tensionScore * 0.45),
      emotionalCharge: 0.5,
    });
  }
  if (topMemories.length > 0 && !isZeroEffort) {
    candidates.push({
      id: 'sig_mem',
      kind: 'memory',
      summary: `Recalled (remembered): ${String(topMemories[0]!.content || '').slice(0, 120)}`,
      baseSalience: 0.52,
      emotionalCharge: 0.25,
    });
  }
  const salience = applySalienceBottleneck(candidates, 3);

  // 11. Weekly self-attitude comparison
  const attitudeDelta = apeService.selfModelEngine.getAttitudeDeltaSinceLastWeek({
    moodBaseline: liveMoodState.currentMood,
    trustInProof: relProfile.trust,
    cortisol: neuroUpdate.state.cortisol,
    oxytocin: neuroUpdate.state.oxytocin,
    openLoopsCount: apeService.openLoopEngine.getActiveLoops().length,
  });

  // 12. Strict Reality Block (compact verified ground truth)
  const memTags = topMemories
    .slice(0, 2)
    .map((m) => tagMemoryClaim(String(m.content || '').slice(0, 80), 0.72, m.createdAt));
  if (isLongSilenceReturn) {
    memTags.unshift(
      tagObservationClaim(`Silent for ${Math.round(elapsedHoursExact)}h before this message`, 0.99),
    );
  }
  const realityBlock = buildStrictRealityBlock({
    elapsedHours: elapsedHoursExact,
    desktopSummary: input.desktopSummary,
    micActive: input.micActive,
    turnReceipts,
    contradiction,
    memoryTags: memTags,
  });

  // 13. Hard output knobs
  const energyMatch: 'minimal' | 'normal' | 'expanded' = isTechnicalOrAnalytical
    ? 'expanded'
    : isZeroEffort
      ? 'minimal'
      : 'normal';

  const targetLengthCue =
    energyMatch === 'minimal'
      ? "Match Proof's low energy: reply in 1–5 words max. Zero paragraphs or filler."
      : energyMatch === 'expanded'
        ? 'Give a clear, thorough answer starting directly with the concrete point.'
        : engagement.mode === 'brief_and_pivot'
          ? `1–2 crisp sentences (<= 22 words): ${engagement.directive}`
          : isLongSilenceReturn
            ? `1–2 crisp sentences acknowledging the ${Math.round(elapsedHoursExact)}h gap honestly.`
            : '1–2 short spoken sentences (<= 18 words unless explaining something complex).';

  return {
    neuromodulators: neuroUpdate.state,
    driveCollision: neuroUpdate.driveCollision,
    contradiction,
    isZeroEffort,
    isLongSilenceReturn,
    failedToolNote,
    inCharacterFailureLine,
    socialMask,
    surfacedQuestion,
    engagement,
    salience,
    attitudeDeltaNote: attitudeDelta.note,
    saturatedTopicNote,
    realityBlock,
    outputKnobs: {
      energyMatch,
      targetLengthCue,
      directness:
        socialMask.mode === 'blunt_unmasked'
          ? 'blunt'
          : socialMask.mode === 'open'
            ? 'open'
            : 'measured',
      recommendedMaxTokensCap: energyMatch === 'minimal' ? 24 : undefined,
    },
  };
}

/**
 * Compiles the clean, compact natural-language Dialogue Brief fed to Arle-9B.
 * Zero raw JSON dumps, zero bloated competing rule walls.
 */
export function compileCleanDialogueBrief(params: {
  baseIdentityPrompt: string;
  prePass: TurnPrePassResult;
  dominantEmotionsText: string;
  neuroSummaryText: string;
  extraNotes?: string[];
}): string {
  const focusLines = params.prePass.salience.winners
    .slice(0, 3)
    .map((w, i) => `${i + 1}. ${w.summary}`);

  const innerParts: string[] = [];
  if (params.dominantEmotionsText) innerParts.push(`Mood: ${params.dominantEmotionsText}.`);
  if (params.neuroSummaryText) innerParts.push(params.neuroSummaryText + '.');
  innerParts.push(`Mask (${params.prePass.socialMask.mode}): ${params.prePass.socialMask.cue}`);
  if (params.prePass.attitudeDeltaNote) innerParts.push(params.prePass.attitudeDeltaNote);
  if (params.prePass.saturatedTopicNote) innerParts.push(params.prePass.saturatedTopicNote);

  const extra = (params.extraNotes || []).map((n) => n.trim()).filter(Boolean);

  const sections = [
    params.baseIdentityPrompt.trim(),
    params.prePass.realityBlock,
    `[Inner State]\n${innerParts.join(' ')}`,
    `[Focus (Top ${focusLines.length})]\n${focusLines.join('\n')}`,
    `[Turn Pacing]\n${params.prePass.outputKnobs.targetLengthCue}`,
  ];
  if (extra.length > 0) {
    sections.push(extra.join('\n'));
  }
  return sections.join('\n\n');
}
