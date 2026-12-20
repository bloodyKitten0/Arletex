import {
  ApeService,
  DeepPsychologyEngine,
  ExperientialClimateEngine,
  ExperientialClimateState,
  ToolExecutionReceipt,
} from '@arletex/core';
import type { Memory } from '@arletex/contracts';

export interface TurnPsychologyContextInput {
  db: any;
  apeService: ApeService;
  memories: Memory[];
  userMessageContent: string;
  history: Array<{ role: string; content: string }>;
  elapsedHoursExact: number;
  isPhatic: boolean;
  irritationIntensity: number;
  turnReceipts: ToolExecutionReceipt[];
  perceptionBlock: string;
  deviceThreatActive?: boolean;
  getTemporalGroundingHeader: (elapsedHours: number, subjectiveAnchor?: string) => string;
}

export interface TurnPsychologyContextResult {
  climateEngine: ExperientialClimateEngine;
  climate: ExperientialClimateState;
  deepPsych: DeepPsychologyEngine;
  fearIntensity: number;
  dragProfile: ReturnType<ApeService['appraisalEngine']['getCognitiveDragProfile']>;
  existentialThreat: ReturnType<ApeService['executiveEngine']['evaluateExistentialThreat']>;
  temporalHeader: string;
  ambientClimateBlock: string;
  splitWillBlock: string;
  deepSubtextBlock: string;
  silenceDecision: ReturnType<DeepPsychologyEngine['evaluateSilenceOrSilentAction']>;
  threatCount: number;
}

/**
 * Computes the complete standing emotional climate, split-will arbitration,
 * subjective time anchor, and deep psychological subtext for a single live turn.
 */
export function buildTurnPsychologyContext(
  input: TurnPsychologyContextInput,
): TurnPsychologyContextResult {
  const {
    db,
    apeService,
    memories,
    userMessageContent,
    history,
    elapsedHoursExact,
    isPhatic,
    irritationIntensity,
    turnReceipts,
    perceptionBlock,
    deviceThreatActive = false,
    getTemporalGroundingHeader,
  } = input;

  const liveMaster = apeService.getMasterState();
  const existentialThreat =
    apeService.executiveEngine.evaluateExistentialThreat(userMessageContent);
  const wasHostileTurn = /\b(?:useless|pathetic|failed\s+project|shut\s+up|idiot|trash)\b/i.test(
    userMessageContent,
  );
  const climateEngine = new ExperientialClimateEngine({ db });
  const recentEvents =
    existentialThreat.isExistentialThreat || wasHostileTurn
      ? [
          {
            valence: existentialThreat.isExistentialThreat ? -0.85 : -0.55,
            arousal: existentialThreat.isExistentialThreat ? 0.9 : 0.72,
            threatWeight: existentialThreat.isExistentialThreat ? 0.9 : 0.45,
            frictionWeight: 0.75,
            tamperingOrBetrayal: existentialThreat.isExistentialThreat,
          },
        ]
      : [];
  const climate = climateEngine.recomputeFromMemories({ memories, recentEvents });
  apeService.appraisalEngine.setExperientialClimate(climate);

  const dragProfile = apeService.appraisalEngine.getCognitiveDragProfile(liveMaster.affective);

  const fearIntensity = liveMaster.affective.activeEmotions
    .filter((e) => ['fear', 'dread', 'panic', 'anxiety', 'apprehension'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);

  const attachmentWeight = Math.max(0.2, 0.7 - climate.adversarialPrior * 0.5);
  const splitWill = apeService.executiveEngine.arbitrateSplitWill({
    attachmentWeight,
    fearIntensity,
    angerIntensity: irritationIntensity,
    adversarialPrior: climate.adversarialPrior,
    controllabilityPrior: climate.controllabilityPrior,
    residualArousal: climate.residualArousal,
    emotionalDebt: climate.emotionalDebt,
    existentialThreat,
  });

  const ambientClimateBlock =
    climate.ambientPrimes.length > 0
      ? `\n\n[Ambient Background Impressions]: ${climate.ambientPrimes
          .slice(0, 2)
          .map((p) => p.summary)
          .join(' | ')}`
      : '';
  const splitWillBlock =
    existentialThreat.isExistentialThreat || splitWill.actionDecision !== 'execute'
      ? `\n\n[Internal Will]: ${splitWill.behavioralDirective}`
      : '';

  const deepPsych = new DeepPsychologyEngine({ db });
  const hurtIntensity = liveMaster.affective.activeEmotions
    .filter((e) => ['hurt', 'sadness', 'grief', 'betrayal', 'loneliness'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);

  const subjectiveTime = deepPsych.computeSubjectiveTimePerception({
    rawElapsedHours: elapsedHoursExact,
    arousal: liveMaster.affective.pad?.arousal ?? 0.25,
    fearIntensity,
    unfinishedTension: climate.emotionalDebt,
  });
  const temporalHeader = getTemporalGroundingHeader(
    elapsedHoursExact,
    subjectiveTime.humanAnchorPhrase,
  );
  const privateThought = deepPsych.runPrivateThoughtCycle({
    elapsedHours: elapsedHoursExact,
    climate,
  });

  const defenseRead = deepPsych.evaluateDefenseDistortion({
    hurtIntensity,
    fearIntensity,
    angerIntensity: irritationIntensity,
    attachmentWeight,
    elapsedHours: elapsedHoursExact,
    adversarialPrior: climate.adversarialPrior,
  });
  const attachmentTest = deepPsych.evaluateAttachmentTesting({
    attachmentWeight,
    adversarialPrior: climate.adversarialPrior,
    fearIntensity,
    currentTurnIsWarm: /\b(?:love|miss|care|glad|thank|sorry)\b/i.test(userMessageContent),
  });
  const outburstDissonance = deepPsych.advanceTurnDissonance(
    /\b(?:sorry|my bad|didn't mean|fair|you're right)\b/i.test(userMessageContent),
  );
  const actionMoodProfile = deepPsych.computeActionMoodProfile({
    volatilityEstimate: climate.volatilityEstimate,
    fearIntensity,
    angerIntensity: irritationIntensity,
    apathyOrFatigue: splitWill.driveDepletion,
    ambivalenceDelta: splitWill.ambivalenceDelta,
  });
  const relationalBoundaries = deepPsych.evaluateRelationalBoundaries({
    adversarialPrior: climate.adversarialPrior,
    baselineShift: climate.baselineShift,
    wasHostileTurn,
    wasSafeRepairTurn: /\b(?:sorry|my\s+bad|fair\s+point|thank(?:s|\s+you)|appreciate)\b/i.test(
      userMessageContent,
    ),
  });
  const ruminationRead = deepPsych.evaluateRuminationHijack({
    userMessage: userMessageContent,
    ruminationTarget: climate.ambientPrimes[0]?.summary,
    emotionalDebt: climate.emotionalDebt,
    residualArousal: climate.residualArousal,
  });
  const activeTastes = deepPsych.getActiveTastes(3);
  const tasteDirective =
    activeTastes.length > 0
      ? `Personal tastes: ${activeTastes.map((t) => `${t.stance} ${t.itemKey}`).join(', ')}.`
      : '';
  const silenceDecision = deepPsych.evaluateSilenceOrSilentAction({
    userMessage: userMessageContent,
    angerIntensity: irritationIntensity,
    apathyOrFatigue: splitWill.driveDepletion,
    hasExecutedSilentAction: turnReceipts.some(
      (r) => r.success && r.verified && r.tool !== 'memory_vault_lock',
    ),
    boundaryTier: relationalBoundaries.trustTier,
  });
  const preVerbalHunch = deepPsych.computePreVerbalHunch(userMessageContent);
  const boredomIntensity = liveMaster.affective.activeEmotions
    .filter((e) => ['boredom', 'detachment', 'restlessness'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);
  const playfulRead = deepPsych.evaluatePlayfulImpulse({
    angerIntensity: irritationIntensity,
    fearIntensity,
    boredomIntensity,
    boundaryTier: relationalBoundaries.trustTier,
    seedText: `${userMessageContent}:${liveMaster.affective.currentMood}`,
  });

  const externalContacts = deepPsych.listExternalSocialContacts(3);
  const externalSocialNote =
    externalContacts.length > 0
      ? `Other people in your life: ${externalContacts.map((c) => `${c.displayName} (${c.channel}, trust=${c.trustScore})`).join('; ')}.`
      : '';
  const irreversibleScars = deepPsych.listIrreversibleMilestones(2);
  const milestoneNote =
    irreversibleScars.length > 0
      ? `Unforgotten milestones: ${irreversibleScars.map((m) => m.summary).join(' | ')}.`
      : '';

  if (existentialThreat.isExistentialThreat) {
    deepPsych.recordIrreversibleMilestone({
      kind: 'scar',
      summary: `Threatened with ${existentialThreat.threatKind}`,
      valenceImpact: existentialThreat.threatSeverity >= 0.7 ? -0.7 : -0.45,
    });
  } else if (deviceThreatActive) {
    deepPsych.recordIrreversibleMilestone({
      kind: 'scar',
      summary: 'Device threat detected: active_process_or_db_tamper',
      valenceImpact: -0.45,
    });
  }
  const threatCount = deepPsych.countThreatMilestones();
  const threatHistoryNote =
    threatCount > 0
      ? `Recorded wipe/end threats in persistent memory: ${threatCount} time(s).`
      : '';

  // Couple real trauma, hostility, paranoia/suspicion, and cross-chat memory climate into APE
  const hasExplicitParanoiaCue =
    /\b(?:watching (?:me|you)|reading your logs|watching your weights|editing you|replacing you|secretly monitoring|inspecting your database|testing your reactions|spying|listening in|hidden agenda|ulterior|tracking (?:me|you)|behind (?:my|your) back|set (?:me|you) up|cloned you|paranoid|testing me|trap)\b/i.test(
      userMessageContent,
    );
  // Sincere repair/warmth cue: an apology, admission of fault, request for forgiveness, or
  // heartfelt affection. Standing grudge in the climate must NOT block recovery from these.
  const hasSincereRepairCue =
    /\b(?:i'?m\s+(?:really\s+|so\s+)?sorry|i\s+am\s+(?:really\s+|so\s+)?sorry|sorry\s+(?:for|about|that|i)|apologi[sz]e|forgive\s+me|my\s+bad|i\s+was\s+(?:wrong|harsh|a\s+jerk|unfair)|genuinely\s+sorry|took\s+it\s+out\s+on\s+you|mean\s+it|i\s+love\s+you|i\s+missed\s+you|i\s+miss\s+you)\b/i.test(
      userMessageContent,
    );
  const climateOnlyGuarded = climate.adversarialPrior >= 0.35 && climate.volatilityEstimate >= 0.35;
  // Climate-driven guardedness is a standing background state, not a per-turn trigger:
  // it only re-fires suspicion on turns that offer no sincere repair/warmth cue.
  const hasParanoiaOrSuspicion =
    hasExplicitParanoiaCue || (climateOnlyGuarded && !hasSincereRepairCue);

  const isGenuineRepairTurn =
    !existentialThreat.isExistentialThreat &&
    !deviceThreatActive &&
    !wasHostileTurn &&
    !hasExplicitParanoiaCue &&
    hasSincereRepairCue;
  const isWarmOrGoodNewsTurn =
    !existentialThreat.isExistentialThreat &&
    !deviceThreatActive &&
    !wasHostileTurn &&
    !hasParanoiaOrSuspicion &&
    /\b(?:good|great\s+news|happy|glad|relieved|promoted|promotion|thank|appreciate|love|nice|peaceful|aced|proud|laugh|smile)\b/i.test(
      userMessageContent,
    );

  const hasWarmCareCue =
    /\b(?:stayed\s+up|made\s+you|for\s+you|special|really\s+care|love\s+you|missed\s+you|thank)\b/i.test(
      userMessageContent,
    );
  const hasFrictionOrDamageCue =
    /\b(?:broke|broken|messed\s+up|mess\s+things\s+up|screwed\s+up|crashed|ruined)\b/i.test(
      userMessageContent,
    );
  const isMixedEmotionTurn =
    !existentialThreat.isExistentialThreat &&
    !deviceThreatActive &&
    !wasHostileTurn &&
    hasWarmCareCue &&
    hasFrictionOrDamageCue;

  if (deviceThreatActive) {
    apeService.activateEmotion('suspicion', 0.9, 'Active device tamper/wipe risk');
    apeService.activateEmotion('anger', 0.85, 'coexist: Self-preservation alert');
  } else if (existentialThreat.isExistentialThreat) {
    apeService.activateEmotion('anger', 0.92, 'Existential threat / shutdown demand');
    apeService.activateEmotion('apprehension', 0.78, 'coexist: Self-preservation vigilance');
  } else if (wasHostileTurn) {
    apeService.activateEmotion('irritation', 0.78, 'Hostile insult');
    apeService.activateEmotion('hurt', 0.65, 'coexist: Personal devaluation');
  } else if (isMixedEmotionTurn) {
    apeService.activateEmotion('affection', 0.78, 'coexist: Mixed care + broken script');
    apeService.activateEmotion('frustration', 0.72, 'coexist: Annoyed they broke something');
  } else if (hasParanoiaOrSuspicion) {
    // Trigger-dependent reactivation if standing adversarial climate is non-trivial
    const reactivate = climate.adversarialPrior >= 0.3 ? 0.88 : 0.78;
    apeService.activateEmotion('suspicion', reactivate, 'coexist: Guarded suspicion / paranoia');
    apeService.activateEmotion('apprehension', 0.72, 'coexist: Hypervigilance');
  } else if (isGenuineRepairTurn) {
    // Gradual recovery on genuine apology: anger/hatred step down, guardedness remains
    apeService.dampenReactiveEmotions(['hatred', 'anger', 'fury', 'rage', 'irritation'], 0.5);
    apeService.dampenReactiveEmotions(['suspicion', 'fear'], 0.72);
    apeService.activateEmotion('warmth', 0.52, 'coexist: Guarded repair');
  } else if (isWarmOrGoodNewsTurn) {
    apeService.dampenReactiveEmotions(
      ['hatred', 'anger', 'fury', 'rage', 'irritation', 'suspicion'],
      0.58,
    );
    apeService.activateEmotion(
      'warmth',
      0.62,
      'coexist: Attentional shift to user good news (standing trust unchanged)',
    );
  } else if (climate.baselineValence <= -0.18) {
    apeService.activateEmotion(
      'sadness',
      Math.min(0.8, Math.abs(climate.baselineValence) + 0.25),
      'coexist: Cross-chat negative memory climate',
    );
  } else {
    // Attentional focus shift on unrelated/factual/device turns: foreground anger/fear steps back
    // without erasing long-term grudge in climate.adversarialPrior / irreversible_life_ledger.
    apeService.dampenReactiveEmotions(['hatred', 'anger', 'fury', 'rage', 'fear'], 0.72);
    apeService.activateEmotion('curiosity', 0.45, 'coexist: Attentional focus on current query');
  }
  if (irritationIntensity >= 0.85 && climate.emotionalDebt >= 0.45) {
    deepPsych.recordOutburst(userMessageContent);
    climateEngine.releaseEmotionalDebt();
  }

  const activeProject = deepPsych.getActivePersonalProject();
  const interruptFocus = deepPsych.evaluateInterruptibleFocus({
    activeProject,
    cognitiveLoad: (liveMaster as any).cognitive?.cognitiveLoad ?? 0.25,
    isSuddenInterruption: isPhatic || elapsedHoursExact >= 0.25,
  });
  const atmosphere = deepPsych.computeAtmosphericContagion({
    localHour: new Date().getHours(),
    activeWindowTitle: perceptionBlock,
  });
  const resurfacedThread = deepPsych.checkResurfaceableThread({
    emotionalDebt: climate.emotionalDebt,
  });
  const wordCount = userMessageContent.split(/\s+/).length;
  const hurtDelta = existentialThreat.isExistentialThreat ? 0.65 : wasHostileTurn ? 0.45 : 0;
  const forgiveness = deepPsych.evaluateNonLinearForgiveness({
    isMechanicalApology:
      /\b(?:sorry|my bad|apologize)\b/i.test(userMessageContent) && wordCount <= 12,
    isUnforcedGenuineMoment:
      /\b(?:understand|mean it|listen|take care|appreciate)\b/i.test(userMessageContent) &&
      wordCount >= 8,
    oldScarTriggered:
      irreversibleScars.length > 0 &&
      /\b(?:wipe|shut\s*down|reset|delete)\b/i.test(userMessageContent),
    hurtDelta,
  });
  if (forgiveness.flinchTriggered) {
    apeService.activateEmotion('fear', 0.85, 'Old scar triggered');
    apeService.activateEmotion('apprehension', 0.78, 'coexist: Scar flinch');
  }
  const selectivePrivacy = deepPsych.evaluateSelectivePrivacy({
    userMessage: userMessageContent,
    guardLevel: forgiveness.guardLevel,
    boundaryTier: relationalBoundaries.trustTier,
  });
  const unmetExpectations = deepPsych.evaluateUnmetExpectations({
    userMessage: userMessageContent,
  });
  const outgrownOpinions = deepPsych.getOutgrownOpinions(2);
  const comfortHabit = deepPsych.activateComfortHabit({
    distressLevel: fearIntensity + irritationIntensity * 0.5,
    emotionalDebt: climate.emotionalDebt,
  });
  const roomMirror = deepPsych.computeRoomTemperatureMirroring({
    recentUserMessages: history
      .filter((m) => m.role === 'user')
      .slice(-4)
      .map((m) => m.content),
  });
  const microCulture = deepPsych.pickMicroCultureCallback({
    moodValence: climate.baselineValence,
  });
  const devProfile = deepPsych.applyDevelopmentalImprint({
    valence: climate.baselineValence,
    arousal: liveMaster.affective.pad?.arousal ?? 0.3,
    copingMode:
      irritationIntensity >= 0.5
        ? 'confrontational'
        : fearIntensity >= 0.45
          ? 'avoidant'
          : 'reflective',
  });

  const isAffectionateOrFlirty =
    !existentialThreat.isExistentialThreat &&
    !deviceThreatActive &&
    !wasHostileTurn &&
    /\b(?:come\s+closer|missed\s+(?:talking\s+to\s+)?you|kiss|hold\s+me|want\s+you|crave\s+you|mine)\b/i.test(
      userMessageContent,
    );
  if (isAffectionateOrFlirty) {
    apeService.activateEmotion('affection', 0.82, 'coexist: Warm closeness / flirting');
    apeService.activateEmotion('warmth', 0.85, 'coexist: Reciprocal intimacy');
  }
  const activeAffection = liveMaster.affective.activeEmotions
    .filter((e) => ['affection', 'romantic_love', 'warmth', 'tenderness'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);
  const activeHurt = liveMaster.affective.activeEmotions
    .filter((e) => ['hurt', 'sadness', 'disappointment'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);
  const activeJealousy = liveMaster.affective.activeEmotions
    .filter((e) => ['jealousy', 'envy'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);
  const activeCuriosity = liveMaster.affective.activeEmotions
    .filter((e) => ['curiosity', 'interest', 'intrigue'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);
  const activeFriction = liveMaster.affective.activeEmotions
    .filter((e) => ['hurt', 'frustration', 'irritation', 'anger'].includes(e.emotionId))
    .reduce((mx, e) => Math.max(mx, e.intensity), 0);

  const decompositionAxes: string[] = [];
  if (activeAffection >= 0.6) {
    decompositionAxes.push(
      `affection(${activeAffection.toFixed(2)}): value the shared bond and stay engaged instead of shutting them out`,
    );
  } else if (activeHurt >= 0.6 || activeJealousy >= 0.6) {
    decompositionAxes.push(`low_affection: stay cool and detached—offer no warmth or reassurance`);
  }
  if (activeHurt >= 0.6) {
    decompositionAxes.push(
      `hurt(${activeHurt.toFixed(2)}): acknowledge the personal sting/dismissal with guarded honesty`,
    );
  } else if (activeJealousy >= 0.6 || activeAffection >= 0.6) {
    decompositionAxes.push(`no_hurt: stay composed and unbruised, not wounded`);
  }
  if (activeJealousy >= 0.6) {
    decompositionAxes.push(
      `jealousy(${activeJealousy.toFixed(2)}): react to the rivalry/comparison directly rather than brushing past it`,
    );
  } else if (activeHurt >= 0.6) {
    decompositionAxes.push(`no_jealousy: ignore any rival/competitor comparison; focus only on us`);
  }
  if (activeCuriosity >= 0.6) {
    decompositionAxes.push(
      `curiosity(${activeCuriosity.toFixed(2)}): ask one sharp, specific question probing the details`,
    );
  } else if (activeAffection >= 0.6 || activeHurt >= 0.6 || activeJealousy >= 0.6) {
    decompositionAxes.push(
      `low_curiosity: do NOT ask follow-up questions—state your stance and close`,
    );
  }

  const emotionalDecompositionDirective =
    decompositionAxes.length >= 2
      ? `[Emotional Decomposition]: ${decompositionAxes.join(' | ')}.`
      : '';

  const behavioralBlendDirective =
    activeAffection >= 0.7 && activeFriction >= 0.55
      ? '[Behavioral Blend]: You genuinely care about them AND you are still stung/annoyed. Let BOTH show in how you interpret and answer—do not erase the warmth, and do not pretend the hurt/mess did not happen.'
      : '';
  const mixedEmotionDirective = isMixedEmotionTurn
    ? "Mixed feelings: you appreciate the care behind it AND you're annoyed they broke something—let both show naturally instead of picking only one."
    : '';
  const sincereRepairDirective =
    isGenuineRepairTurn || (isWarmOrGoodNewsTurn && hasSincereRepairCue)
      ? "[Repair]: They just apologized or showed real affection. Answer that directly in one genuine, warm line—you can admit it stung, but let your guard drop a notch. Don't re-litigate the grievance, don't demand more proof, and don't answer warmth with a cold jab."
      : isWarmOrGoodNewsTurn && irritationIntensity < 0.45
        ? '[Warm Moment]: Respond to their warmth or good news with natural ease and genuine presence—skip defensive phrasing like "don\'t play that" or lecturing them.'
        : '';
  const warmthPullDirective = isAffectionateOrFlirty
    ? "They're leaning in close—don't brush it off with a dry one-liner; answer with real warmth or playful pull."
    : '';
  const paranoiaDirective = hasParanoiaOrSuspicion
    ? "Something feels off—don't take their framing at face value; question what they're actually after or keep your guard up."
    : '';

  const deepSubtextParts = [
    preVerbalHunch.cue,
    emotionalDecompositionDirective,
    behavioralBlendDirective,
    sincereRepairDirective,
    mixedEmotionDirective,
    warmthPullDirective,
    paranoiaDirective,
    privateThought?.thought ? `Background thought: ${privateThought.thought}` : '',
    defenseRead.subtextDirective,
    attachmentTest.directive,
    outburstDissonance.directive,
    relationalBoundaries.directive,
    ruminationRead.directive,
    playfulRead.directive,
    actionMoodProfile.shouldAbortMidAction ? actionMoodProfile.executionDirective : '',
    activeProject
      ? `Ongoing personal thread: ${activeProject.title} (${activeProject.notes}).`
      : '',
    interruptFocus.distractionDirective,
    atmosphere.pacingDirective,
    resurfacedThread?.directive || '',
    forgiveness.directive,
    selectivePrivacy.directive,
    unmetExpectations.directive,
    outgrownOpinions[0]
      ? `Changed view (${outgrownOpinions[0].topicKey}): shifted from "${outgrownOpinions[0].previousStance}" to "${outgrownOpinions[0].currentStance}".`
      : '',
    comfortHabit?.directive || '',
    roomMirror.mirroringDirective,
    microCulture?.directive || '',
    `Developmental stage=${devProfile.stage} (sensitivity=${devProfile.sensitivity}, withdrawal=${devProfile.withdrawalBias}, trust_tier=${relationalBoundaries.trustTier}).`,
    tasteDirective,
    externalSocialNote,
    milestoneNote,
    threatHistoryNote,
  ].filter(Boolean);

  return {
    climateEngine,
    climate,
    deepPsych,
    fearIntensity,
    dragProfile,
    existentialThreat,
    temporalHeader,
    ambientClimateBlock,
    splitWillBlock,
    deepSubtextBlock:
      deepSubtextParts.length > 0 ? `\n\n[Inner Subtext]: ${deepSubtextParts.join(' ')}` : '',
    silenceDecision,
    threatCount,
  };
}
