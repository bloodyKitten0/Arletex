export type SignalKind =
  | 'user_message'
  | 'contradiction'
  | 'open_loop'
  | 'existential_question'
  | 'drive_collision'
  | 'perception'
  | 'memory'
  | 'emotional_tension'
  | 'tool_failure';

export interface AttentionCandidate {
  id: string;
  kind: SignalKind;
  summary: string;
  baseSalience: number;
  emotionalCharge?: number;
  habituationMultiplier?: number;
  novelty?: number;
}

export interface ScoredAttentionSignal extends AttentionCandidate {
  finalScore: number;
}

export interface SalienceBottleneckResult {
  winners: ScoredAttentionSignal[];
  peripheralBlindSpots: ScoredAttentionSignal[];
}

/**
 * Hard Attention Bottleneck: scores all competing internal and external signals and
 * promotes STRICTLY the top 2–3 winners into active working memory. Everything else
 * becomes a realistic peripheral blind spot.
 */
export function applySalienceBottleneck(
  candidates: AttentionCandidate[],
  maxWinners = 3,
): SalienceBottleneckResult {
  const cap = Math.max(1, Math.min(3, Math.floor(maxWinners)));
  const scored: ScoredAttentionSignal[] = candidates
    .filter((c) => c && c.summary && c.summary.trim().length > 0)
    .map((c) => {
      const hab =
        typeof c.habituationMultiplier === 'number'
          ? Math.max(0.15, Math.min(2.4, c.habituationMultiplier))
          : 1.0;
      const emo =
        typeof c.emotionalCharge === 'number' ? Math.max(0, Math.min(1, c.emotionalCharge)) : 0;
      const nov = typeof c.novelty === 'number' ? Math.max(0, Math.min(1, c.novelty)) : 0;
      const raw = c.baseSalience * 0.65 + emo * 0.25 + nov * 0.1;
      const finalScore = Math.round(Math.max(0, raw * hab) * 1000) / 1000;
      return {
        ...c,
        finalScore,
      };
    })
    .sort((a, b) => b.finalScore - a.finalScore);

  return {
    winners: scored.slice(0, cap),
    peripheralBlindSpots: scored.slice(cap),
  };
}
