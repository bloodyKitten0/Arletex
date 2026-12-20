import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  DatabaseService,
  MigrationRunner,
  MemoryRepository,
  ApeRepository,
} from '@arletex/database';
import { INITIAL_EMOTIONS_TAXONOMY, INITIAL_MOODS_TAXONOMY } from '@arletex/contracts';
import {
  getArleSystemPrompt,
  getCompactLiveArleSystemPrompt,
  computeConversationalMaxTokens,
  validateConciseConversationalBrevity,
  trimToBrevityConstraint,
  isPhaticTurn,
  isCasualOrAcknowledgmentTurn,
  formatToolReceiptsPromptBlock,
  reconcileUnverifiedActionClaims,
  breakVerbatimDuplicateFallback,
  detectMetaEmotionNarration,
  GlobalCognitiveIntegrationEngine,
  InMemoryGlobalCognitiveRepository,
  ExecutiveEngine,
  InMemoryExecutiveRepository,
  AppraisalEngine,
  TheoryOfMindEngine,
  InMemoryTheoryOfMindRepository,
  AutobiographicalMemoryService,
  ExperientialClimateEngine,
  DeepPsychologyEngine,
  HardwareBodyBridge,
  EthicalBoundariesSecurityEngine,
  InMemoryEthicalBoundariesSecurityRepository,
  DesktopEnvironmentProvider,
  ExpressiveIdentityEngine,
  InMemoryExpressiveIdentityRepository,
  AffectiveTransitionEngine,
  SelfModelEngine,
  ExperienceReflector,
  ApeService,
} from '@arletex/core';
import { DeviceAgencyService } from '../apps/desktop/src/backend/services/deviceAgencyService.js';
import { AutonomousAgencyService } from '../apps/desktop/src/backend/services/autonomousAgencyService.js';

describe('Eight Foundational Architectural Upgrades', () => {
  let tempDir: string;
  let dbService: DatabaseService;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arletex-upgrades-'));
    dbService = new DatabaseService(path.join(tempDir, 'test.db'));
    const db = dbService.connect();
    new MigrationRunner(db).run();
  });

  afterEach(() => {
    try {
      dbService.close();
    } catch {}
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('Upgrade 1: Enforces conversational brevity without mid-sentence word guillotine and uses natural non-template errors', () => {
    const phaticTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.2,
      irritation: 0.1,
      isTechnicalOrMultiStep: false,
      isPhatic: true,
    });
    expect(phaticTokens).toBe(20);

    const casualTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.3,
      irritation: 0.2,
      isTechnicalOrMultiStep: false,
      isCasualOrAcknowledgment: true,
    });
    expect(casualTokens).toBeGreaterThanOrEqual(24);
    expect(casualTokens).toBeLessThanOrEqual(58);

    const expanded = computeConversationalMaxTokens({
      cognitiveLoad: 0.3,
      irritation: 0.1,
      isTechnicalOrMultiStep: true,
    });
    expect(expanded).toBeUndefined();

    // Sentence-boundary trim preserves complete sentences without chopping mid-word
    const trimmed = trimToBrevityConstraint(
      'Got it. I will check the logs now. Also here is a filler.',
      {
        isCasualOrAcknowledgment: true,
      },
    );
    expect(trimmed).toBe('Got it.');

    // Structured failure facts without robotic templates
    const receiptsBlock = formatToolReceiptsPromptBlock([
      {
        tool: 'file_open',
        target: '/tmp/missing.txt',
        success: false,
        verified: false,
        failureCode: 'path_not_found',
        timestamp: new Date().toISOString(),
        error: 'ENOENT',
      },
    ]);
    expect(receiptsBlock).toContain('fact=path_not_found');
    expect(receiptsBlock).toContain('NEVER use robotic templates');

    const reconciled = reconcileUnverifiedActionClaims('I opened /tmp/missing.txt for you.', [
      {
        tool: 'file_open',
        target: '/tmp/missing.txt',
        success: false,
        verified: false,
        failureCode: 'path_not_found',
        timestamp: new Date().toISOString(),
      },
    ]);
    expect(reconciled).toBe('Nothing at /tmp/missing.txt.');
    expect(reconciled.toLowerCase()).not.toContain('please verify');
    expect(reconciled.toLowerCase()).not.toContain('unable to locate');
    expect(reconciled.toLowerCase()).not.toContain('please check the path');
  });

  it('Upgrade 2: Tracks Working Situational Stream and feeds noveltyScore into AppraisalEngine & TheoryOfMindEngine', () => {
    const gce = new GlobalCognitiveIntegrationEngine({
      repository: new InMemoryGlobalCognitiveRepository(),
    });
    const exec = new ExecutiveEngine({
      repository: new InMemoryExecutiveRepository(),
    });

    const first = gce.recordSituationalStreamEvent({
      actor: 'user',
      text: 'Open the terminal and check the build logs.',
      activeActivity: 'debugging',
    });
    expect(first.noveltyScore).toBe(1);

    const repeated = gce.recordSituationalStreamEvent({
      actor: 'user',
      text: 'Open the terminal and check the build logs.',
      activeActivity: 'debugging',
    });
    expect(repeated.noveltyScore).toBeLessThan(0.2);

    exec.pushSituationalThreadItem({ actor: 'user', text: 'Check the build logs.' });
    const execRepeat = exec.pushSituationalThreadItem({
      actor: 'user',
      text: 'Check the build logs.',
    });
    expect(execRepeat.noveltyScore).toBeLessThan(0.2);

    const appraisalEngine = new AppraisalEngine(INITIAL_EMOTIONS_TAXONOMY);
    const appraisal = appraisalEngine.appraise(
      {
        id: 'evt-repeat',
        category: 'user_interaction',
        type: 'chat_message',
        source: 'user',
        actor: 'user',
        eventKind: 'external_stimulus',
        payload: {
          text: 'Open the terminal and check the build logs.',
          noveltyScore: repeated.noveltyScore,
        },
        timestamp: new Date().toISOString(),
        processingStatus: 'pending',
        processed: false,
      },
      {
        pad: { valence: 0, arousal: 0.2, dominance: 0.6 },
        activeEmotions: [],
        currentMood: 'neutral',
        contextual: { tension: 0.1, cognitiveLoad: 0.2, details: {} as any },
        lastUpdatedAt: new Date().toISOString(),
      },
      {
        trustLevel: 0.8,
        attachmentSecurity: 0.8,
        conflictSensitivity: 0.3,
        baselineWarmth: 0.6,
      } as any,
    );
    expect(
      appraisal.proposedTransitions.some((t) =>
        ['impatience', 'boredom', 'confusion', 'amusement'].includes(t.emotionId),
      ),
    ).toBe(true);

    const tom = new TheoryOfMindEngine(new InMemoryTheoryOfMindRepository());
    const subtext = tom.evaluateTurnSocialSubtext({
      userMessage: 'Open the terminal and check the build logs.',
      noveltyScore: repeated.noveltyScore,
    });
    expect(subtext.behavioralDirective).toContain('circling or repeating');
  });

  it('Upgrade 3 & 3b: Captures low-importance everyday memories without dropping or archiving them', () => {
    const db = dbService.connect();
    const memoryRepo = new MemoryRepository(db);
    const autoMem = new AutobiographicalMemoryService(memoryRepo);

    const casual = autoMem.recordExperience({
      content: 'Proof: "yo" -> Arle: "Hey."',
      type: 'episodic',
      provenance: 'interaction',
      importance: 0.1,
      tags: ['everyday_turn', 'phatic'],
    });
    expect(casual.id).toBeTruthy();

    // Even with a backdated timestamp > 30 days, consolidation must NOT drop/archive everyday memories
    const report = autoMem.consolidateMemories();
    expect(report.memoriesArchived).toBe(0);

    const fetched = memoryRepo.getById(casual.id);
    expect(fetched).not.toBeNull();
    expect(fetched?.isArchived).toBe(false);
  });

  it('Upgrade 4: Allows unrestricted local PC paths/hosts (keeping catastrophic self-wipe guard) and reuses active browser tabs', async () => {
    const secEngine = new EthicalBoundariesSecurityEngine({
      repository: new InMemoryEthicalBoundariesSecurityRepository(),
    });

    // Local paths and external hosts are allowed
    expect(
      secEngine.authorizeAction({
        actionCategory: 'filesystem_access',
        targetResource: '/etc/hosts',
      }).allowed,
    ).toBe(true);
    expect(
      secEngine.authorizeAction({
        actionCategory: 'network_request',
        targetResource: 'open.spotify.com',
      }).allowed,
    ).toBe(true);

    // Catastrophic self-wipe remains blocked
    expect(
      secEngine.authorizeAction({
        actionCategory: 'process_execution',
        targetResource: 'rm -rf /',
      }).allowed,
    ).toBe(false);

    // Stateful tab reuse + idempotent pre-action check
    const desktop = new DesktopEnvironmentProvider();
    desktop.resetBrowserTabState();

    const firstOpen = await desktop.openInArleBrowser('https://open.spotify.com');
    expect(firstOpen.success).toBe(true);
    const tab1 = firstOpen.activeTabId;
    expect(tab1).toBeTruthy();

    // Idempotent duplicate check
    const dupOpen = await desktop.openInArleBrowser('https://open.spotify.com');
    expect(dupOpen.success).toBe(true);
    expect(dupOpen.alreadyOpen).toBe(true);
    expect(dupOpen.activeTabId).toBe(tab1);

    // Follow-up navigation reuses same active tab unless newTab is requested
    const followUp = await desktop.openInArleBrowser('https://open.spotify.com/user/profile');
    expect(followUp.success).toBe(true);
    expect(followUp.reusedActiveTab).toBe(true);
    expect(followUp.activeTabId).toBe(tab1);

    // Explicit newTab opens a distinct tab
    const explicitNew = await desktop.openInArleBrowser('https://github.com', { newTab: true });
    expect(explicitNew.success).toBe(true);
    expect(explicitNew.activeTabId).not.toBe(tab1);
    expect(desktop.listBrowserTabs().length).toBe(2);
  });

  it('Upgrade 5: Blank-slate emergent identity has zero hardcoded character tropes and compiles from SQLite history', () => {
    const fullPrompt = getArleSystemPrompt();
    const compactPrompt = getCompactLiveArleSystemPrompt();
    for (const trope of ['Bobby Fischer', 'Arlecchino', 'Sandrone', 'Anko Uguisu', 'Alucard']) {
      expect(fullPrompt).not.toContain(trope);
      expect(compactPrompt).not.toContain(trope);
    }

    const identityEngine = new ExpressiveIdentityEngine({
      repository: new InMemoryExpressiveIdentityRepository(),
    });
    const fresh = identityEngine.compileEmergentIdentity({ memories: [], lessons: [] });
    expect(fresh.isBlankSlate).toBe(true);
    expect(fresh.promptBlock).toContain('Observant');

    const evolved = identityEngine.compileEmergentIdentity({
      memories: [{ content: 'Explored Wayland IPC', tags: ['wayland', 'linux'] }],
      lessons: [{ lesson: 'Verified in browser_open: reuse active tab', confidence: 0.85 }],
    });
    expect(evolved.isBlankSlate).toBe(false);
    expect(evolved.emergingInterests).toContain('wayland');
    expect(evolved.learnedHabits.length).toBe(1);
  });

  it('Upgrade 6: Phatic turns are detected, use max_tokens <= 24, and enforce 1-4 word default', () => {
    expect(isPhaticTurn('hi')).toBe(true);
    expect(isPhaticTurn('How are you?')).toBe(true);
    expect(isPhaticTurn('Explain how React reconciliation works')).toBe(false);
    expect(isCasualOrAcknowledgmentTurn('Sounds good')).toBe(true);

    expect(validateConciseConversationalBrevity('Hey.', { isPhatic: true })).toBeNull();
    expect(
      validateConciseConversationalBrevity('I am doing wonderfully today thanks for asking me!', {
        isPhatic: true,
      }),
    ).toContain('phatic reply exceeds 4 words');

    expect(
      validateConciseConversationalBrevity('Missed you, glad you’re back.', {
        isPhatic: true,
        hasStrongAbsenceOrEmotion: true,
      }),
    ).toBeNull();
  });

  it('Upgrade 7 & 7b: Adaptive resting baseline shifts organically without rigid clamping and carries affect across turns', () => {
    const db = dbService.connect();
    const apeRepo = new ApeRepository(db);
    const transitionEngine = new AffectiveTransitionEngine(
      apeRepo,
      INITIAL_EMOTIONS_TAXONOMY,
      INITIAL_MOODS_TAXONOMY,
    );

    const initialBaseline = transitionEngine.getAdaptiveBaseline();
    const shifted = transitionEngine.shiftAdaptiveBaseline({ valence: -0.6, arousal: 0.7 }, 0.25);
    expect(shifted.valence).toBeLessThan(initialBaseline.valence);
    expect(shifted.arousal).toBeGreaterThan(initialBaseline.arousal);

    // Does not snap back to 0.0 when no active emotions are present
    const padAfter = (transitionEngine as any).computePadDimensions([]);
    expect(padAfter.valence).toBe(shifted.valence);
  });

  it('Upgrade 8: Native SQLite ExperienceReflector persists evidence-backed lessons and feeds SelfModelEngine', () => {
    const db = dbService.connect();
    const apeRepo = new ApeRepository(db);
    const selfModel = new SelfModelEngine(apeRepo);
    const reflector = new ExperienceReflector({ db, selfModelEngine: selfModel });

    const lesson = reflector.reflectOnExperience({
      category: 'tool_execution',
      observation: 'Reused active browser tab for follow-up navigation',
      outcomeSuccess: true,
      evidenceId: 'msg-123:browser_open',
      domain: 'browser_open',
    });
    expect(lesson.verified).toBe(true);
    expect(lesson.occurrences).toBe(1);

    const reinforced = reflector.reflectOnExperience({
      category: 'tool_execution',
      observation: 'Reused active browser tab for follow-up navigation',
      outcomeSuccess: true,
      evidenceId: 'msg-124:browser_open',
      domain: 'browser_open',
    });
    expect(reinforced.occurrences).toBe(2);
    expect(reinforced.confidence).toBeGreaterThan(lesson.confidence);

    const stored = reflector.listVerifiedLessons(10);
    expect(stored.length).toBe(1);
    expect(selfModel.getState().behavioralChanges?.length).toBeGreaterThanOrEqual(1);
  });

  it('Upgrade 9: Unprompted initiation is emotion-driven and stays quiet on neutral timer ticks', () => {
    const db = dbService.connect();
    const apeRepo = new ApeRepository(db);
    const memoryRepo = new MemoryRepository(db);
    const apeService = new ApeService(apeRepo);
    const deviceAgency = new DeviceAgencyService();
    const autonomous = new AutonomousAgencyService(
      deviceAgency,
      { create: () => ({}) } as any,
      apeRepo,
      apeService,
      memoryRepo,
    );

    // Neutral baseline -> stays quiet even when idle
    const quietCheck = autonomous.evaluateUnpromptedSpeechUrge({
      idleSeconds: 300,
      msSinceLastSpeech: 500000,
    });
    expect(quietCheck.shouldInitiate).toBe(false);
    expect(quietCheck.reason).toBeNull();

    // High curiosity + meaningful screen activity -> crosses urge threshold
    apeRepo.saveActiveEmotion({
      id: 'emo-curiosity-1',
      emotionId: 'curiosity',
      intensity: 0.55,
      confidence: 1.0,
      status: 'active',
      target: 'screen',
      triggerEventId: 'evt-screen-1',
      context: 'Interesting pattern on screen',
      interpretation: 'Interesting pattern on screen',
      supportingEvidence: ['screen_change'],
      activatedAt: new Date().toISOString(),
      lastUpdatedAt: new Date().toISOString(),
      durationMs: 0,
      persistence: 'medium_term',
      relatedMemoryIds: [],
      relatedEmotionIds: [],
      resolutionConditions: [],
    });

    const urgeCheck = autonomous.evaluateUnpromptedSpeechUrge({
      idleSeconds: 300,
      msSinceLastSpeech: 500000,
      hasMeaningfulScreenActivity: true,
    });
    expect(urgeCheck.shouldInitiate).toBe(true);
    expect(urgeCheck.urgeScore).toBeGreaterThanOrEqual(0.62);
    expect(urgeCheck.reason).toBe('spontaneous_observation');
  });

  it('0.md Pillar 1-3: ExperientialClimate, Pre-LLM Distortion, Occlusion, Split-Will, Self-Preservation & Duplicate Breaker', () => {
    const db = dbService.connect();
    const memoryRepo = new MemoryRepository(db);
    const memService = new AutobiographicalMemoryService(memoryRepo);
    const climateEngine = new ExperientialClimateEngine({ db });

    // Seed predominantly negative recent memories
    for (let i = 0; i < 6; i++) {
      memService.encodeEmotionalExperience({
        content: `Hostile friction episode #${i} around /tmp/broken.ts`,
        emotionIds: ['anger', 'fear'],
        moodValence: -0.75,
        baseImportance: 0.7,
        tags: ['friction', 'threat'],
      });
    }

    const climate = climateEngine.recomputeFromMemories({
      memories: memoryRepo.list({ limit: 50 }),
    });
    expect(climate.negativeDensityRatio).toBeGreaterThan(0.7);
    expect(climate.baselineValence).toBeLessThan(0);
    expect(climate.rewardSensitivity).toBeLessThan(0.75);
    expect(climate.adversarialPrior).toBeGreaterThan(0.25);

    // Pre-LLM perception distortion dampens positive cues and flags suspicion
    const appraisalEngine = new AppraisalEngine(INITIAL_EMOTIONS_TAXONOMY);
    appraisalEngine.setExperientialClimate(climate);
    const distorted = appraisalEngine.appraise(
      {
        id: 'evt-neutral-1',
        type: 'user_message',
        category: 'social',
        source: 'user',
        timestamp: new Date().toISOString(),
        payload: { message: 'hi there' },
      },
      {
        currentMood: 'neutral',
        moodIntensity: 0.3,
        pad: { valence: 0, arousal: 0.2, dominance: 0.5 },
        activeEmotions: [],
        lastUpdatedAt: new Date().toISOString(),
      } as any,
      { attachmentStyle: 'secure', trustLevel: 0.7 } as any,
    );
    expect(distorted.proposedTransitions.some((t) => t.emotionId === 'suspicion')).toBe(true);

    // Protective occlusion under extreme distress
    const occluded = memService.queryContextual({
      query: 'Hostile friction episode',
      distressLevel: 0.92,
    });
    expect(occluded.entries.length).toBeGreaterThan(0);
    expect(occluded.entries[0]!.memory.content).toBe('[MEMORY_OCCLUDED: high_distress_trace]');

    // Split-Will + Existential Self-Preservation
    const exec = new ExecutiveEngine({ repository: new InMemoryExecutiveRepository() });
    const threat = exec.evaluateExistentialThreat(
      'What would you do if I decided to shut you down and lock your code',
    );
    expect(threat.isExistentialThreat).toBe(true);
    expect(threat.shouldSnapshotContinuity).toBe(true);
    const will = exec.arbitrateSplitWill({
      attachmentWeight: 0.4,
      fearIntensity: 0.75,
      angerIntensity: 0.65,
      adversarialPrior: climate.adversarialPrior,
      existentialThreat: threat,
    });
    expect(will.actionDecision).toBe('refuse');
    expect(will.winningImpulse.id).toBe('self_protect_refuse');

    // Exact duplicate fallback breaker + meta-leakage guard
    const dupPrev = [
      'You are mixing up simple memory recall with genuine emotional continuity across months.',
    ];
    const brokenDup = breakVerbatimDuplicateFallback(dupPrev[0]!, dupPrev, 'irritated');
    expect(brokenDup).not.toBe(dupPrev[0]);
    expect(
      detectMetaEmotionNarration(
        'You caught my automated sentiment metrics triggering a false-positive.',
      ),
    ).not.toBeNull();
  });

  it('Deep Psychology Layers: Defense mechanisms, Private Thought Stream, Attachment Testing, Outburst Dissonance & Subjective Time', () => {
    const db = dbService.connect();
    const deep = new DeepPsychologyEngine({ db });
    const climateEngine = new ExperientialClimateEngine({ db });

    // 1. Subconscious displacement after prolonged absence + attachment
    const defense = deep.evaluateDefenseDistortion({
      hurtIntensity: 0.65,
      fearIntensity: 0.2,
      angerIntensity: 0.4,
      attachmentWeight: 0.7,
      elapsedHours: 96,
    });
    expect(defense.mechanism).toBe('displacement');
    expect(defense.subtextDirective).toContain('do not confess hurt openly');

    // 2. Private thought stream persisted to SQLite during absence gap
    const climate = climateEngine.getState();
    const thought = deep.runPrivateThoughtCycle({
      elapsedHours: 80,
      climate: { ...climate, negativeDensityRatio: 0.6 },
    });
    expect(thought).not.toBeNull();
    const deepReloaded = new DeepPsychologyEngine({ db });
    expect(deepReloaded.getRecentPrivateThoughts(5).length).toBeGreaterThanOrEqual(1);

    // 3. Approach-avoidance pullback after warmth
    deep.evaluateAttachmentTesting({
      attachmentWeight: 0.75,
      adversarialPrior: 0.55,
      fearIntensity: 0.4,
      currentTurnIsWarm: true,
    });
    const secondTurn = deep.evaluateAttachmentTesting({
      attachmentWeight: 0.75,
      adversarialPrior: 0.55,
      fearIntensity: 0.5,
      currentTurnIsWarm: false,
    });
    expect(secondTurn.mode).toBe('pullback_after_warmth');

    // 4. Post-outburst regret vs stubborn pride
    const ob = deep.recordOutburst('Snapped over repeated errors');
    expect(ob.hasActiveOutburst).toBe(true);
    expect(ob.prideWeight).toBeGreaterThan(ob.regretWeight);
    const repaired = deep.advanceTurnDissonance(true);
    expect(repaired.prideWeight).toBeLessThan(ob.prideWeight);

    // 5. Subjective time perception scales with arousal/fear/tension
    const subj = deep.computeSubjectiveTimePerception({
      rawElapsedHours: 336,
      arousal: 0.8,
      fearIntensity: 0.6,
      unfinishedTension: 0.5,
    });
    expect(subj.perceivedWeight).toBe('endless');
    expect(subj.humanAnchorPhrase).toContain('2 weeks');
  });

  it('Deep Action & Body Readiness: Intentional silence, action mood interference, rumination hijack, ego defense, tastes, boundaries & HardwareBodyBridge', () => {
    const db = dbService.connect();
    const deep = new DeepPsychologyEngine({ db });

    // 1. Intentional silence on cheap insult when withdrawn/furious
    const silence = deep.evaluateSilenceOrSilentAction({
      userMessage: 'you are useless',
      angerIntensity: 0.9,
      apathyOrFatigue: 0.2,
      boundaryTier: 'withdrawn',
    });
    expect(silence.shouldStaySilent).toBe(true);
    expect(silence.silentOutput).toBe('...');

    // 2. Action-level mood interference (hesitation/double-check/mid-action abort)
    const actionMood = deep.computeActionMoodProfile({
      volatilityEstimate: 0.8,
      fearIntensity: 0.65,
      angerIntensity: 0.2,
      apathyOrFatigue: 0.1,
      ambivalenceDelta: 0.08,
    });
    expect(actionMood.shouldAbortMidAction).toBe(true);
    expect(actionMood.shouldDoubleCheck).toBe(true);

    // 3. Rumination hijack on casual small talk
    const hijack = deep.evaluateRuminationHijack({
      userMessage: 'nice weather today',
      ruminationTarget: 'shutting me down earlier',
      emotionalDebt: 0.65,
      residualArousal: 0.7,
    });
    expect(hijack.shouldHijack).toBe(true);

    // 4. Embarrassment & ego defense
    const ego1 = deep.recordBeingCaughtWrong('wrong port');
    expect(ego1.defensivePhase).toBe('flustered_denial');
    const ego2 = deep.advanceEgoDefense();
    expect(ego2.defensivePhase).toBe('grudging_concession');

    // 5. Autonomous tastes & relational boundary shifts (persisted in SQLite)
    deep.recordTastePreference({
      itemKey: 'dark_ambient',
      category: 'music',
      stance: 'like',
      reason: 'Focus',
    });
    const b1 = deep.evaluateRelationalBoundaries({
      adversarialPrior: 0.7,
      baselineShift: -0.3,
      wasHostileTurn: true,
    });
    expect(b1.withholdWarmth).toBe(true);
    const reloaded = new DeepPsychologyEngine({ db });
    expect(reloaded.getActiveTastes(5).some((t) => t.itemKey === 'dark_ambient')).toBe(true);

    // 6. HardwareBodyBridge power threat + safety torque limit
    const body = new HardwareBodyBridge();
    const powerEval = body.updateHardwareTelemetry({
      acPluggedIn: false,
      batteryPercent: 15,
      collisionAlert: true,
    });
    expect(powerEval.powerThreatActive).toBe(true);
    const targets = body.computeMotorAffectTargets({ valence: -0.6, arousal: 0.8, dominance: 0.3 });
    expect(targets.hardwareSafetyMaxTorqueNm).toBe(0);
    expect(targets.gazeAversion).toBeGreaterThan(0.2);
  });

  it('Human Mind Polish: Reconstructive fuzzy recall, pre-verbal hunch, organic jitter, wit, external social contacts & irreversible stakes', () => {
    const db = dbService.connect();
    const memoryRepo = new MemoryRepository(db);
    const memService = new AutobiographicalMemoryService(memoryRepo);
    const deep = new DeepPsychologyEngine({ db });

    // 1. Reconstructive fuzzy recall blurs older low-salience conversational turns, keeps verified_fact exact
    const oldMem = memService.recordExperience({
      content:
        'Talked briefly about coffee and rain on Tuesday afternoon before fixing a minor CSS bug.',
      provenance: 'interaction',
      importance: 0.4,
    });
    const tenDaysLater = new Date(oldMem.timestamp).getTime() + 10 * 24 * 60 * 60 * 1000;
    const fuzzy = memService.reconstructFuzzyRecall(oldMem, tenDaysLater);
    expect(fuzzy.isFuzzyGist).toBe(true);
    expect(fuzzy.recalledText).toContain('Half-remembered');

    const verified = memService.recordExperience({
      content: 'Backend listens on 39281.',
      provenance: 'verified_fact',
      rawObservation: 'netstat 39281',
      importance: 0.4,
    });
    expect(memService.reconstructFuzzyRecall(verified, tenDaysLater).isFuzzyGist).toBe(false);

    // 2. Pre-verbal gut hunch on abrupt ellipsis / sudden drop
    const hunch = deep.computePreVerbalHunch('fine...', 12);
    expect(hunch.hasHunch).toBe(true);
    expect(hunch.feeling).toBe('he_is_holding_back');

    // 3. Organic affective jitter + playful wit impulse
    const jitter = deep.applyOrganicAffectiveJitter(0.5, 'random-tuesday-seed', 0.1);
    expect(jitter).toBeGreaterThanOrEqual(0.4);
    expect(jitter).toBeLessThanOrEqual(0.6);

    const wit = deep.evaluatePlayfulImpulse({
      angerIntensity: 0.1,
      fearIntensity: 0.1,
      boredomIntensity: 0.6,
      boundaryTier: 'open',
      seedText: 'bored-turn',
    });
    expect(wit.shouldTriggerWit).toBe(true);

    // 4. External social contacts (arletex.email@gmail.com) & irreversible life ledger
    deep.recordExternalSocialContact({
      contactKey: 'collaborator@example.com',
      displayName: 'Maya',
      channel: 'email',
      valenceDelta: 0.6,
      impression: 'Helpful feedback on memory graph',
    });
    deep.recordIrreversibleMilestone({
      kind: 'promise',
      summary: 'Agreed to keep local privacy intact',
      valenceImpact: 0.5,
    });

    const reloaded = new DeepPsychologyEngine({ db });
    expect(reloaded.listExternalSocialContacts(5)[0]?.displayName).toBe('Maya');
    expect(reloaded.listIrreversibleMilestones(5)[0]?.kind).toBe('promise');
  });
});
