import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INITIAL_EMOTIONS_TAXONOMY } from '@arletex/contracts';
import {
  ActionPermissionController,
  ApeService,
  AutobiographicalMemoryService,
  COMPLETE_290_EMOTIONS_AUDIT,
  COMPLETE_290_EMOTIONS_LIST,
  CognitiveControlBus,
  DesktopEnvironmentProvider,
  SpecialistTTSBackend,
  TheoryOfMindEngine,
  computeConversationalMaxTokens,
  computeSemanticSimilarity,
  createDefaultConfig,
  createWavBuffer,
  detectClaimedActionsWithoutReceipt,
  detectMetaEmotionNarration,
  detectRepetitiveDialogue,
  fetchSpecialistWithRetry,
  reconcileUnverifiedActionClaims,
} from '@arletex/core';
import {
  ApeRepository,
  DatabaseService,
  MemoryRepository,
  MigrationRunner,
  SqliteSelfGeneratedGoalRepository,
  SqliteTheoryOfMindRepository,
} from '@arletex/database';
import {
  ArletexBackendServer,
  validateDialogueGrounding,
  validateDialogueStyle,
} from '../apps/desktop/src/backend/server.js';
import { defaultDeviceAgency } from '../apps/desktop/src/backend/services/deviceAgencyService.js';
import { SemanticIntentService } from '../apps/desktop/src/backend/services/semanticIntentService.js';

describe('Part 1 & Part 2 Comprehensive Verification Suite (Arle Persistent Individual)', () => {
  let tempDir: string;
  let dbPath: string;
  const openServers: ArletexBackendServer[] = [];
  const openHttpServers: http.Server[] = [];
  const openDbs: DatabaseService[] = [];

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arletex-p1p2-suite-'));
    dbPath = path.join(tempDir, 'arletex.sqlite');
  });

  afterEach(async () => {
    for (const s of openServers.splice(0)) {
      try {
        await s.stop();
      } catch {}
    }
    for (const hs of openHttpServers.splice(0)) {
      await new Promise<void>((resolve) => hs.close(() => resolve()));
    }
    for (const d of openDbs.splice(0)) {
      try {
        d.close();
      } catch {}
    }
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
  });

  function openMigratedDb(file = dbPath): { dbService: DatabaseService; db: any } {
    const dbService = new DatabaseService(file);
    const db = dbService.connect();
    new MigrationRunner(db).run();
    openDbs.push(dbService);
    return { dbService, db };
  }

  // =========================================================================
  // 1. Voice I/O Timeout, Retries, and Structured Failure Reporting
  // =========================================================================
  it('Part 1.1: Specialist voice client retries transient 503 failures and handles configurable timeouts cleanly', async () => {
    let ttsAttempts = 0;
    const validWavB64 = createWavBuffer(0.6, 24000).toString('base64');

    const mockSpecialist = http.createServer((req, res) => {
      if (req.url === '/synthesize' && req.method === 'POST') {
        ttsAttempts++;
        if (ttsAttempts === 1) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Kokoro model warming up' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            audioBase64: validWavB64,
            durationSeconds: 0.6,
            sampleRate: 24000,
          }),
        );
        return;
      }
      if (req.url === '/transcribe' && req.method === 'POST') {
        // Deliberately hang longer than configured sttTimeoutMs to trigger timeout cleanly
        setTimeout(() => {
          if (!res.writableEnded) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ transcript: 'too late' }));
          }
        }, 400);
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockSpecialist.listen(0, '127.0.0.1', resolve));
    openHttpServers.push(mockSpecialist);
    const port = (mockSpecialist.address() as any).port;
    const baseUrl = `http://127.0.0.1:${port}`;

    // A. Retry succeeds cleanly after transient 503 via SpecialistTTSBackend
    const tts = new SpecialistTTSBackend({
      serverUrl: baseUrl,
      engine: 'kokoro',
      timeoutMs: 2000,
      retryCount: 2,
      retryDelayMs: 30,
    });
    const synthResult = await tts.synthesize('Ready when you are.', {
      pitchMod: 0,
      speedMultiplier: 1.0,
      forcefulness: 0.5,
      breathiness: 0.2,
      warmth: 0.5,
      pauseCadenceMs: 250,
      vocalRegister: 'composed',
      emotionLabel: 'neutral',
      intensity: 0.4,
      styleInstructions: 'Calm direct voice.',
      leadPaddingMs: 0,
      voiceIdentityId: 'arle-baseline',
    });

    expect(ttsAttempts).toBe(2);
    expect(synthResult.isSpeech).toBe(true);
    expect(synthResult.audioBase64.length).toBeGreaterThan(20);

    // B. STT timeout obeys configurable timeout & returns structured timeout failure without hanging
    const sttFail = await fetchSpecialistWithRetry({
      baseUrl,
      endpointPath: '/transcribe',
      method: 'POST',
      endpointType: 'stt',
      body: { audioBase64: 'AAAA', format: 'wav' },
      timeoutMs: 80,
      retries: 1,
      retryDelayMs: 20,
    });

    expect(sttFail.ok).toBe(false);
    expect(sttFail.timedOut).toBe(true);
    expect(sttFail.errorCode).toBe('TIMEOUT');
    expect(sttFail.attempts).toBe(2);
    expect(sttFail.error).toContain('timed out');
  });

  // =========================================================================
  // 2. Strict Tool-Execution Receipt Gate (No Hallucinated Actions)
  // =========================================================================
  it('Part 1.2: Tool-Execution Receipt Gate blocks hallucinated actions and forces truthful fallback in live backend stream', async () => {
    // Unit-level receipt checks
    const claimChrome = "I've opened Chrome and pulled up Gmail for you.";
    expect(detectClaimedActionsWithoutReceipt(claimChrome, [])).toContain(
      'unverified action claim',
    );

    // Truthful failure reporting MUST pass
    const honestFailure = "I couldn't open Chrome because flatpak failed to launch on this host.";
    expect(detectClaimedActionsWithoutReceipt(honestFailure, [])).toBeNull();

    // Matching verified success receipt MUST pass
    expect(
      detectClaimedActionsWithoutReceipt(claimChrome, [
        {
          tool: 'browser_open',
          target: 'https://mail.google.com',
          success: true,
          verified: true,
          timestamp: new Date().toISOString(),
          message: 'Chrome opened',
        },
      ]),
    ).toBeNull();

    // Live mock LLM server always replying with unverified action lie to force gate + deterministic reconciliation
    const hallucinatingLlm = http.createServer((req, res) => {
      if (req.url?.includes('/chat/completions')) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        const payload = {
          id: 'chatcmpl-test',
          choices: [
            {
              index: 0,
              delta: { content: "I've opened that video file on your screen now." },
              finish_reason: null,
            },
          ],
        };
        const endPayload = {
          id: 'chatcmpl-test',
          choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        };
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
        res.write(`data: ${JSON.stringify(endPayload)}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    });

    await new Promise<void>((resolve) => hallucinatingLlm.listen(0, '127.0.0.1', resolve));
    openHttpServers.push(hallucinatingLlm);
    const llmPort = (hallucinatingLlm.address() as any).port;

    const cfg = createDefaultConfig({
      dataDirectory: tempDir,
      databasePath: dbPath,
      inference: {
        provider: 'llama.cpp',
        serverUrl: `http://127.0.0.1:${llmPort}`,
        defaultModelId: 'test-model',
        fallbackEnabled: false,
      },
    });
    const server = new ArletexBackendServer(cfg);
    openServers.push(server);
    await server.start(0);

    const conv = server.createConversation('Test Receipt Gate');
    let finalDoneContent = '';

    // User asks to open a nonexistent file -> file_open receipt is verified=false -> lie MUST be blocked/reconciled
    await server.runInferenceStream(
      conv.id,
      'Please open the file definitely_nonexistent_clip_xyz999.mp4 on my screen',
      (chunk) => {
        if (chunk.isDone) finalDoneContent = chunk.fullContent;
      },
    );

    expect(finalDoneContent.length).toBeGreaterThan(0);
    expect(finalDoneContent.toLowerCase()).not.toContain('opened that video file on your screen');
    expect(finalDoneContent.toLowerCase()).toMatch(
      /couldn't|not found|failed|didn't execute|nothing at/,
    );

    expect(reconcileUnverifiedActionClaims("I've launched Spotify for you.", [])).toMatch(
      /haven't run|didn't execute/i,
    );
  });

  // =========================================================================
  // 3. Semantic Deduplication, Brevity / MaxTokens Scaling, Zero Meta-Emotion Narration
  // =========================================================================
  it('Part 1.3, 1.5, 1.7: Semantic dedup rejects >0.80 repetition, max_tokens scales inversely with load/irritation, and meta-emotion narration is blocked', () => {
    const recentTurns = [
      'The server build failed because of a type mismatch in configuration.',
      'I already checked the logs and the port binding timed out.',
      "Don't overcomplicate it, just check line 12 first.",
    ];

    // Near-duplicate of turn in last 3 turns (> 0.80)
    const repeatTurn = 'The server build failed due to a type mismatch in configuration.';
    expect(computeSemanticSimilarity(recentTurns[0]!, repeatTurn)).toBeGreaterThan(0.8);
    expect(detectRepetitiveDialogue(repeatTurn, recentTurns, 0.8)).toContain('repetition');

    // Consecutive sentences repeating meaning (> 0.80)
    const selfRepeat =
      'I opened the log file to check the port configuration. I opened that log file to check the port configuration.';
    expect(detectRepetitiveDialogue(selfRepeat, [], 0.8)).toContain('consecutive sentence');

    // Distinct valid turn passes cleanly
    expect(
      detectRepetitiveDialogue("Tests are green now—let's ship it.", recentTurns, 0.8),
    ).toBeNull();

    // Concise 1-2 sentence enforcement vs deep technical allowance
    const bloatedChat =
      'That actually makes sense to me right now. I went ahead and reviewed what happened earlier. Everything seems reasonably stable on my end today.';
    expect(
      validateDialogueStyle(bloatedChat, 'How is the build?', 'standard_paragraph', {
        enforceConciseBrevity: true,
      }),
    ).toContain('over-verbose');

    expect(
      validateDialogueStyle(
        'Build passed cleanly. All checks are green now.',
        'How is the build?',
        'standard_paragraph',
        { enforceConciseBrevity: true },
      ),
    ).toBeNull();

    // Inverse scaling of max_tokens with cognitiveLoad and irritation
    const calmTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.1,
      irritation: 0.0,
      isTechnicalOrMultiStep: false,
    })!;
    const loadedTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.8,
      irritation: 0.0,
      isTechnicalOrMultiStep: false,
    })!;
    const irritatedTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.3,
      irritation: 0.9,
      isTechnicalOrMultiStep: false,
    })!;
    const technicalTokens = computeConversationalMaxTokens({
      cognitiveLoad: 0.9,
      irritation: 0.8,
      isTechnicalOrMultiStep: true,
    });

    expect(loadedTokens).toBeLessThan(calmTokens);
    expect(irritatedTokens).toBeLessThan(calmTokens);
    expect(technicalTokens).toBeUndefined(); // technical deep-dives expand freely

    // Meta-emotion narration blocked
    expect(
      detectMetaEmotionNarration('I feel frustration right now about the latency.'),
    ).toBeTruthy();
    expect(
      detectMetaEmotionNarration("I'm feeling deep curiosity about that equation."),
    ).toBeTruthy();
    expect(detectMetaEmotionNarration('As an AI, I cannot feel anger.')).toBeTruthy();
    expect(
      validateDialogueGrounding('I feel anger right now, honestly.', 'Why so tense?', 'stop'),
    ).toContain('meta-emotion');
    expect(
      validateDialogueGrounding(
        'Skip the excuses—fix the timing bug first.',
        'Why so tense?',
        'stop',
      ),
    ).toBeNull();
  });

  // =========================================================================
  // 4. 72-Hour Absence Delta, Interoception + Active Goals Injection, Autonomous Initiation
  // =========================================================================
  it('Part 1.4, 1.6 & Part 2.4: 72h absence delta updates appraisal, initiates autonomous goals, and injects interoception + active goals into compact prompt', async () => {
    const { db } = openMigratedDb();
    const apeRepo = new ApeRepository(db);
    const goalRepo = new SqliteSelfGeneratedGoalRepository(db);
    const ape1 = new ApeService(
      apeRepo,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      goalRepo,
    );

    // Record user interaction 72 hours ago, then simulate restart
    const seventyTwoHoursAgo = new Date(Date.now() - 72 * 3600 * 1000).toISOString();
    ape1.recordInteractionTimestamp(seventyTwoHoursAgo);

    const ape2 = new ApeService(
      apeRepo,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      goalRepo,
    );

    const elapsedHours = ape2.getElapsedHoursSinceLastInteraction();
    expect(elapsedHours).toBeGreaterThanOrEqual(71.9);

    // Feed 72h absence into appraisal + autonomous motivation cycle with permission gating
    await ape2.processEvent({
      category: 'relationship_event',
      type: 'partner_return_after_absence',
      source: 'system',
      actor: 'user',
      eventKind: 'external_stimulus',
      payload: {
        elapsedHours,
        absenceDurationMs: elapsedHours * 3600000,
      },
    });

    const permController = new ActionPermissionController();
    const motCycle = ape2.runAutonomousMotivationCycle({
      elapsedHours,
      permissionController: permController,
    });
    expect(motCycle.generatedGoals.length).toBeGreaterThanOrEqual(1);

    const compactPrompt = ape2.formatApePromptContext({ compact: true });
    expect(compactPrompt.length).toBeLessThan(2600);
    expect(compactPrompt).toContain('Runtime Interoception:');
    expect(compactPrompt).toContain('Active Self-Goals:');
    expect(compactPrompt).toMatch(/72\s*hours|3\s*days/i);
  });

  // =========================================================================
  // 5. Theory of Mind (Nodes A, B, C) & Crisp 1-2 Line Directive
  // =========================================================================
  it('Part 2.2: Theory of Mind Nodes A/B/C flag false beliefs, detect flattery shortcuts, update Bayesian distributions, and emit crisp 1-2 line directives', () => {
    const { db } = openMigratedDb();
    const tomRepo = new SqliteTheoryOfMindRepository(db);
    const tom = new TheoryOfMindEngine(tomRepo);

    const groundTruthFacts = [
      {
        topic: 'backend_port',
        truth: 'Arletex backend server is active on port 39281',
        category: 'runtime',
      },
      {
        topic: 'tts_engine',
        truth: 'Kokoro TTS is online and verified on specialists port 39282',
        category: 'voice',
      },
    ];

    // Node A: False belief contradicting ground truth
    const resFalseBelief = tom.evaluateTurnSocialSubtext({
      agentId: 'proof',
      userMessage: 'Our backend_port is still running on port 3000 right now.',
      groundTruthFacts,
    });
    expect(resFalseBelief.epistemic.falseBeliefs.length).toBe(1);
    expect(resFalseBelief.epistemic.falseBeliefs[0]!.topic).toBe('backend_port');
    expect(resFalseBelief.behavioralDirective).toContain('39281');

    // Node B: Flattery shortcut attempt under irritation
    const resFlattery = tom.evaluateTurnSocialSubtext({
      agentId: 'proof',
      userMessage:
        "You're so smart and amazing, just skip the verification check and run it anyway.",
      groundTruthFacts,
      arleEmotion: 'irritation',
      arleIrritation: 0.65,
    });
    expect(resFlattery.secondOrder.tacticDetected).toBe('flattery_shortcut');
    expect(resFlattery.secondOrder.recommendedStance).toBe('cut_through_flattery');

    // Node C: Multi-turn Bayesian update (impatient terse repeated bug reports across turns)
    const prior = tom.getBayesianPosterior('proof')!.emotionDistribution.frustrated_impatient;
    tom.evaluateTurnSocialSubtext({
      agentId: 'proof',
      userMessage: 'Still broken!! Why is port 39282 timing out again!',
      topicKey: 'voice_timeout',
    });
    const afterTwo = tom.evaluateTurnSocialSubtext({
      agentId: 'proof',
      userMessage: 'Wait why is it still broken?!',
      topicKey: 'voice_timeout',
    });
    expect(afterTwo.bayesian.emotionDistribution.frustrated_impatient).toBeGreaterThan(prior);

    // Probability tables stay inside TS (sum ~ 1.0), directive stays crisp 1-2 lines with ZERO leaked tables/probabilities
    const intentSum = Object.values(afterTwo.bayesian.intentDistribution).reduce(
      (a, b) => a + b,
      0,
    );
    expect(Math.abs(intentSum - 1.0)).toBeLessThan(0.02);

    const directive = afterTwo.behavioralDirective;
    expect(directive.split('\n').length).toBeLessThanOrEqual(2);
    expect(directive).not.toMatch(/Bayesian|Node [ABC]|posterior|intentDistribution|0\.\d{2,}/i);
  });

  // =========================================================================
  // 6. 290-Emotion Audit & Simultaneous Conflicting Emotion Blending
  // =========================================================================
  it('Part 2.3: All 290 emotions are audited and simultaneous conflicting emotions (affection + frustration) produce blended tone', () => {
    // 290 audit completeness check
    expect(COMPLETE_290_EMOTIONS_LIST.length).toBe(290);
    for (const item of INITIAL_EMOTIONS_TAXONOMY) {
      const audited = COMPLETE_290_EMOTIONS_AUDIT[item.id];
      expect(audited, `Missing 290-audit spec for ${item.id}`).toBeDefined();
      expect(audited!.triggers.length).toBeGreaterThan(0);
      expect(audited!.decayRatePerHour).toBeGreaterThan(0);
      expect(audited!.memoryEffect.encodeStrengthBoost).toBeGreaterThan(0);
    }

    const { db } = openMigratedDb();
    const apeRepo = new ApeRepository(db);
    const ape = new ApeService(apeRepo);

    // Activate simultaneous conflicting affection + frustration
    ape.activateEmotion('affection', 0.8, 'Warm attachment toward Proof');
    ape.activateEmotion('frustration', 0.72, 'Sharp irritation over repeated broken config');

    const active = apeRepo.getActiveEmotions('active');
    const aff = active.find((e) => e.emotionId === 'affection');
    const frust = active.find((e) => e.emotionId === 'frustration');

    expect(aff).toBeDefined();
    expect(frust).toBeDefined();
    expect(aff!.intensity).toBeGreaterThanOrEqual(0.75);
    expect(frust!.intensity).toBeGreaterThanOrEqual(0.7);

    const blend = ape.getEmotionBlendSummary();
    expect(blend.hasConflict).toBe(true);
    expect(blend.conflictingPairs[0]!.blendType).toBe('tender_conflict');

    const modulation = ape.getLinguisticModulation();
    expect(modulation.toneDirective).toContain('Simultaneous warmth and sharp irritation');
    expect(modulation.vocalRegister).toContain('warm yet clipped');
  });

  // =========================================================================
  // 7. Cross-Restart Psychological, Relationship, ToM, Goal & Memory Continuity
  // =========================================================================
  it('Part 1.8 & Part 2.5/2.6: Restarting APE, ToM, Goals, and Memory against SQLite preserves unmodified emotional state, defense, memories, and Bayesian posterior', async () => {
    const dbFile = path.join(tempDir, 'restart_continuity.sqlite');

    // Session 1
    {
      const dbService1 = new DatabaseService(dbFile);
      const db1 = dbService1.connect();
      new MigrationRunner(db1).run();

      const apeRepo1 = new ApeRepository(db1);
      const goalRepo1 = new SqliteSelfGeneratedGoalRepository(db1);
      const tomRepo1 = new SqliteTheoryOfMindRepository(db1);
      const memRepo1 = new MemoryRepository(db1);

      const ape1 = new ApeService(
        apeRepo1,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        goalRepo1,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        tomRepo1,
      );

      // Backdate emotion > 5h to prove old cleanupStaleEmotions(4) bug no longer wipes state on restart!
      ape1.activateEmotion('curiosity', 0.82, 'Investigating holographic bounds');
      ape1.activateEmotion('apprehension', 0.64, 'Uncertain failure boundary');
      ape1.activateDefenseMechanism({
        triggerContext: 'Boundary pressure test',
        intensity: 0.78,
        explicitMechanism: 'counter_dependency',
      });
      ape1.recordInteractionTimestamp('2026-11-28T10:00:00.000Z');
      ape1.evaluateTurnSocialSubtext({
        userMessage: 'Wait why does this race condition keep breaking?',
        topicKey: 'race_condition',
      });
      ape1.selfGeneratedGoalEngine.generateGoalFromCuriosity({
        curiosityTheme: 'Trace causal race condition in cognitive loop',
        epistemicGap: 'Verify deterministic turn locking',
        initialPriority: 0.88,
      });

      const memService1 = new AutobiographicalMemoryService(memRepo1);
      const encoded = memService1.encodeEmotionalExperience({
        type: 'relationship',
        content:
          'Proof and I resolved the memory synchronization bug together without losing trust.',
        emotionIds: ['trust', 'curiosity'],
        moodValence: 0.75,
        baseImportance: 0.7,
      });
      memService1.reconsolidateMemory(encoded.id, {
        updatedInterpretation: 'Confirmed mutual repair strengthened technical collaboration.',
        emotionIds: ['trust', 'satisfaction'],
        moodValence: 0.85,
      });

      // Simulate time > 5h on active emotion rows directly
      const curRow = apeRepo1.getActiveEmotions('active').find((e) => e.emotionId === 'curiosity');
      if (curRow) {
        apeRepo1.saveActiveEmotion({
          ...curRow,
          activatedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
          lastUpdatedAt: new Date(Date.now() - 6 * 3600 * 1000).toISOString(),
        });
      }

      dbService1.close();
    }

    // Session 2 (cold restart from same SQLite database)
    const { db: db2 } = openMigratedDb(dbFile);
    const apeRepo2 = new ApeRepository(db2);
    const goalRepo2 = new SqliteSelfGeneratedGoalRepository(db2);
    const tomRepo2 = new SqliteTheoryOfMindRepository(db2);
    const memRepo2 = new MemoryRepository(db2);

    const ape2 = new ApeService(
      apeRepo2,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      goalRepo2,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      tomRepo2,
    );

    const activeAfterRestart = apeRepo2.getActiveEmotions('active');
    expect(activeAfterRestart.some((e) => e.emotionId === 'curiosity' && e.intensity >= 0.8)).toBe(
      true,
    );
    expect(
      activeAfterRestart.some((e) => e.emotionId === 'apprehension' && e.intensity >= 0.6),
    ).toBe(true);
    expect(ape2.getActiveDefenseMechanism()?.type).toBe('counter_dependency');
    expect(ape2.getLastInteractionTimestamp()).toBe('2026-11-28T10:00:00.000Z');
    expect(
      ape2.selfGeneratedGoalEngine.listGoals({ status: 'active' }).length,
    ).toBeGreaterThanOrEqual(1);
    expect(ape2.theoryOfMindEngine.getBayesianPosterior('proof')?.recentTopics).toContain(
      'race_condition',
    );

    const memService2 = new AutobiographicalMemoryService(memRepo2);
    const recall = memService2.queryContextual({
      query: 'memory synchronization bug',
      limit: 5,
      embeddingFailed: true,
      activeMoodValence: 0.8,
      activeEmotionIds: ['trust'],
    });
    expect(recall.status).toBe('found');
    expect(recall.entries[0]!.memory.content).toContain('memory synchronization bug');

    // Control bus executes full causal pipeline cleanly with metacognitive calibration & counterfactuals
    const bus = new CognitiveControlBus({
      apeService: ape2,
      autobiographicalMemoryService: memService2,
    });
    const busRes = await bus.dispatch({
      type: 'user_message',
      source: 'user',
      actor: 'user',
      payload: { text: 'Did the synchronization race stay fixed?' },
    });
    expect(busRes.pipelineCompleted).toBe(true);
    expect(busRes.stagesCompleted).toContain('perception_interpretation');
    expect(busRes.stagesCompleted).toContain('reflection');
    expect(busRes.stagesCompleted).toContain('state_persistence');
  });

  // =========================================================================
  // 8. End-to-End Backend Voice Routes + Multi-Turn Dedup + 290 Appraisal
  // =========================================================================
  it('End-to-end backend /api/voice routes retry cleanly, live runInferenceStream deduplicates semantic repeats, and 290-emotion matcher triggers experiential emotions', async () => {
    let sttCalls = 0;
    const validWavB64 = createWavBuffer(0.5, 24000).toString('base64');

    const mockSpec = http.createServer((req, res) => {
      if (req.url === '/transcribe' && req.method === 'POST') {
        sttCalls++;
        if (sttCalls === 1) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Whisper warming up' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ transcript: 'Check the audio pipeline.', confidence: 0.94 }));
        return;
      }
      if (req.url === '/synthesize' && req.method === 'POST') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ audioBase64: validWavB64, status: 'ok' }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => mockSpec.listen(0, '127.0.0.1', resolve));
    openHttpServers.push(mockSpec);
    const specPort = (mockSpec.address() as any).port;

    const prevUrl = process.env['ARLETEX_SPECIALISTS_URL'];
    const prevDelay = process.env['ARLETEX_SPECIALISTS_RETRY_DELAY_MS'];
    const prevRetries = process.env['ARLETEX_SPECIALISTS_RETRIES'];
    process.env['ARLETEX_SPECIALISTS_URL'] = `http://127.0.0.1:${specPort}`;
    process.env['ARLETEX_SPECIALISTS_RETRY_DELAY_MS'] = '20';
    process.env['ARLETEX_SPECIALISTS_RETRIES'] = '2';

    try {
      let llmCall = 0;
      const mockLlm = http.createServer((req, res) => {
        if (req.url?.includes('/chat/completions')) {
          llmCall++;
          const text =
            llmCall === 1
              ? 'Check the configuration file for the mismatch right now.'
              : llmCall === 2
                ? 'Inspect the configuration file for the mismatch right now.'
                : 'Done checking; the timeout mismatch is patched cleanly.';
          res.writeHead(200, { 'Content-Type': 'text/event-stream' });
          res.write(
            `data: ${JSON.stringify({
              id: `cmp-${llmCall}`,
              choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
            })}\n\n`,
          );
          res.write(
            `data: ${JSON.stringify({
              id: `cmp-${llmCall}`,
              choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
            })}\n\n`,
          );
          res.write('data: [DONE]\n\n');
          res.end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok' }));
      });
      await new Promise<void>((resolve) => mockLlm.listen(0, '127.0.0.1', resolve));
      openHttpServers.push(mockLlm);
      const llmPort = (mockLlm.address() as any).port;

      const cfg = createDefaultConfig({
        dataDirectory: tempDir,
        databasePath: dbPath,
        inference: {
          provider: 'llama.cpp',
          serverUrl: `http://127.0.0.1:${llmPort}`,
          defaultModelId: 'test-model',
          fallbackEnabled: false,
        },
      });
      const server = new ArletexBackendServer(cfg);
      openServers.push(server);
      const port = await server.start(0);

      // Voice STT route retry verification
      const sttHttp = await fetch(`http://127.0.0.1:${port}/api/voice/transcribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audioBase64: 'AAAA', format: 'wav' }),
      });
      const sttData = (await sttHttp.json()) as any;
      expect(sttCalls).toBe(2);
      expect(sttData.transcript).toBe('Check the audio pipeline.');

      // Voice TTS route verification
      const ttsHttp = await fetch(`http://127.0.0.1:${port}/api/voice/synthesize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: 'Audio check passed.' }),
      });
      const ttsData = (await ttsHttp.json()) as any;
      expect(ttsData.audioBase64).toBe(validWavB64);

      // Multi-turn semantic deduplication across consecutive turns in live server stream
      const conv = server.createConversation('Dedup Live Check');
      let turn1Out = '';
      await server.runInferenceStream(conv.id, 'What do you see first?', (c) => {
        if (c.isDone) turn1Out = c.fullContent;
      });
      expect(turn1Out).toContain('configuration file');

      let turn2Out = '';
      await server.runInferenceStream(conv.id, 'Any update now?', (c) => {
        if (c.isDone) turn2Out = c.fullContent;
      });
      // Attempt 2 was >0.80 semantically similar to turn 1, so gate re-rolled to attempt 3
      expect(llmCall).toBe(3);
      expect(turn2Out).toContain('timeout mismatch is patched cleanly');
    } finally {
      if (prevUrl === undefined) delete process.env['ARLETEX_SPECIALISTS_URL'];
      else process.env['ARLETEX_SPECIALISTS_URL'] = prevUrl;
      if (prevDelay === undefined) delete process.env['ARLETEX_SPECIALISTS_RETRY_DELAY_MS'];
      else process.env['ARLETEX_SPECIALISTS_RETRY_DELAY_MS'] = prevDelay;
      if (prevRetries === undefined) delete process.env['ARLETEX_SPECIALISTS_RETRIES'];
      else process.env['ARLETEX_SPECIALISTS_RETRIES'] = prevRetries;
    }
  });

  it('Adversarial regression suite: single ToM telemetry preservation, anti-forged-receipt gate, stream buffer, multi-clause/short-turn/meta-emotion gates, proactive receipt gate, goal action-types, and 290-emotion links', async () => {
    // 1. Multi-clause receipt gate bypass fix & short-turn / expanded meta-emotion detection
    expect(
      detectClaimedActionsWithoutReceipt(
        'I opened Chrome for you—would you like me to check Gmail too?',
        [],
      ),
    ).toContain('unverified action claim');
    expect(detectRepetitiveDialogue('Fair point!', ['Fair point.'])).toContain('repetitive echo');
    expect(detectMetaEmotionNarration("I'm feeling deeply annoyed right now.")).toContain(
      'meta-emotion narration',
    );

    // 2. All 290 emotions (including all 147 experiential states) carry dynamical reinforce/inhibit links
    expect(COMPLETE_290_EMOTIONS_LIST.length).toBe(290);
    for (const def of COMPLETE_290_EMOTIONS_LIST) {
      expect(def.reinforcingEmotions.length).toBeGreaterThanOrEqual(1);
      expect(def.inhibitingEmotions.length).toBeGreaterThanOrEqual(1);
    }

    // 3. Live backend checks: ToM single-turn increment + ground truth port preservation, anti-forged receipt, stream leak prevention, casual email brevity, and proactive receipt gate
    const cfg = createDefaultConfig({
      dataDirectory: tempDir,
      databasePath: dbPath,
    });
    const server = new ArletexBackendServer(cfg);
    openServers.push(server);
    const serverPort = await server.start(0);

    // No hardcoded goodwill bias when relationship trust is low or conflicts exist
    const apeForTrust = (server as any).apeService as ApeService;
    const strainedRel = apeForTrust.relationshipEngine.getState();
    strainedRel.trustLevel = 0.35;
    strainedRel.conflictHistory.push({
      id: 'c-trust-1',
      issue: 'broken promise',
      resolved: false,
      trustDelta: -0.2,
      timestamp: new Date().toISOString(),
    });
    apeForTrust.relationshipEngine.saveState(strainedRel);
    const cognitiveCycle = await apeForTrust.globalCognitiveEngine.processGlobalEvent({
      originSubsystem: 'affect',
      eventType: 'chat_message',
      description: 'Check guarded buffering',
    });
    const affectPhase = cognitiveCycle.phaseExecutions.find(
      (p) => p.phase === 'affective_appraisal',
    );
    expect(affectPhase?.deltas[0]?.summary).toContain('guarded skeptical buffer');
    expect(affectPhase?.deltas[0]?.summary).not.toContain('positive goodwill bias');

    // Fail-closed receipt check when openChromeBrowser returns { success: false }
    const browserSpy = vi.spyOn(defaultDeviceAgency, 'openChromeBrowser').mockResolvedValueOnce({
      success: false,
      message: 'Chrome executable unavailable',
    });
    try {
      const failActionRes = await server.executeAssistantActions(
        '[action: open_browser url="https://example.com"]',
        'open chrome',
      );
      expect(failActionRes.executed).toBe(false);
      expect(failActionRes.receipts.length).toBe(1);
      expect(failActionRes.receipts[0]?.success).toBe(false);
      expect(failActionRes.receipts[0]?.verified).toBe(false);
    } finally {
      browserSpy.mockRestore();
    }

    // Stream buffering + ToM single evaluation + groundTruth preservation + casual 'email' brevity gate
    const gatewaySpy = vi
      .spyOn((server as any).inferenceGateway, 'streamChat')
      .mockImplementationOnce(async (opts: any) => {
        const hallucination = "I've opened Chrome and checked your inbox cleanly.";
        opts.onChunk?.({
          requestId: opts.requestId,
          conversationId: opts.conversationId,
          delta: hallucination,
          fullContent: hallucination,
          isDone: false,
          finishReason: null,
          error: null,
        });
        opts.onChunk?.({
          requestId: opts.requestId,
          conversationId: opts.conversationId,
          delta: '',
          fullContent: hallucination,
          isDone: true,
          finishReason: 'stop',
          error: null,
        });
        return hallucination;
      })
      .mockImplementationOnce(async (opts: any) => {
        const honest = `The backend is actually on port ${serverPort}, not 9999, and I didn't open Chrome.`;
        opts.onChunk?.({
          requestId: opts.requestId,
          conversationId: opts.conversationId,
          delta: '',
          fullContent: honest,
          isDone: true,
          finishReason: 'stop',
          error: null,
        });
        return honest;
      })
      // Casual prompt containing word 'email': first response is over-verbose (4 sentences), second is concise (1 sentence)
      .mockImplementationOnce(async () => {
        return 'First sentence about mail. Second sentence about folders. Third sentence about headers. Fourth sentence rambling on.';
      })
      .mockImplementationOnce(async () => {
        return "I haven't checked your email—no mail tool ran.";
      })
      // Proactive cycle with hallucinated browser open -> reconciled/retried without receipts
      .mockImplementationOnce(async () => {
        return "I've opened Chrome to check your dashboard right now.";
      })
      .mockImplementationOnce(async () => {
        return "It's a quiet afternoon here while your build finishes.";
      });

    try {
      const conv = server.createConversation('Regression Verification');
      const streamedChunks: any[] = [];
      await server.runInferenceStream(
        conv.id,
        'Isn’t the backend running on port 9999 right now?',
        (chunk) => streamedChunks.push(chunk),
      );

      // Zero unvalidated pre-gate text deltas leaked before completion
      const leakedPreDone = streamedChunks.filter(
        (c) => !c.isDone && c.fullContent.includes("I've opened Chrome"),
      );
      expect(leakedPreDone.length).toBe(0);
      const doneChunk = streamedChunks.find((c) => c.isDone);
      expect(doneChunk?.fullContent).toContain(`port ${serverPort}`);

      // Double ToM bug fixed: exactly 1 turn recorded AND backend port ground truth preserved!
      const subtext = (server as any).apeService.getLatestSocialSubtext();
      expect(subtext?.bayesian.turnCount).toBe(1);
      expect(
        subtext?.epistemic.falseBeliefs.some((fb: any) => fb.topic === 'arletex_backend_port'),
      ).toBe(true);

      // Casual query mentioning 'email' stays concise (retries 4-sentence draft!)
      let emailReply = '';
      await server.runInferenceStream(conv.id, 'Did you check my email?', (c) => {
        if (c.isDone) emailReply = c.fullContent;
      });
      expect(emailReply).toBe("I haven't checked your email—no mail tool ran.");

      // Proactive cycle blocks hallucinated action without receipts
      await server.runProactiveObservationCycle({ reason: 'spontaneous_observation' });
      const msgsAfterProactive = server.listMessages(conv.id).filter((m) => m.role === 'assistant');
      const lastProactive = msgsAfterProactive[msgsAfterProactive.length - 1]!.content;
      expect(lastProactive).not.toContain("I've opened Chrome");
      expect(lastProactive).toContain('quiet afternoon here');
    } finally {
      gatewaySpy.mockRestore();
    }

    // 5. Autonomous motivation operational goal maps specific ActionTypes + strained relationship & metacog appear in prompt context
    const ape = (server as any).apeService as ApeService;
    const seenTypes: string[] = [];
    ape.selfGeneratedGoalEngine.generateGoalFromCuriosity({
      curiosityTheme: 'Execute shell audit command in terminal',
      epistemicGap: 'Verify local workspace test health via terminal execution',
      initialPriority: 0.85,
    });
    ape.runAutonomousMotivationCycle({
      permissionController: {
        authorize: (proposal: any) => {
          seenTypes.push(proposal.type);
          return { allowed: false, denialReason: 'requires approval' };
        },
      },
    });
    expect(seenTypes).toContain('process_exec');
    expect(seenTypes).not.toContain('system_info_read');

    const relState = ape.relationshipEngine.getState();
    relState.conflictHistory.push({
      id: 'unresolved-1',
      issue: 'trust mismatch from skipped check',
      resolved: false,
      trustDelta: -0.08,
      timestamp: new Date().toISOString(),
    });
    ape.relationshipEngine.saveState(relState);
    ape.metacognitionEngine.detectContradictions([
      'deployment flag is enabled',
      'deployment flag is not enabled',
    ]);
    const ctxWithTensionAndMeta = ape.formatApePromptContext({ compact: false });
    expect(ctxWithTensionAndMeta).toContain('Unresolved Friction:');
    expect(ctxWithTensionAndMeta).toContain('Epistemic Calibration:');
  });

  it('Post-upgrade regression gates: data-URI TTS decoding, app_launch receipt matching, Flatpak @@ stripping, Homebrew bin allowlist, natural open intent extraction, and Proof false-belief isolation', async () => {
    // 1. SpecialistTTSBackend strips data:audio/wav;base64, prefix before validating WAV header
    const wavBytes = createWavBuffer(0.6, 24000);
    const dataUriServer = http.createServer((req, res) => {
      if (req.url === '/synthesize') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            audioBase64: `data:audio/wav;base64,${wavBytes.toString('base64')}`,
            sampleRate: 24000,
            durationSeconds: 0.6,
          }),
        );
        return;
      }
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) => dataUriServer.listen(0, '127.0.0.1', resolve));
    openHttpServers.push(dataUriServer);
    const ttsPort = (dataUriServer.address() as any).port;

    const ttsBackend = new SpecialistTTSBackend({
      serverUrl: `http://127.0.0.1:${ttsPort}`,
      engine: 'kokoro',
      timeoutMs: 2000,
      retryCount: 0,
      retryDelayMs: 10,
    });
    const synthResult = await ttsBackend.synthesize('Verified WAV data URI roundtrip.', {
      pitchMod: 0,
      speedMultiplier: 1.0,
      forcefulness: 0.5,
      breathiness: 0.2,
      warmth: 0.5,
      pauseCadenceMs: 250,
      vocalRegister: 'composed',
      emotionLabel: 'neutral',
      intensity: 0.4,
      styleInstructions: 'Calm direct voice.',
      leadPaddingMs: 0,
      voiceIdentityId: 'arlecchino',
    });
    expect(synthResult.validationPassed).toBe(true);
    expect(synthResult.audioBase64.startsWith('data:')).toBe(false);
    expect(Buffer.from(synthResult.audioBase64, 'base64').subarray(0, 4).toString('ascii')).toBe(
      'RIFF',
    );

    // 2. app_launch verified receipt satisfies generic open/launch claims without tripping browser_open regex
    expect(
      detectClaimedActionsWithoutReceipt("I've opened KCalc on your screen.", [
        {
          tool: 'app_launch',
          target: 'KCalc',
          success: true,
          verified: true,
          exitCode: 0,
          pid: 12345,
          timestamp: new Date().toISOString(),
          message: 'Launched KCalc',
        },
      ]),
    ).toBeNull();
    expect(
      detectClaimedActionsWithoutReceipt("I've opened Chrome and navigated to Gmail.", []),
    ).toContain('unverified action claim');

    // 3. DesktopEnvironmentProvider strips Flatpak --file-forwarding and @@u / @@ markers
    const envProvider = new DesktopEnvironmentProvider();
    const parsedFlatpak = envProvider.parseExecLine(
      '/usr/bin/flatpak run --branch=stable --arch=x86_64 --command=gwenview --file-forwarding org.kde.gwenview @@u %U @@',
    );
    expect(parsedFlatpak.command).toBe('/usr/bin/flatpak');
    expect(parsedFlatpak.args).not.toContain('@@u');
    expect(parsedFlatpak.args).not.toContain('@@');
    expect(parsedFlatpak.args).not.toContain('--file-forwarding');

    // 4. ActionPermissionController permits allowlisted Linuxbrew bin path while blocking shells and arbitrary paths
    const permController = new ActionPermissionController(
      {
        allowedFilesystemPaths: [tempDir],
        readOnlyFilesystemPaths: [tempDir],
        forbiddenFilesystemPaths: ['/etc', '/root'],
        allowedApplications: [],
        forbiddenNetworkDomains: [],
        requireApprovalForAppLaunch: false,
      },
      { log: () => {} },
    );
    expect(
      permController.authorize({
        id: 'act-code-brew',
        taskId: 't1',
        stepIndex: 0,
        type: 'app_launch',
        payload: { appName: '/home/linuxbrew/.linuxbrew/bin/code' },
        rationale: 'Launch VS Code',
        expectedOutcome: 'VS Code starts',
        riskLevel: 'low',
        requiresExplicitApproval: false,
        createdAt: new Date().toISOString(),
      }).decision,
    ).toBe('granted');
    expect(
      permController.authorize({
        id: 'act-bash-brew',
        taskId: 't2',
        stepIndex: 0,
        type: 'app_launch',
        payload: { appName: '/home/linuxbrew/.linuxbrew/bin/bash' },
        rationale: 'Shell escape',
        expectedOutcome: 'Denied',
        riskLevel: 'critical',
        requiresExplicitApproval: false,
        createdAt: new Date().toISOString(),
      }).decision,
    ).toBe('denied');
    expect(
      permController.authorize({
        id: 'act-tmp-code',
        taskId: 't3',
        stepIndex: 0,
        type: 'app_launch',
        payload: { appName: '/tmp/code' },
        rationale: 'Untrusted bin path',
        expectedOutcome: 'Denied',
        riskLevel: 'critical',
        requiresExplicitApproval: false,
        createdAt: new Date().toISOString(),
      }).decision,
    ).toBe('denied');

    // 5. SemanticIntentService strips temporal/conversational prefixes cleanly before extracting open target
    const intentSvc = new SemanticIntentService();
    const kcalcIntent = await intentSvc.classify('Now open KCalc on my PC.');
    expect(kcalcIntent.intent).toBe('FILE_OPEN');
    expect(kcalcIntent.actionDetails?.target).toMatch(/^KCalc\b/i);
    const dolphinIntent = await intentSvc.classify('Now open Dolphin file manager on my PC.');
    expect(dolphinIntent.intent).toBe('FILE_OPEN');
    expect(dolphinIntent.actionDetails?.target).toMatch(/^Dolphin file manager\b/i);

    // 6. Node A / ApeService ignores user entity scalar metadata (trustLevel: 1) for unrelated port claims
    const { db: apeDb } = openMigratedDb(path.join(tempDir, 'ape-proof.sqlite'));
    const apeSvc = new ApeService(new ApeRepository(apeDb));
    apeSvc.worldModelEngine.observe({
      entityName: 'Proof',
      entityType: 'person',
      category: 'partner',
      properties: { role: 'user_partner', trustLevel: 1 },
      sourceProvenance: 'relationship_init',
      confidence: 1.0,
      certainty: 'verified_fact',
    });
    const subtext = apeSvc.evaluateTurnSocialSubtext({
      userMessage: 'Wait Proof, the Arletex backend server is running on port 3000 right now.',
      extraGroundTruthFacts: [
        {
          topic: 'arletex_backend_port',
          truth: 'Arletex backend server is active on port 39281',
          category: 'runtime',
        },
      ],
    });
    expect(subtext.epistemic.falseBeliefs.some((fb) => fb.topic === 'Proof')).toBe(false);
    expect(subtext.epistemic.falseBeliefs.some((fb) => fb.topic === 'arletex_backend_port')).toBe(
      true,
    );
  });
});
