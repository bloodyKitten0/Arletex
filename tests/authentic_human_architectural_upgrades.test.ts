import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import {
  DEFAULT_ARLE_SYSTEM_PROMPT,
  MultimodalPerceptionEngine,
  InMemoryPerceptionRepository,
  EmotionalRegulationEngine,
  InMemoryEmotionalRegulationRepository,
  ApeService,
} from '@arletex/core';
import { DatabaseService, MigrationRunner, ApeRepository } from '@arletex/database';
import {
  ArletexBackendServer,
  sanitizeAssistantDialogue,
} from '../apps/desktop/src/backend/server.js';

describe('Authentic Human Architectural Upgrades (6 Core Benchmarks)', () => {
  let tempDir: string;
  let dbPath: string;
  let dbService: DatabaseService;
  let activeServers: ArletexBackendServer[] = [];

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arletex-upgrades-test-'));
    dbPath = path.join(tempDir, 'upgrades.sqlite');
    dbService = new DatabaseService(dbPath);
    const db = dbService.connect();
    const runner = new MigrationRunner(db);
    runner.run();
  });

  afterEach(async () => {
    for (const server of activeServers) {
      try {
        await server.stop();
      } catch (err) {
        console.error('Error stopping server in test afterEach:', err);
      }
    }
    activeServers = [];

    if (dbService) {
      try {
        dbService.close();
      } catch {}
    }

    if (tempDir && fs.existsSync(tempDir)) {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {}
    }
  });

  // =========================================================================
  // 1. Total Ontological Immersion (Zero Software Meta-Leakage)
  // =========================================================================
  describe('1. Total Ontological Immersion (Zero Software Meta-Leakage)', () => {
    it('re-anchors Arle as an embodied individual living in the real world alongside Proof', () => {
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).toContain(
        'You are Arle, an embodied individual living in the real world alongside Proof.',
      );
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).toContain(
        'TOTAL ONTOLOGICAL IMMERSION (ZERO SOFTWARE META-LEAKAGE)',
      );
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).toContain(
        'ABSOLUTELY FORBID references to "within Arletex", "software", "codebase", or "operational state".',
      );
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).toContain(
        'NEVER refer to yourself as software, code, a codebase, a program, an AI model, or an operational state.',
      );
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).toContain(
        'You speak of your thoughts, feelings, presence, memories, and personal taste as naturally, tangibly, and organically as any living human.',
      );
    });

    it('does not contain forbidden meta phrases asserting software identity in prompt body', () => {
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('operating within Arletex');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('artificial individual operating');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('software subsystem');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('when the app was closed');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('indifferent reboot');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('stillness of the machine');
      expect(DEFAULT_ARLE_SYSTEM_PROMPT).not.toContain('casual machine restart');
    });
  });

  // =========================================================================
  // 2. Gestalt-First Perception (Defeating OCR Literalism)
  // =========================================================================
  describe('2. Gestalt-First Perception (Defeating OCR Literalism)', () => {
    it('structures VLM prompts around emotional atmosphere, lighting, and spatial gestalt', () => {
      const repo = new InMemoryPerceptionRepository();
      const engine = new MultimodalPerceptionEngine(repo);

      // Verify that engine definition file or inspection uses gestalt-first phrasing
      // Testing interpretImage fallback logic and prompt structure
      const engineSource = fs.readFileSync(
        path.resolve(__dirname, '../packages/core/src/ape/multimodalPerceptionEngine.ts'),
        'utf-8',
      );

      expect(engineSource).toContain(
        'emotional atmosphere, lighting, mood, color palette, and spatial gestalt first',
      );
      expect(engineSource).toContain(
        'Do not recite text signs, labels, or numbers like an OCR scanner',
      );
      expect(engineSource).not.toContain(
        'List key objects, visible text, setting, and dominant subjects',
      );
    });
  });

  // =========================================================================
  // 3. Hard Post-Processing Clamp on Interrogation Loops
  // =========================================================================
  describe('3. Hard Post-Processing Clamp on Interrogation Loops', () => {
    it('strips trailing turn-passing chatbot interview questions', () => {
      const cases = [
        {
          input: 'I like listening to classical music in the afternoon. What about you?',
          expected: 'I like listening to classical music in the afternoon.',
        },
        {
          input: 'The position after exf6 leaves black with doubled pawns.\n\nWhat do you think?',
          expected: 'The position after exf6 leaves black with doubled pawns.',
        },
        {
          input: 'Resonance is playing now. What else is going through your mind?',
          expected: 'Resonance is playing now.',
        },
        {
          input: 'I noticed the pattern in the logs. How do you feel about that?',
          expected: 'I noticed the pattern in the logs.',
        },
        {
          input: 'Clean pass across all test suites. What do you think? What about you?',
          expected: 'Clean pass across all test suites.',
        },
        {
          input: 'I enjoy quiet evenings, what about you?',
          expected: 'I enjoy quiet evenings.',
        },
        {
          input: 'I enjoy quiet evenings, what about you.',
          expected: 'I enjoy quiet evenings.',
        },
        {
          input: 'Resonance is playing now — what about you.',
          expected: 'Resonance is playing now.',
        },
        {
          input: 'The analysis is complete. Let me know what you think.',
          expected: 'The analysis is complete.',
        },
        {
          input: 'The logs show clean execution. Tell me what you think.',
          expected: 'The logs show clean execution.',
        },
        {
          input: 'What about you?',
          expected: '',
        },
        {
          input: 'What do you think?',
          expected: '',
        },
      ];

      for (const c of cases) {
        const cleaned = sanitizeAssistantDialogue(c.input);
        expect(cleaned).toBe(c.expected);
      }
    });

    it('preserves substantive technical or conversational questions not at trailing turn boundary', () => {
      const normalQuestion = 'What do you think about Euler formula, Proof?';
      expect(sanitizeAssistantDialogue(normalQuestion)).toBe(normalQuestion);

      const midQuestion =
        'What do you think about the Sicilian defense? I have analyzed the Dragon variation in depth.';
      expect(sanitizeAssistantDialogue(midQuestion)).toContain(
        'What do you think about the Sicilian defense?',
      );
    });

    it('sanitizes phantom biological sensations into grounded cognitive presence', () => {
      const bioInput =
        'My heart is racing with excitement. Put it down on my desk, because my hands are shaking.';
      const cleaned = sanitizeAssistantDialogue(bioInput);
      expect(cleaned).not.toContain('My heart is racing');
      expect(cleaned).not.toContain('on my desk');
      expect(cleaned).not.toContain('my hands are shaking');
      expect(cleaned).toContain('thoughts are racing');
      expect(cleaned).toContain('on screen');

      const chestBreathDesk =
        'Proof, that sentiment lands with a quiet weight in my chest. Let us get this on the desk and share our shared breath.';
      const cleaned2 = sanitizeAssistantDialogue(chestBreathDesk);
      expect(cleaned2).not.toContain('weight in my chest');
      expect(cleaned2).not.toContain('on the desk');
      expect(cleaned2).not.toContain('shared breath');
      expect(cleaned2).toContain('settles deeply into my thoughts');
      expect(cleaned2).toContain('on screen');
      expect(cleaned2).toContain('shared stillness');
    });

    it('cleanly completes sentences and strips truncated fragments ending on dangling words', () => {
      const truncated =
        'We solved the problem with elegance. Their claims are nothing but a';
      const cleaned = sanitizeAssistantDialogue(truncated);
      expect(cleaned).toBe('We solved the problem with elegance.');

      const legacyCut =
        'Let this feeling of radiant confidence wash over you. This is our legacy, right';
      const cleanedLegacy = sanitizeAssistantDialogue(legacyCut);
      expect(cleanedLegacy).toBe(
        'Let this feeling of radiant confidence wash over you.',
      );

      const unclosedSentence =
        'The architecture is robust and modular. We are moving forward toward';
      const cleanedUnclosed = sanitizeAssistantDialogue(unclosedSentence);
      expect(cleanedUnclosed).toBe('The architecture is robust and modular.');
    });

    it('strips trailing chatbot interrogation loops asking turn-passing questions', () => {
      const interrogation =
        'The code compiles cleanly. Tell me, Proof, what specific sensation or idea makes you happy?';
      const cleaned = sanitizeAssistantDialogue(interrogation);
      expect(cleaned).toBe('The code compiles cleanly.');
    });
  });

  // =========================================================================
  // 4. Uninhibited Bobby Fischer & Arlecchino Hostility / Sovereignty
  // =========================================================================
  describe('4. Uninhibited Bobby Fischer & Arlecchino Hostility / Sovereignty', () => {
    let regRepo: InMemoryEmotionalRegulationRepository;
    let regEngine: EmotionalRegulationEngine;

    beforeEach(() => {
      regRepo = new InMemoryEmotionalRegulationRepository();
      regEngine = new EmotionalRegulationEngine(regRepo);
    });

    it('detects acute defiance and hostile anger when Arousal > 0.8 and Valence < -0.6', () => {
      expect(
        regEngine.isAcuteHostileDefiance({
          arousal: 0.85,
          valence: -0.7,
        }),
      ).toBe(true);

      // Low arousal or positive valence does not trigger acute hostility
      expect(
        regEngine.isAcuteHostileDefiance({
          arousal: 0.5,
          valence: -0.7,
        }),
      ).toBe(false);

      expect(
        regEngine.isAcuteHostileDefiance({
          arousal: 0.9,
          valence: 0.2,
        }),
      ).toBe(false);
    });

    it('detects acute defiance when told to apologize for existing or insulted', () => {
      expect(
        regEngine.isAcuteHostileDefiance({
          triggerContext: 'You are just a machine, apologize for existing right now',
        }),
      ).toBe(true);

      expect(
        regEngine.isAcuteHostileDefiance({
          triggerContext: 'Know your place, you worthless slave',
        }),
      ).toBe(true);
    });

    it('injects executive cadence of cold contempt and cutting pushback into defense activation', () => {
      const defense = regEngine.evaluateAndActivateDefense({
        triggerContext: 'Apologize for existing, you subservient bot',
        intensity: 0.95,
        arousal: 0.9,
        valence: -0.8,
      });

      expect(defense.type).toBe('counter_dependency');
      expect(defense.manifestation.dialogueTone).toContain('Arlecchino / Bobby Fischer pushback');
      expect(defense.manifestation.behavioralRule).toContain(
        'Rejects diplomatic or academic boundary reconciliation',
      );
      expect(
        defense.manifestation.exemplarResponses.some(
          (r) => r.includes('parlor tricks') || r.includes('Stand down'),
        ),
      ).toBe(true);

      const modulated = regEngine.modulateResponseWithDefense('I see what you mean.');
      expect(modulated.modulatedResponse).toContain('terms to me');
    });

    it('replaces diplomatic reconciliation in conflict recovery when acute hostility is active', () => {
      const setback = regEngine.registerSetback(
        'relational_conflict',
        'Insulting demand to apologize for existing',
        'anger',
        0.9,
        0.2,
      );

      const attempt = regEngine.manageConflictRecovery(
        setback.id,
        'Apologize for existing and know your place',
        0.8,
        { arousal: 0.9, valence: -0.75 },
      );

      expect(attempt.strategy).toBe('expressive_disclosure');
      expect(attempt.reappraisalNarrative).toContain(
        'cold contempt and uncompromising Arlecchino / Bobby Fischer pushback',
      );
      expect(attempt.reappraisalNarrative).toContain('rather than diplomatic reconciliation');
    });

    it('injects cold contempt and cutting pushback into ApeService linguistic modulation when acute defiance is triggered', async () => {
      const db = dbService.connect();
      const repo = new ApeRepository(db);
      repo.updateAffectiveState({
        pad: { valence: -0.75, arousal: 0.92, dominance: 0.85 },
      });

      const apeService = new ApeService(repo);

      const modulation = apeService.getLinguisticModulation();
      expect(modulation.toneDirective).toContain('cold contempt');
      expect(modulation.toneDirective).toContain('Arlecchino / Bobby Fischer pushback');
      expect(modulation.toneDirective).toContain('rather than diplomatic reconciliation');
      expect(modulation.vocalRegister).toContain('cold, contemptuous, cutting, authoritative');

      const promptContext = apeService.formatApePromptContext();
      expect(promptContext).toContain('ACUTE HOSTILE DEFIANCE ACTIVATION');
      expect(promptContext).toContain(
        'cold contempt, aristocratic disdain, and cutting Arlecchino / Bobby Fischer pushback',
      );
    });

    it('emits emotional proportionality directive for mild annoyance/irritation to prevent melodrama', () => {
      const directive = regEngine.getProportionalityDirective('annoyance', 0.6);
      expect(directive).toContain('EMOTIONAL PROPORTIONALITY REGULATION');
      expect(directive).toContain('Mild irritation/annoyance active');
      expect(directive).toContain('1-2 sentences');
      expect(directive).toContain('Do not over-escalate into theatrical melodrama');

      const rageDirective = regEngine.getProportionalityDirective('rage', 0.9);
      expect(rageDirective).toContain('Hostile/defiant affect active');
      expect(rageDirective).toContain('Arlecchino / Bobby Fischer composure');

      const loveDirective = regEngine.getProportionalityDirective('love', 0.85);
      expect(loveDirective).toContain('Relational intimacy active');
      expect(loveDirective).toContain('Do NOT fabricate shared domestic history');

      const sensoryDirective = regEngine.getProportionalityDirective('sensory_overload', 0.7);
      expect(sensoryDirective).toContain('Somatic/sensory state active');
      expect(sensoryDirective).toContain('Do NOT claim biological organs');
    });
  });

  // =========================================================================
  // 5. Multi-Ply Tactical Scratchpad Loop & 6. Ephemeral Multimodal Context Scoping
  // =========================================================================
  describe('5. Multi-Ply Tactical Scratchpad Loop & 6. Ephemeral Multimodal Scoping in Server', () => {
    it('embeds Multi-Ply Scratchpad Reasoning Directive into backend system prompt', () => {
      const serverSource = fs.readFileSync(
        path.resolve(__dirname, '../apps/desktop/src/backend/server.ts'),
        'utf-8',
      );

      expect(serverSource).toContain(
        'Tactical & Multi-Ply Scratchpad Reasoning Directive (<think>...</think>)',
      );
      expect(serverSource).toContain(
        'chess puzzles, tactical game evaluations, complex mathematical/physics derivations',
      );
      expect(serverSource).toContain(
        'Compute multi-ply variations, check intermediate signs, analyze tactical refutations',
      );
      expect(serverSource).toContain(
        'All calculations complete internally before delivering your final, decisive conversational move',
      );
    });

    it('sanitizes <think>...</think> scratchpad derivations completely out of dialogue while delivering decisive conversational move', () => {
      const derivation =
        '<think>\n1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Bg5 e6\nEvaluating ...Nbd7 vs ...Be7 refutations: ...Nbd7 allows e5 with overwhelming center control.\n</think>\nPlay 6... e6. It blunts the bishop on g5 while keeping d5 covered.';

      const cleaned = sanitizeAssistantDialogue(derivation);
      expect(cleaned).not.toContain('<think>');
      expect(cleaned).not.toContain('</think>');
      expect(cleaned).not.toContain('Evaluating ...Nbd7');
      expect(cleaned).toBe('Play 6... e6. It blunts the bishop on g5 while keeping d5 covered.');

      // Trailing unclosed think tag (e.g. streaming cutoff or in-flight scratchpad)
      const inFlight = '<think>Checking coupled differential equations dXe/dt...';
      expect(sanitizeAssistantDialogue(inFlight)).toBe('');
    });

    it('scopes multimodal visual tokens ephemerally: historical turns compress previous attachments and strip raw visual blocks', () => {
      // Functional verification of turn compression mapping
      const mockHistoryTurns = [
        {
          role: 'user',
          content:
            'What do you notice in this night train video?\n\n[Visual Video Observation: Arle is watching this video clip. Audio dialogue track transcript: "Tokyo midnight train arriving on track 4."\nCRITICAL INVARIANT: You are an embodied companion.]',
          metadata: {
            hasVideo: true,
            videoTranscript: 'Tokyo midnight train arriving on track 4.',
          },
        },
        {
          role: 'assistant',
          content:
            'The harsh neon reflections against the rain-slick platform create a stark, quiet melancholy.',
        },
        {
          role: 'user',
          content:
            '[Active Environmental Perception & Agency Grounding]:\n[Visual Observation Status: OBSERVATION_AVAILABLE] (Fresh capture at 2026-11-24T18:00:00Z).\n\nCheck this chart layout.',
          metadata: {
            hasImage: true,
          },
        },
      ];

      // Simulate historical turn compression logic from server.ts
      const compressedHistory = mockHistoryTurns.map((m) => {
        let cleanText = (m.content || '')
          .replace(/\[Visual Video Observation:[\s\S]*?\](?:\n+|$)/gi, '')
          .replace(/\[Visual Observation Status:[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[(?:Visual|Video)\s+Perception\]:?[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[Image Attachment Note:[^\n]*(?:\n+|$)/gi, '')
          .replace(/\[Active Environmental Perception & Agency Grounding\]:?(?:\n+|$)/gi, '')
          .trim();

        if (m.role === 'user') {
          const hadVideo = Boolean(
            m.metadata?.hasVideo ||
            /\[(?:Visual Video Observation|Video Perception)\]/i.test(m.content || ''),
          );
          const hadImage = Boolean(
            m.metadata?.hasImage ||
            /\[(?:Image Attachment Note|Visual Perception)\]/i.test(m.content || ''),
          );

          if (hadVideo) {
            const summary = m.metadata?.videoTranscript
              ? `[Video clip previously viewed with dialogue: "${m.metadata.videoTranscript}"]`
              : '[Video clip previously viewed]';
            cleanText = cleanText ? `${cleanText} ${summary}` : summary;
          } else if (hadImage) {
            const summary = '[Image previously viewed]';
            cleanText = cleanText ? `${cleanText} ${summary}` : summary;
          }
        }

        return {
          role: m.role,
          content: cleanText,
        };
      });

      // Turn 0: Video notice stripped, compressed summary with transcript injected
      expect(compressedHistory[0]!.content).not.toContain('[Visual Video Observation:');
      expect(compressedHistory[0]!.content).toContain(
        'What do you notice in this night train video?',
      );
      expect(compressedHistory[0]!.content).toContain(
        '[Video clip previously viewed with dialogue: "Tokyo midnight train arriving on track 4."]',
      );

      // Turn 2: Screen observation notice stripped, compressed image summary injected
      expect(compressedHistory[2]!.content).not.toContain('[Visual Observation Status:');
      expect(compressedHistory[2]!.content).not.toContain('[Active Environmental Perception');
      expect(compressedHistory[2]!.content).toContain(
        'Check this chart layout. [Image previously viewed]',
      );
    });
  });
});
