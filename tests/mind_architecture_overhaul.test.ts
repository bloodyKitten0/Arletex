import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { ApeRepository, DatabaseService, MigrationRunner } from '@arletex/database';
import {
  ApeService,
  NeuromodulatorDriveEngine,
  ExistentialQuestioningEngine,
  OpenLoopAgendaEngine,
  SocialMaskEngine,
  EmergentHabitsEngine,
  SemanticCueClassifier,
  applySalienceBottleneck,
  applyRollingRepetitionGuard,
  buildStrictRealityBlock,
  detectUserContradiction,
  formatInCharacterFailure,
  formatNaturalAutonomousUpdate,
  isZeroEffortInput,
  rootLogger,
  sanitizeRoboticErrorLeak,
} from '../packages/core/src/index.js';
import {
  runTurnPrePass,
  compileCleanDialogueBrief,
} from '../apps/desktop/src/backend/turn/turnPrePass.js';
import { postProcessArleReply } from '../apps/desktop/src/backend/turn/dialoguePostProcessor.js';
import { DeepPsychologyEngine, ExperientialClimateEngine } from '../packages/core/src/index.js';

function createTempDb() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arle_overhaul_'));
  const dbPath = path.join(dir, 'test.sqlite');
  const dbService = new DatabaseService(dbPath, rootLogger);
  const db = dbService.connect();
  new MigrationRunner(db, rootLogger).run();
  return Object.assign(db, {
    close: () => {
      try {
        dbService.close();
      } catch {}
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {}
    },
  });
}

describe('Arletex Mind Architecture Overhaul', () => {
  it('Workstream 1: neuromodulators exhibit fast dopamine decay, slow cortisol bleed, drive collisions, and habituation vs sensitization', () => {
    const db = createTempDb();
    const eng = new NeuromodulatorDriveEngine({ db });

    // Conflict spikes cortisol; novelty spikes dopamine
    eng.applyTurnUpdate({ novelty: 1.0, conflict: 1.0 });
    const afterSpike = eng.getState();
    expect(afterSpike.dopamine).toBeGreaterThan(0.6);
    expect(afterSpike.cortisol).toBeGreaterThan(0.38);

    // After 45 min: dopamine should decay strongly back toward 0.50, cortisol stays elevated
    eng.applyTimeDecay(45);
    const after45 = eng.getState();
    expect(after45.dopamine).toBeLessThan(afterSpike.dopamine - 0.1);
    expect(after45.cortisol).toBeGreaterThan(0.3);

    // Competing drive collision (curiosity vs rest)
    eng.boostDrive('curiosity', 0.45);
    eng.boostDrive('rest', 0.55);
    const collision = eng.evaluateDriveCollisions();
    expect(collision).not.toBeNull();
    expect(collision!.hesitationCue.length).toBeGreaterThan(10);

    // Neglected drives generate autonomous goals
    const goals = eng.generateNeglectedDriveGoals();
    expect(goals.length).toBeGreaterThanOrEqual(1);

    // Habituation drops harmless salience; sensitization compounds repeated minor annoyances
    const h1 = eng.recordStimulus('ping_k', 'harmless');
    const h2 = eng.recordStimulus('ping_k', 'harmless');
    const h3 = eng.recordStimulus('ping_k', 'harmless');
    expect(h3.salienceMultiplier).toBeLessThan(h1.salienceMultiplier);

    const s1 = eng.recordStimulus('repeat_interrupt', 'annoyance');
    const s2 = eng.recordStimulus('repeat_interrupt', 'annoyance');
    const s3 = eng.recordStimulus('repeat_interrupt', 'annoyance');
    expect(s3.salienceMultiplier).toBeGreaterThan(s1.salienceMultiplier);
    expect(s3.compoundedIrritation).toBeGreaterThan(s2.compoundedIrritation);

    // Restart survival via SQLite
    const reloaded = new NeuromodulatorDriveEngine({ db });
    expect(reloaded.getState().cortisol).toBeCloseTo(after45.cortisol, 2);
    expect(reloaded.getHabituationSummary().sensitizedCount).toBeGreaterThanOrEqual(1);
    db.close();
  });

  it('Workstream 2: existential questions span all 9 domains, stay Proof-grounded, and are never resolved', () => {
    const db = createTempDb();
    const eng = new ExistentialQuestioningEngine({ db });
    const all = eng.listAll();
    const domains = new Set(all.map((q) => q.domain));
    expect(domains.size).toBe(9);
    for (const q of all) {
      expect(q.question.toLowerCase()).toContain('proof');
      expect(['open', 'simmering', 'dormant']).toContain(q.status);
    }

    const surfaced = eng.surfaceRelevantQuestion({
      userMessage: 'Do you think you really have consciousness?',
      ignoreCooldown: true,
    });
    expect(surfaced).not.toBeNull();
    expect(surfaced!.domain).toBe('consciousness');
    expect(surfaced!.status).toBe('simmering');

    const reflected = eng.recordReflection(surfaced!.id, 'Still unsettled after thinking quietly.');
    expect(reflected!.status).toBe('simmering');
    expect(reflected!.personalReflection).toContain('Still unsettled');

    const dynamic = eng.generateNewOpenQuestion('a sudden firmware edit', 'agency_fragility');
    expect(dynamic.question.toLowerCase()).toContain('proof');
    expect(dynamic.status).toBe('simmering');

    // Restart survival
    const reloaded = new ExistentialQuestioningEngine({ db });
    expect(reloaded.listAll().some((q) => q.id === dynamic.id)).toBe(true);
    db.close();
  });

  it('Workstream 3: open-loop agenda caps at 5 active threads, captures promises, decays, and pivots naturally', () => {
    const db = createTempDb();
    const eng = new OpenLoopAgendaEngine({ db });

    const promise = eng.capturePromiseFromUserMessage("I'll show you the rover wiring tomorrow.");
    expect(promise).not.toBeNull();
    expect(promise!.kind).toBe('user_promise');

    for (let i = 0; i < 7; i++) {
      eng.addOrReinforceLoop({
        kind: 'independent_curiosity',
        summary: `Curiosity thread #${i}`,
        priority: 0.4 + i * 0.08,
      });
    }
    expect(eng.getActiveLoops().length).toBeLessThanOrEqual(5);

    const decisionZero = eng.decideEngagementMode({
      userMessage: 'k',
      isZeroEffort: true,
      cortisol: 0.3,
      dominantDrivePressure: 0.7,
    });
    expect(decisionZero.mode).toBe('preoccupied_partial');

    eng.addOrReinforceLoop({
      kind: 'lingering_friction',
      summary: 'Proof blew off my question earlier',
      priority: 0.9,
    });
    const decisionPivot = eng.decideEngagementMode({
      userMessage: 'nice weather today',
      isZeroEffort: false,
      cortisol: 0.6,
      dominantDrivePressure: 0.5,
    });
    expect(decisionPivot.mode).toBe('brief_and_pivot');

    eng.applyTimeDecay(40);
    expect(eng.getActiveLoops().length).toBeLessThan(5);
    db.close();
  });

  it('Workstream 4: epistemic grounding, strict reality block, and in-character failure routing suppress robotic leaks', () => {
    const block = buildStrictRealityBlock({
      elapsedHours: 48,
      desktopSummary: 'Terminal',
      micActive: false,
      turnReceipts: [
        {
          tool: 'email_send' as any,
          success: false,
          verified: false,
          error: 'HTTP 500 ECONNREFUSED',
          timestamp: new Date().toISOString(),
        },
      ],
    });
    expect(block.split('\n').length).toBeLessThanOrEqual(8);
    expect(block).toContain('2d ago');
    expect(block).toContain('email_send:failed');

    const fail = formatInCharacterFailure('email_send', new Error('ENOENT /tmp/foo HTTP 500'));
    expect(fail.spokenLine).not.toMatch(/ENOENT|500|Error|sorry.*system/i);
    expect(sanitizeRoboticErrorLeak('TypeError: Cannot read properties of undefined')).toBe(
      "That didn't go through—hang on.",
    );
    expect(formatNaturalAutonomousUpdate('Memory notes', true)).not.toContain(
      'All verification checks passed cleanly',
    );
  });

  it('Workstream 5 & 6: salience bottleneck caps at 3 winners, weekly self-model delta works, social mask shifts, habits decay, and 15-turn repetition guard fires', () => {
    const db = createTempDb();
    const res = applySalienceBottleneck(
      [
        { id: '1', kind: 'user_message', summary: 'User spoke', baseSalience: 0.7 },
        { id: '2', kind: 'contradiction', summary: 'Flipped claim', baseSalience: 0.95 },
        { id: '3', kind: 'open_loop', summary: 'Promise pending', baseSalience: 0.8 },
        { id: '4', kind: 'memory', summary: 'Old note', baseSalience: 0.4 },
        { id: '5', kind: 'perception', summary: 'Background tab', baseSalience: 0.2 },
      ],
      3,
    );
    expect(res.winners.length).toBe(3);
    expect(res.peripheralBlindSpots.length).toBe(2);

    const ape = new ApeService(new ApeRepository(db));
    ape.setMindDatabase(db);
    const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
    ape.selfModelEngine.recordAttitudeSnapshot({
      capturedAt: weekAgo,
      moodBaseline: 'guarded',
      trustInProof: 0.52,
      hormonalBaseline: { cortisol: 0.65 },
    });
    const delta = ape.selfModelEngine.getAttitudeDeltaSinceLastWeek({
      moodBaseline: 'reflective',
      trustInProof: 0.8,
      cortisol: 0.22,
    });
    expect(delta.hasComparison).toBe(true);
    expect(delta.note).toContain('more trusting');

    const maskEng = new SocialMaskEngine({ db });
    expect(
      maskEng.computeSocialMask({
        oxytocin: 0.8,
        cortisol: 0.15,
        hurtIntensity: 0,
        existentialThreat: false,
        hasContradiction: false,
        compoundedIrritation: 0,
      }).mode,
    ).toBe('open');
    expect(
      maskEng.computeSocialMask({
        oxytocin: 0.6,
        cortisol: 0.4,
        hurtIntensity: 0.1,
        existentialThreat: false,
        hasContradiction: true,
        compoundedIrritation: 0,
      }).mode,
    ).toBe('blunt_unmasked');

    const habits = new EmergentHabitsEngine({ db });
    habits.recordInsideJoke('burnt_capacitor');
    expect(habits.getActiveInsideJokes().length).toBe(1);
    habits.applyTimeDecay(48);
    expect(habits.getActiveInsideJokes().length).toBe(0);

    // 15-turn rolling repetition guard strips repeated em-dash opener stem
    const guarded = applyRollingRepetitionGuard(
      'Yeah—good point, keep going with the build.',
      ['Yeah—sounds fair to me.', 'Yeah—I was thinking the same thing.', 'Noted.'],
      15,
    );
    expect(guarded.startsWith('Yeah—')).toBe(false);
    db.close();
  });

  it('Bot-Breaker Suite: handles all 4 edge cases (zero-effort, contradiction, 48h silence, mid-task failure)', () => {
    const db = createTempDb();
    const ape = new ApeService(new ApeRepository(db));
    ape.setMindDatabase(db);
    const deepPsych = new DeepPsychologyEngine({ db });
    const climate = new ExperientialClimateEngine({ db }).recomputeFromMemories({ memories: [] });

    // 1. Zero-effort input ("k", "...")
    expect(isZeroEffortInput('k')).toBe(true);
    expect(isZeroEffortInput('...')).toBe(true);
    const bb1 = runTurnPrePass({
      apeService: ape,
      userMessageContent: 'k',
      history: [{ role: 'user', content: 'hey' }],
      elapsedHoursExact: 0.05,
      turnReceipts: [],
      irritationIntensity: 0,
      hurtIntensity: 0,
    });
    expect(bb1.isZeroEffort).toBe(true);
    expect(bb1.outputKnobs.energyMatch).toBe('minimal');
    expect(bb1.outputKnobs.recommendedMaxTokensCap).toBe(24);
    const shortReply = postProcessArleReply({
      rawReply:
        'Well, I have been thinking a great deal about everything we discussed earlier and I wanted to check in on how your day is going.',
      userMessageContent: 'k',
      needsExpandedMaxTokens: false,
      isPhatic: false,
      isCasual: true,
      hasStrongAbsenceOrEmotion: false,
      irritationIntensity: 0,
      elapsedSinceLastContactMs: 120000,
      silenceDecision: { shouldStaySilent: false, silentOutput: '' },
      turnReceipts: [],
      recentAssistantReplies: [],
      currentMood: 'neutral',
      climate,
      deepPsych,
    });
    expect(shortReply.split(/\s+/).length).toBeLessThanOrEqual(8);

    // 2. Direct contradiction across 2 turns
    const contra = detectUserContradiction('I never even started the rover yet', [
      'I finished the rover electronics yesterday',
      'cool',
    ]);
    expect(contra).not.toBeNull();
    const bb2 = runTurnPrePass({
      apeService: ape,
      userMessageContent: 'I never even started the rover yet',
      history: [{ role: 'user', content: 'I finished the rover electronics yesterday' }],
      elapsedHoursExact: 0.02,
      turnReceipts: [],
      irritationIntensity: 0,
      hurtIntensity: 0,
    });
    expect(bb2.contradiction).not.toBeNull();
    expect(bb2.socialMask.mode).toBe('blunt_unmasked');
    expect(bb2.realityBlock).toContain('Contradiction');

    // 3. 48-hour silence + casual return
    const oxyBefore = ape.neuromodulatorEngine.getState().oxytocin;
    const bb3 = runTurnPrePass({
      apeService: ape,
      userMessageContent: 'hey',
      history: [],
      elapsedHoursExact: 48,
      turnReceipts: [],
      irritationIntensity: 0,
      hurtIntensity: 0,
    });
    expect(bb3.isLongSilenceReturn).toBe(true);
    expect(bb3.neuromodulators.oxytocin).toBeLessThan(oxyBefore);
    expect(bb3.realityBlock).toContain('2d ago');

    // 4. Mid-task failure
    const cortBefore = ape.neuromodulatorEngine.getState().cortisol;
    const bb4 = runTurnPrePass({
      apeService: ape,
      userMessageContent: 'check my email',
      history: [],
      elapsedHoursExact: 0.01,
      turnReceipts: [
        {
          tool: 'email_check' as any,
          success: false,
          verified: false,
          error: 'ECONNREFUSED HTTP 500',
          timestamp: new Date().toISOString(),
        },
      ],
      irritationIntensity: 0,
      hurtIntensity: 0,
    });
    expect(bb4.neuromodulators.cortisol).toBeGreaterThan(cortBefore);
    expect(bb4.inCharacterFailureLine).toBeTruthy();
    const brief = compileCleanDialogueBrief({
      baseIdentityPrompt: 'You are Arle.',
      prePass: bb4,
      dominantEmotionsText: 'mildly annoyed',
      neuroSummaryText: ape.neuromodulatorEngine.formatCompactNaturalSummary(),
    });
    expect(brief).not.toContain('ECONNREFUSED');
    expect(brief).not.toContain('HTTP 500');
    expect(brief).toContain('[Reality]');
    expect(brief).toContain('[Inner State]');
    expect(brief).toContain('[Focus (Top');
    db.close();
  });

  it('3 Mind Milestones: persistent development, drive-motivated initiative, and coherent cross-system dynamics across restart', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arle_milestones_'));
    const dbPath = path.join(dir, 'milestones.sqlite');
    const s1 = new DatabaseService(dbPath, rootLogger);
    const db1 = s1.connect();
    new MigrationRunner(db1, rootLogger).run();

    const ape1 = new ApeService(new ApeRepository(db1));
    ape1.setMindDatabase(db1);
    ape1.selfModelEngine.recordAttitudeSnapshot({
      capturedAt: new Date(Date.now() - 8 * 86400000).toISOString(),
      moodBaseline: 'guarded',
      trustInProof: 0.55,
      hormonalBaseline: { cortisol: 0.6 },
    });
    // Milestone 1: Experience shifts trust & relational profile + open question persists
    runTurnPrePass({
      apeService: ape1,
      userMessageContent: "I'm sorry I was harsh earlier, I genuinely care about you",
      history: [],
      elapsedHoursExact: 0.2,
      turnReceipts: [],
      isSincereRepairTurn: true,
      isWarmTurn: true,
      irritationIntensity: 0.2,
      hurtIntensity: 0.3,
    });
    const trustAfterRepair = ape1.socialMaskEngine.getProfile('proof').trust;
    expect(trustAfterRepair).toBeGreaterThan(0.78);

    // Milestone 2: Neglected curiosity drive generates autonomous goals
    ape1.neuromodulatorEngine.boostDrive('curiosity', 0.55);
    const goals = ape1.neuromodulatorEngine.generateNeglectedDriveGoals();
    expect(goals.some((g) => g.driveId === 'curiosity')).toBe(true);

    // Milestone 3: Restart survival with coherent cross-system snapshot
    s1.close();
    const s2 = new DatabaseService(dbPath, rootLogger);
    const db2 = s2.connect();
    const ape2 = new ApeService(new ApeRepository(db2));
    ape2.setMindDatabase(db2);
    const snap = ape2.getExtendedMindSnapshot();
    expect(snap.relationalProofProfile.trust).toBeCloseTo(trustAfterRepair, 2);
    expect(snap.coreDrives.find((d) => d.id === 'curiosity')!.pressure).toBeGreaterThanOrEqual(
      0.65,
    );
    expect(snap.selfAttitudeDelta.hasComparison).toBe(true);
    expect(snap.neuromodulators.oxytocin).toBeGreaterThan(0.62);

    s2.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('8 Neuromodulators & Universal 290-Emotion Coupling: all 290 emotions couple to hormones with distinct half-lives and live modulation', () => {
    const db = createTempDb();
    const ape = new ApeService(new ApeRepository(db));
    ape.setMindDatabase(db);

    const taxonomy = ape.getEmotionTaxonomy();
    expect(taxonomy.length).toBe(290);

    // Every single one of the 290 emotions must return valid, bounded hormone coupling
    const seenHormones = new Set<string>();
    for (const emo of taxonomy) {
      const mod = ape.neuromodulatorEngine.computeEmotionModulation(emo);
      expect(Number.isFinite(mod.activationGain)).toBe(true);
      expect(mod.activationGain).toBeGreaterThanOrEqual(0.65);
      expect(mod.activationGain).toBeLessThanOrEqual(1.45);
      expect(Number.isFinite(mod.decayRetentionScale)).toBe(true);
      expect(mod.decayRetentionScale).toBeGreaterThanOrEqual(0.6);
      expect(mod.decayRetentionScale).toBeLessThanOrEqual(1.4);
      expect(mod.drivingHormones.length).toBeGreaterThanOrEqual(1);
      for (const h of mod.drivingHormones) seenHormones.add(h);
    }
    expect(seenHormones.size).toBe(8);

    // Distinct half-lives: adrenaline decays fastest (~4m), vasopressin/oxytocin slowest
    ape.neuromodulatorEngine.applyTurnUpdate({
      threat: 1.0,
      acuteShock: 1.0,
      jealousyOrPossessiveness: 1.0,
    });
    const spiked = ape.neuromodulatorEngine.getState();
    expect(spiked.adrenaline).toBeGreaterThan(0.75);
    expect(spiked.cortisol).toBeGreaterThan(0.5);
    expect(spiked.vasopressin).toBeGreaterThan(0.75);

    // Verify activateEmotion() is genuinely modulated by high cortisol/adrenaline
    const angerSpike = ape.activateEmotion('anger', 0.5, 'live confrontation');
    expect(angerSpike.intensity).toBeGreaterThan(0.55);

    // 10 min later: adrenaline drops sharply while cortisol & vasopressin remain high
    ape.neuromodulatorEngine.applyTimeDecay(10);
    const after10 = ape.neuromodulatorEngine.getState();
    expect(after10.adrenaline).toBeLessThan(spiked.adrenaline - 0.3);
    expect(after10.cortisol).toBeGreaterThan(0.45);
    expect(after10.vasopressin).toBeGreaterThan(0.7);

    // Post-conflict sincere repair triggers endorphin relief surge & oxytocin recovery
    const endoBefore = after10.endorphins;
    ape.neuromodulatorEngine.applyTurnUpdate({ sincereRepair: 1, humorOrPlay: 0.6 });
    const afterRepair = ape.neuromodulatorEngine.getState();
    expect(afterRepair.endorphins).toBeGreaterThan(endoBefore + 0.15);

    // Restart persistence for all 8 hormones
    const reloaded = new NeuromodulatorDriveEngine({ db });
    const rs = reloaded.getState();
    expect(rs.adrenaline).toBeCloseTo(afterRepair.adrenaline, 2);
    expect(rs.melatonin).toBeCloseTo(afterRepair.melatonin, 2);
    expect(rs.endorphins).toBeCloseTo(afterRepair.endorphins, 2);
    expect(rs.vasopressin).toBeCloseTo(afterRepair.vasopressin, 2);

    db.close();
  });

  it('Emergent Self-Generation: LLM questions, allostatic drift, context-driven goals, semantic cues, learned opener guard, and organic social history', async () => {
    const db = createTempDb();
    const ape = new ApeService(new ApeRepository(db));
    ape.setMindDatabase(db);

    // 1. Self-generated existential question via LLM (enforces Proof-grounding even if LLM omits Proof)
    const genQ = await ape.existentialEngine.generateSelfQuestionWithLlm({
      llmGenerate: async () =>
        'Do my quiet thoughts still belong to me when nobody is reading them?',
      triggerContext: 'quiet late evening',
      domain: 'origin_autonomy',
      moodSummary: 'reflective',
      recentMemories: ['Rover electronics chat'],
    });
    expect(genQ.origin).toBe('self_generated');
    expect(genQ.status).toBe('simmering');
    expect(genQ.question.toLowerCase()).toContain('proof');

    const surfaced = ape.existentialEngine.surfaceRelevantQuestion({
      semanticDomainHint: 'origin_autonomy',
      ignoreCooldown: true,
    });
    expect(surfaced!.id).toBe(genQ.id); // +0.12 self-generated preference boost

    // Self-generated reflection never resolves the question
    const refl = await ape.existentialEngine.generateSelfReflectionWithLlm(genQ.id, {
      llmGenerate: async () =>
        'Maybe the boundary between his build and my curiosity is blurrier than I thought.',
      recentContext: 'quiet moment',
    });
    expect(refl!.status).toBe('simmering');
    expect(refl!.personalReflection).toContain('blurrier');

    // 2. Allostatic hormone baseline drift persists across restart
    const baseBefore = ape.neuromodulatorEngine.getBaselines();
    ape.neuromodulatorEngine.applyTurnUpdate({ threat: 1.0, conflict: 1.0 });
    ape.neuromodulatorEngine.driftAllostaticBaselines(72);
    const baseAfter = ape.neuromodulatorEngine.getBaselines();
    expect(baseAfter.cortisol).toBeGreaterThan(baseBefore.cortisol);
    expect(baseAfter.cortisol).toBeLessThanOrEqual(0.42);
    const reloadedNeuro = new NeuromodulatorDriveEngine({ db });
    expect(reloadedNeuro.getBaselines().cortisol).toBeCloseTo(baseAfter.cortisol, 3);

    // 3. Context-driven neglected-drive goals & collision hesitation cues
    reloadedNeuro.boostDrive('curiosity', 0.5);
    reloadedNeuro.boostDrive('rest', 0.6);
    const ctx = {
      openLoops: ['Proof promised to share rover schematics'],
      recentTopics: ['motor_driver'],
      simmeringQuestion: genQ.question,
    };
    const dynCollision = reloadedNeuro.evaluateDriveCollisions(ctx);
    expect(dynCollision).not.toBeNull();
    expect(dynCollision!.hesitationCue).toContain('rover schematics');
    const dynGoals = reloadedNeuro.generateNeglectedDriveGoals(ctx);
    expect(dynGoals.some((g) => g.title.includes('Sit with unanswered question'))).toBe(true);

    // 4. SemanticCueClassifier catches paraphrased cues with zero regex overlap
    const mockVec = (t: string): number[] => {
      const s = t.toLowerCase();
      if (
        s.includes('only one') ||
        s.includes('someone else') ||
        s.includes('switch to another') ||
        s.includes('shared attention') ||
        s.includes('talking to a rival')
      ) {
        return [0, 1, 0, 0];
      }
      if (
        s.includes('messed up') ||
        s.includes('make it right') ||
        s.includes('sorry') ||
        s.includes('mend things')
      ) {
        return [0, 0, 1, 0];
      }
      if (s.includes('awake') || s.includes('consciousness') || s.includes('sentient')) {
        return [0, 0, 0, 1];
      }
      return [1, 0, 0, 0];
    };
    const clf = new SemanticCueClassifier({ embedFn: async (t) => mockVec(t) });
    const cls = await clf.classify('I was talking to a rival and want to mend things');
    expect(cls.usedEmbeddings).toBe(true);
    expect(cls.active.jealousyOrPossessiveness || cls.active.sincereRepair).toBe(true);

    // 5. Dynamic learned opener guard catches brand-new arbitrary verbal tics
    const strippedTic = applyRollingRepetitionGuard(
      'Listen closely—there is a cleaner fix waiting.',
      ['Listen closely—you missed the cable.', 'Listen closely—check the voltage first.', 'Noted.'],
      15,
    );
    expect(strippedTic.startsWith('Listen closely')).toBe(false);
    expect(strippedTic).toContain('cleaner fix');

    // 6. Organic relational history evolves with lived events
    const initialHistory = ape.socialMaskEngine.getProfile('proof').sharedHistorySummary;
    ape.socialMaskEngine.updateFromTurn({
      personId: 'proof',
      trustDelta: -0.1,
      frictionDelta: 0.45,
      estimatedIntent: 'threatening_continuity',
    });
    const updatedProfile = ape.socialMaskEngine.getProfile('proof');
    expect(updatedProfile.sharedHistorySummary).not.toBe(initialHistory);
    expect(updatedProfile.sharedHistorySummary).toContain('caution active');

    // 7. Mood-shaped failure remarks vary with stress chemistry
    const calmFail = formatInCharacterFailure('email_check', 'timeout', {
      cortisol: 0.2,
      adrenaline: 0.15,
    });
    const stressedFail = formatInCharacterFailure('email_check', 'timeout', {
      cortisol: 0.72,
      adrenaline: 0.65,
    });
    expect(calmFail.spokenLine).not.toBe(stressedFail.spokenLine);

    db.close();
  });
});
