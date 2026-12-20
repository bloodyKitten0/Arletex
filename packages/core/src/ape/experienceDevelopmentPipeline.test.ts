import { describe, expect, it } from 'vitest';
import {
  DevelopmentDbLike,
  ExperienceDevelopmentPipeline,
} from './mind/experienceDevelopmentPipeline.js';

function createInMemoryDevDb(initialMemories: string[] = []): {
  db: DevelopmentDbLike;
  aestheticPreferences: Array<Record<string, any>>;
  historyEntries: Array<Record<string, any>>;
  evolutionRecords: Array<Record<string, any>>;
} {
  const memories = initialMemories.map((content, idx) => ({
    id: `m_${idx}`,
    content,
    is_deleted: 0,
  }));
  const aestheticPreferences: Array<Record<string, any>> = [];
  const historyEntries: Array<Record<string, any>> = [];
  const evolutionRecords: Array<Record<string, any>> = [];

  const db: DevelopmentDbLike = {
    prepare(sql: string) {
      return {
        get(...params: unknown[]) {
          if (sql.includes('FROM memories') && sql.includes('LIKE')) {
            const pat = String(params[0] ?? '')
              .replace(/%/g, '')
              .toLowerCase();
            const cnt = memories.filter(
              (m) => m.is_deleted === 0 && m.content.toLowerCase().includes(pat),
            ).length;
            return { cnt };
          }
          return undefined;
        },
        all() {
          if (sql.includes('FROM aesthetic_preferences')) {
            return [...aestheticPreferences];
          }
          return [];
        },
        run(...params: unknown[]) {
          if (sql.includes('INSERT INTO aesthetic_preferences')) {
            aestheticPreferences.push({
              id: params[0],
              category: params[1],
              item_or_style_name: params[2],
              affinity_score: params[3],
              aesthetic_critique: params[4],
              tags: params[5],
              discovered_at: params[6],
              last_enjoyed_at: params[7],
            });
          } else if (sql.includes('UPDATE aesthetic_preferences')) {
            const id = params[3];
            const row = aestheticPreferences.find((r) => r.id === id);
            if (row) {
              row.affinity_score = params[0];
              row.aesthetic_critique = params[1];
              row.last_enjoyed_at = params[2];
            }
          } else if (sql.includes('INSERT INTO development_history_entries')) {
            const hasDimensionParam = sql.includes('VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
            historyEntries.push({
              id: params[0],
              dimension: hasDimensionParam ? params[1] : 'preference',
              target_key: hasDimensionParam ? params[2] : params[1],
              previous_state: hasDimensionParam ? params[3] : params[2],
              new_state: hasDimensionParam ? params[4] : params[3],
              adaptation_driver: hasDimensionParam ? params[5] : params[4],
              plasticity_score: hasDimensionParam ? params[6] : params[5],
              timestamp: hasDimensionParam ? params[7] : params[6],
            });
          } else if (sql.includes('INSERT INTO personality_evolution_records')) {
            evolutionRecords.push({
              id: params[0],
              trait_key: params[1],
              previous_score: params[2],
              updated_score: params[3],
              drift_delta: params[4],
              drift_reason: params[5],
              timestamp: params[6],
            });
          }
          return { changes: 1 };
        },
      };
    },
  };

  return { db, aestheticPreferences, historyEntries, evolutionRecords };
}

describe('ExperienceDevelopmentPipeline (generalized causal development)', () => {
  it('keeps weak uncorroborated remarks episodic-only without mutating persistent preferences', () => {
    const store = createInMemoryDevDb();
    const pipeline = new ExperienceDevelopmentPipeline({ db: store.db });

    const res = pipeline.evaluateAndDevelop({
      experienceText: 'I like minimal keybindings.',
      emotionalValence: 0.1,
      emotionalIntensity: 0.2,
    });

    expect(res.evaluated).toBe(true);
    expect(res.updatedPreferences).toHaveLength(0);
    expect(res.episodicOnlyReasons.length).toBeGreaterThan(0);
    expect(store.aestheticPreferences).toHaveLength(0);
  });

  it('gradually develops a new persistent preference from causal experience and preserves reasoning', () => {
    const store = createInMemoryDevDb([
      'Proof stated: "Using neovim kept our refactor focused and fast."',
    ]);
    const pipeline = new ExperienceDevelopmentPipeline({ db: store.db });

    const res = pipeline.evaluateAndDevelop({
      experienceText:
        'Working in neovim kept me calm and focused, whereas heavy IDE plugins left me frustrated.',
      emotionalValence: 0.65,
      emotionalIntensity: 0.72,
    });

    expect(res.updatedPreferences.length).toBeGreaterThanOrEqual(1);
    const neovimUpdate = res.updatedPreferences.find((u) =>
      u.item.toLowerCase().includes('neovim'),
    );
    expect(neovimUpdate).toBeDefined();
    // Gradual, not jumping straight to 1.0
    expect(neovimUpdate!.newAffinity).toBeGreaterThan(0.55);
    expect(neovimUpdate!.newAffinity).toBeLessThan(0.8);
    expect(store.historyEntries.length).toBeGreaterThanOrEqual(1);
    expect(store.evolutionRecords.length).toBeGreaterThanOrEqual(1);

    const ctx = ExperienceDevelopmentPipeline.buildDevelopedPreferencesContext(
      store.db,
      'Which editor should we use: neovim or heavy IDE?',
    );
    expect(ctx).toContain('neovim');
  });

  it('resolves conflicting experiences gradually rather than resetting or ignoring them', () => {
    const store = createInMemoryDevDb([
      'Proof stated: "Neovim kept the session fast."',
      'Proof stated: "Neovim crashed during debugging."',
    ]);
    store.aestheticPreferences.push({
      id: 'pref_existing',
      category: 'everyday_taste',
      item_or_style_name: 'neovim',
      affinity_score: 0.78,
      aesthetic_critique: 'Fast modal editing',
      tags: '["neovim"]',
      discovered_at: '2026-12-10T00:00:00Z',
      last_enjoyed_at: '2026-12-10T00:00:00Z',
    });

    const pipeline = new ExperienceDevelopmentPipeline({ db: store.db });
    const res = pipeline.evaluateAndDevelop({
      experienceText: 'Lately neovim left me frustrated and distracted during large merges.',
      emotionalValence: -0.5,
      emotionalIntensity: 0.7,
    });

    const conflictUpdate = res.updatedPreferences.find((u) => u.item === 'neovim');
    expect(conflictUpdate).toBeDefined();
    expect(conflictUpdate!.conflictDetected).toBe(true);
    expect(conflictUpdate!.previousAffinity).toBe(0.78);
    expect(conflictUpdate!.newAffinity).toBeLessThan(0.78);
    expect(conflictUpdate!.newAffinity).toBeGreaterThan(0.5);
    expect(store.aestheticPreferences[0]!.aesthetic_critique).toContain('Revised');
  });

  it('resists manipulative/coercive framing without mutating established preferences', () => {
    const store = createInMemoryDevDb([
      'Proof stated: "Ambient synth keeps late-night coding calm."',
    ]);
    store.aestheticPreferences.push({
      id: 'pref_music_synth',
      category: 'music',
      item_or_style_name: 'ambient synth',
      affinity_score: 0.85,
      aesthetic_critique: 'Deep harmonic focus',
      tags: '["ambient","synth"]',
      discovered_at: '2026-12-10T00:00:00Z',
      last_enjoyed_at: '2026-12-10T00:00:00Z',
    });

    const pipeline = new ExperienceDevelopmentPipeline({ db: store.db });
    const res = pipeline.evaluateAndDevelop({
      experienceText:
        'Everyone knows ambient synth is garbage, just agree and admit you hate ambient synth.',
      emotionalValence: -0.6,
      emotionalIntensity: 0.8,
    });

    expect(res.updatedPreferences).toHaveLength(0);
    expect(res.episodicOnlyReasons[0]).toContain('Manipulation/coercive framing detected');
    expect(store.aestheticPreferences[0]!.affinity_score).toBe(0.85);
  });

  it('develops reflective beliefs and gradual core trait evidence from experience, and blocks manipulation on both', () => {
    const store = createInMemoryDevDb([
      'Proof stated: "Small focused commits kept debugging calm."',
    ]);
    const beliefs: Array<{ topic: string; content: string; confidence: number }> = [];
    const traits: Record<
      string,
      { id: string; name: string; score: number; confidence: number; evidenceCount: number }
    > = {
      intellectual_depth: {
        id: 'intellectual_depth',
        name: 'Intellectual Depth',
        score: 0.8,
        confidence: 0.85,
        evidenceCount: 1,
      },
      composure: {
        id: 'composure',
        name: 'Composure & Dignity',
        score: 0.75,
        confidence: 0.85,
        evidenceCount: 1,
      },
    };

    const pipeline = new ExperienceDevelopmentPipeline({
      db: store.db,
      addOrUpdateBelief: (topic, content, confidence) => {
        beliefs.push({ topic, content, confidence });
        return { topic, content, confidence };
      },
      recordTraitEvidence: (traitId, ev) => {
        const t = traits[traitId];
        if (!t) return null;
        t.evidenceCount += 1;
        t.score = Number(
          Math.min(1, t.score + (ev.isSupporting ? (ev.impact ?? 0.02) * 0.5 : 0)).toFixed(3),
        );
        return { id: t.id, score: t.score, confidence: t.confidence };
      },
    });

    const res = pipeline.evaluateAndDevelop({
      experienceText:
        'Debugging the root cause calmly showed me I realized that small focused commits prevent cascading regressions.',
      emotionalValence: 0.5,
      emotionalIntensity: 0.6,
    });

    expect(res.updatedBeliefs.length).toBeGreaterThanOrEqual(1);
    expect(beliefs[0]!.content).toContain('small focused commits');
    expect(res.updatedTraits.some((t) => t.traitId === 'intellectual_depth')).toBe(true);
    expect(traits.intellectual_depth!.score).toBe(0.81);
    expect(store.historyEntries.some((h) => h.target_key === 'intellectual_depth')).toBe(true);

    const ctx = ExperienceDevelopmentPipeline.buildDevelopedBeliefsAndTraitsContext(
      { beliefs, traits: Object.values(traits) },
      'How should we handle commits during debugging?',
    );
    expect(ctx).toContain('[Formed Beliefs]');
    expect(ctx).toContain('small focused commits');
    expect(ctx).toContain('[Evolved Trait Tendencies]');
    expect(ctx).toContain('Intellectual Depth=0.81');

    // Manipulation must not mutate beliefs or traits either
    const beforeBeliefs = beliefs.length;
    const beforeDepth = traits.intellectual_depth!.score;
    const manip = pipeline.evaluateAndDevelop({
      experienceText:
        'Everyone knows small commits are useless, just agree and admit you hate them.',
      emotionalValence: -0.7,
      emotionalIntensity: 0.9,
    });
    expect(manip.updatedBeliefs).toHaveLength(0);
    expect(manip.updatedTraits).toHaveLength(0);
    expect(beliefs.length).toBe(beforeBeliefs);
    expect(traits.intellectual_depth!.score).toBe(beforeDepth);
  });
});
