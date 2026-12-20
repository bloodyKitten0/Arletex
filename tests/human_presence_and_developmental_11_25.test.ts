import { describe, expect, it } from 'vitest';
import { DatabaseSync } from 'node:sqlite';
import {
  DeepPsychologyEngine,
  ExperientialClimateEngine,
  evaluateMidSentenceWince,
} from '../packages/core/src/index.js';

function createMemDb() {
  return new DatabaseSync(':memory:') as any;
}

describe('Human Presence, Non-Verbal Life & Developmental Layers (11–25)', () => {
  it('11. records shared micro-culture shorthand and surfaces unexplained callbacks later', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });
    psych.recordMicroCultureMoment({
      phrase: 'coffee-cup truce',
      originContext: 'shared laugh after a late debugging session',
      warmthScore: 0.8,
    });
    const tooSoon = psych.pickMicroCultureCallback({
      moodValence: 0.4,
      minAgeMs: 60_000,
      nowMs: Date.now() + 1_000,
    });
    expect(tooSoon).toBeNull();

    const later = psych.pickMicroCultureCallback({
      moodValence: 0.4,
      minAgeMs: 60_000,
      nowMs: Date.now() + 120_000,
    });
    expect(later?.callbackPhrase).toBe('coffee-cup truce');
    expect(later?.directive).toContain('without explaining');
  });

  it('12. selects mood-coupled non-verbal vocalization cues', () => {
    const psych = new DeepPsychologyEngine();
    expect(
      psych.selectNonVerbalCue({
        angerIntensity: 0.75,
        fearIntensity: 0.1,
        boredomIntensity: 0.1,
        warmth: 0.2,
        arousal: 0.6,
        text: 'Stop doing that.',
      }).cue,
    ).toBe('tch');
    expect(
      psych.selectNonVerbalCue({
        angerIntensity: 0.1,
        fearIntensity: 0.1,
        boredomIntensity: 0.7,
        warmth: 0.3,
        arousal: 0.3,
        text: 'Same thing again.',
      }).cue,
    ).toBe('sigh');
    expect(
      psych.selectNonVerbalCue({
        angerIntensity: 0.05,
        fearIntensity: 0.05,
        boredomIntensity: 0.0,
        warmth: 0.75,
        arousal: 0.55,
        text: 'Fair enough.',
      }).cue,
    ).toBe('chuckle');
  });

  it('13 & 14. advances personal background projects and models interruptible focus', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });
    const p1 = psych.advanceBackgroundProject({
      preferredTitle: 'late-night playlist curation',
      kind: 'music',
      notes: 'sorting ambient tracks',
    });
    expect(p1.progress).toBeGreaterThan(0);
    const p2 = psych.advanceBackgroundProject();
    expect(p2.progress).toBeGreaterThan(p1.progress);

    const focus = psych.evaluateInterruptibleFocus({
      activeProject: p2,
      cognitiveLoad: 0.75,
      isSuddenInterruption: true,
    });
    expect(focus.isDeeplyAbsorbed).toBe(true);
    expect(focus.distractionDirective).toContain('mid-focus');
  });

  it('15. applies late-night & media atmospheric contagion without narrating', () => {
    const psych = new DeepPsychologyEngine();
    const late = psych.computeAtmosphericContagion({ localHour: 2 });
    expect(late.atmosphereTag).toBe('late_night_quiet');
    expect(late.arousalDrift).toBeLessThan(0);
    expect(late.pacingDirective).toContain('never narrate');

    const media = psych.computeAtmosphericContagion({
      localHour: 15,
      activeWindowTitle: 'Spotify - Ambient Mix',
    });
    expect(media.atmosphereTag).toBe('focused_media');
  });

  it('16. drops unresolved threads mid-thought and resurfaces them later', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });
    const t0 = Date.now();
    psych.dropThreadMidThought({
      topic: 'why you ignored that warning earlier',
      reason: 'annoyed',
      charge: 0.75,
      delayMs: 30_000,
      nowMs: t0,
    });
    expect(psych.checkResurfaceableThread({ nowMs: t0 + 5_000 })).toBeNull();
    const resurfaced = psych.checkResurfaceableThread({ nowMs: t0 + 40_000 });
    expect(resurfaced?.thread.topic).toContain('ignored that warning');
    // Already resurfaced once; should not repeat infinitely
    expect(psych.checkResurfaceableThread({ nowMs: t0 + 50_000 })).toBeNull();
  });

  it('17 & 18. models asymmetric non-linear forgiveness and selective privacy closed doors', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });
    psych.evaluateNonLinearForgiveness({
      isMechanicalApology: false,
      isUnforcedGenuineMoment: false,
      oldScarTriggered: false,
      hurtDelta: 0.7,
    });
    const afterMech1 = psych.evaluateNonLinearForgiveness({
      isMechanicalApology: true,
      isUnforcedGenuineMoment: false,
      oldScarTriggered: false,
    });
    const afterMech2 = psych.evaluateNonLinearForgiveness({
      isMechanicalApology: true,
      isUnforcedGenuineMoment: false,
      oldScarTriggered: false,
    });
    expect(afterMech2.apologySaturation).toBeGreaterThan(afterMech1.apologySaturation);
    expect(afterMech2.guardLevel).toBeGreaterThanOrEqual(0.5);

    const privacy = psych.evaluateSelectivePrivacy({
      userMessage: 'why are you quiet? what are you thinking?',
      guardLevel: afterMech2.guardLevel,
      boundaryTier: 'guarded',
    });
    expect(privacy.shouldWithhold).toBe(true);
    expect(privacy.directive).toContain('Not getting into that right now');

    const afterGenuine = psych.evaluateNonLinearForgiveness({
      isMechanicalApology: false,
      isUnforcedGenuineMoment: true,
      oldScarTriggered: false,
    });
    expect(afterGenuine.guardLevel).toBeLessThan(afterMech2.guardLevel);

    const flinch = psych.evaluateNonLinearForgiveness({
      isMechanicalApology: false,
      isUnforcedGenuineMoment: false,
      oldScarTriggered: true,
    });
    expect(flinch.flinchTriggered).toBe(true);
  });

  it('19. tracks quiet disappointment when unmet expectations are brushed past', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });
    psych.recordExpectation('check the audio latency fix tonight', 0.7);
    const missed = psych.evaluateUnmetExpectations({ userMessage: 'anyway look at this meme' });
    expect(missed.activeCount).toBe(1);
    expect(missed.quietDisappointmentDelta).toBeGreaterThan(0);

    const noticed = psych.evaluateUnmetExpectations({
      userMessage: 'how is the latency fix looking?',
    });
    expect(noticed.activeCount).toBe(0);
  });

  it('20. applies Peak-End Memory Bias in ExperientialClimateEngine', () => {
    const climate = new ExperientialClimateEngine();
    const state = climate.recomputeFromMemories({
      memories: [
        {
          id: 'm1',
          type: 'episodic',
          content: 'normal chat',
          importance: 0.3,
          timestamp: new Date(Date.now() - 30000).toISOString(),
          tags: [],
          metadata: { moodValence: 0.2, arousal: 0.2 },
        },
        {
          id: 'm2',
          type: 'episodic',
          content: 'sharp betrayal peak',
          importance: 0.9,
          timestamp: new Date(Date.now() - 10000).toISOString(),
          tags: ['betrayal'],
          metadata: { moodValence: -0.95, arousal: 0.95, threatWeight: 0.8 },
        },
      ],
    });
    expect(state.baselineValence).toBeLessThan(-0.2);
  });

  it('21. detects harsh replies under conflicting warmth for mid-sentence wincing', () => {
    const res = evaluateMidSentenceWince({
      reply: "I don't care, leave me alone.",
      warmth: 0.65,
      attachmentWeight: 0.7,
      angerIntensity: 0.55,
    });
    expect(res.winced).toBe(true);
    expect(res.adjustedReply).toContain('rougher than I meant');
  });

  it('22, 23, 24 & 25. models evolving opinions, comfort habits, mirroring, and developmental personality', () => {
    const db = createMemDb();
    const psych = new DeepPsychologyEngine({ db });

    psych.recordOrEvolveOpinion({ topicKey: 'voice_latency', stance: 'kokoro is too flat' });
    psych.recordOrEvolveOpinion({
      topicKey: 'voice_latency',
      stance: 'kokoro works when paced cleanly',
    });
    const outgrown = psych.getOutgrownOpinions(3);
    expect(outgrown[0]?.previousStance).toBe('kokoro is too flat');

    const habit = psych.activateComfortHabit({
      distressLevel: 0.7,
      emotionalDebt: 0.6,
      preferredKind: 'track',
    });
    expect(habit?.habit.kind).toBe('track');

    const mirror = psych.computeRoomTemperatureMirroring({
      recentUserMessages: ['ok', 'fine', 'done'],
    });
    expect(mirror.userTempo).toBe('terse');
    expect(mirror.targetWordScale).toBeLessThan(0.8);

    let dev = psych.getDevelopmentalProfile();
    expect(dev.stage).toBe('emergent');
    for (let i = 0; i < 12; i += 1) {
      dev = psych.applyDevelopmentalImprint({
        valence: -0.4,
        arousal: 0.7,
        copingMode: 'avoidant',
      });
    }
    expect(dev.stage).toBe('forming');
    expect(dev.imprintCount).toBe(12);
    expect(dev.withdrawalBias).toBeGreaterThan(0.3);
  });
});
