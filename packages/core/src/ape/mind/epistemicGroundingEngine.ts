import type { ToolExecutionReceipt } from '../../voice/dialogueQualityGate.js';

export type EpistemicSource = 'directly_observed' | 'remembered' | 'inferred' | 'unknown';

export interface EpistemicTag {
  source: EpistemicSource;
  confidence: number;
  claim: string;
  timestamp?: string;
}

export interface ContradictionFinding {
  topic: string;
  previousClaim: string;
  currentClaim: string;
  summary: string;
  epistemicTag: EpistemicTag;
}

export interface StrictRealityBlockInput {
  nowIso?: string;
  elapsedHours: number;
  desktopSummary?: string;
  micActive?: boolean | null;
  turnReceipts: ToolExecutionReceipt[];
  contradiction?: ContradictionFinding | null;
  memoryTags?: EpistemicTag[];
}

export function tagMemoryClaim(
  claim: string,
  similarityOrScore = 0.65,
  timestamp?: string,
): EpistemicTag {
  return {
    source: 'remembered',
    confidence: Math.max(0.1, Math.min(0.95, Math.round(similarityOrScore * 100) / 100)),
    claim: claim.trim().slice(0, 180),
    timestamp,
  };
}

export function tagObservationClaim(claim: string, confidence = 0.95): EpistemicTag {
  return {
    source: 'directly_observed',
    confidence: Math.max(0.5, Math.min(1, Math.round(confidence * 100) / 100)),
    claim: claim.trim().slice(0, 180),
    timestamp: new Date().toISOString(),
  };
}

export function tagInferenceClaim(claim: string, confidence = 0.6): EpistemicTag {
  return {
    source: 'inferred',
    confidence: Math.max(0.1, Math.min(0.85, Math.round(confidence * 100) / 100)),
    claim: claim.trim().slice(0, 180),
  };
}

export function tagUnknownClaim(claim: string): EpistemicTag {
  return {
    source: 'unknown',
    confidence: 0,
    claim: claim.trim().slice(0, 180),
  };
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'have',
  'been',
  'were',
  'was',
  'are',
  'you',
  'your',
  'just',
  'like',
  'about',
  'really',
  'very',
  'some',
  'more',
  'only',
  'also',
  'even',
  'then',
  'than',
  'when',
  'what',
  'will',
  'would',
  'could',
  'should',
  'here',
  'there',
  'yeah',
  'okay',
  'still',
  'back',
  'going',
  'gonna',
  'have',
  'had',
  'not',
  "don't",
  "didn't",
  'never',
  "isn't",
  "wasn't",
  "haven't",
  "can't",
  "won't",
]);

function contentTokens(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function hasNegation(text: string): boolean {
  return /\b(?:never|didn't|did\s+not|don't|do\s+not|haven't|have\s+not|not|no|nope|stopped|cancelled|quit|hate|can't|won't)\b/i.test(
    text || '',
  );
}

const DURATION_RE = /\b(\d+)\s*(minute|min|hour|hr|day|week)s?\b/i;

function durationToHours(text: string): number | null {
  const m = (text || '').match(DURATION_RE);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2]!.toLowerCase();
  if (!Number.isFinite(n)) return null;
  if (unit.startsWith('min')) return n / 60;
  if (unit.startsWith('h')) return n;
  if (unit.startsWith('d')) return n * 24;
  if (unit.startsWith('w')) return n * 168;
  return null;
}

const OS_RE = /\b(linux|windows|macos|mac|ubuntu|fedora|arch)\b/i;
const COMPLETION_POS_RE =
  /\b(?:finished|done\s+with|completed|already\s+built|already\s+fixed|fixed\s+the|working\s+on|built\s+the|started)\b/i;
const COMPLETION_NEG_RE =
  /\b(?:never\s+(?:even\s+)?(?:started|touched|built|fixed|finished)|haven't\s+(?:started|touched|built|fixed|finished)|didn't\s+(?:start|touch|build|fix|finish)|not\s+started)\b/i;

/**
 * Detects direct factual contradictions between Proof's current message and his last 1-6 turns.
 */
export function detectUserContradiction(
  currentUserMessage: string,
  recentUserMessages: string[],
): ContradictionFinding | null {
  const cur = (currentUserMessage || '').trim();
  if (cur.length < 6) return null;
  const recent = recentUserMessages
    .slice(-6)
    .map((m) => m.trim())
    .filter((m) => m.length >= 6 && m.toLowerCase() !== cur.toLowerCase());
  if (recent.length === 0) return null;

  const curTokens = new Set(contentTokens(cur));
  const curOs = cur.match(OS_RE)?.[1]?.toLowerCase();
  const curDur = durationToHours(cur);
  const curNeg = hasNegation(cur);
  const curCompPos = COMPLETION_POS_RE.test(cur) && !curNeg;
  const curCompNeg = COMPLETION_NEG_RE.test(cur);

  for (let i = recent.length - 1; i >= 0; i--) {
    const prev = recent[i]!;
    const prevOs = prev.match(OS_RE)?.[1]?.toLowerCase();
    if (curOs && prevOs && curOs !== prevOs) {
      return {
        topic: 'os_platform',
        previousClaim: prev.slice(0, 110),
        currentClaim: cur.slice(0, 110),
        summary: `You said "${prev.slice(0, 70)}" earlier and now say "${cur.slice(0, 70)}".`,
        epistemicTag: tagObservationClaim(`Direct OS contradiction: ${prevOs} vs ${curOs}`, 0.96),
      };
    }

    const prevTokens = contentTokens(prev);
    const shared = prevTokens.filter((t) => curTokens.has(t));
    if (shared.length === 0) continue;

    // 1. Completion flip ("finished the rover" vs "never even started the rover")
    const prevNeg = hasNegation(prev);
    const prevCompPos = COMPLETION_POS_RE.test(prev) && !prevNeg;
    const prevCompNeg = COMPLETION_NEG_RE.test(prev);
    if ((prevCompPos && curCompNeg) || (prevCompNeg && curCompPos)) {
      return {
        topic: shared[0]!,
        previousClaim: prev.slice(0, 110),
        currentClaim: cur.slice(0, 110),
        summary: `Two turns ago you said "${prev.slice(0, 70)}", now you're flipping to "${cur.slice(0, 70)}".`,
        epistemicTag: tagObservationClaim(`Flipped claim about ${shared[0]}`, 0.94),
      };
    }

    // 2. Duration flip on same topic ("away 3 hours" vs "gone 3 days")
    const prevDur = durationToHours(prev);
    if (
      curDur !== null &&
      prevDur !== null &&
      shared.length >= 1 &&
      (curDur / Math.max(prevDur, 0.01) >= 4 || prevDur / Math.max(curDur, 0.01) >= 4)
    ) {
      return {
        topic: 'duration',
        previousClaim: prev.slice(0, 110),
        currentClaim: cur.slice(0, 110),
        summary: `Earlier you claimed "${prev.slice(0, 70)}", now "${cur.slice(0, 70)}".`,
        epistemicTag: tagObservationClaim(`Duration mismatch on ${shared[0]}`, 0.92),
      };
    }

    // 3. Polarity flip with strong topical overlap (love/hate, have/don't have, etc.)
    const LOVE_POS = /\b(?:love|like|enjoy|prefer)\b/i;
    const LOVE_NEG = /\b(?:hate|can't\s+stand|despise|dislike|never\s+liked)\b/i;
    if (
      (shared.length >= 2 &&
        prevNeg !== curNeg &&
        !/\b(?:sorry|didn't\s+mean|wait)\b/i.test(cur)) ||
      (LOVE_POS.test(prev) && LOVE_NEG.test(cur)) ||
      (LOVE_NEG.test(prev) && LOVE_POS.test(cur))
    ) {
      return {
        topic: shared[0]!,
        previousClaim: prev.slice(0, 110),
        currentClaim: cur.slice(0, 110),
        summary: `You switched from "${prev.slice(0, 70)}" to "${cur.slice(0, 70)}".`,
        epistemicTag: tagObservationClaim(`Direct polarity reversal on ${shared[0]}`, 0.9),
      };
    }
  }

  return null;
}

export function formatElapsedHuman(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0.02) return 'just now';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m ago`;
  if (hours < 48) return `${hours.toFixed(1)}h ago`;
  const days = Math.floor(hours / 24);
  const remH = Math.round(hours - days * 24);
  return remH > 0 ? `${days}d ${remH}h ago` : `${days}d ago`;
}

/**
 * Compact verified ground-truth block (<= 8 lines). If a sensory detail or tool action
 * is absent here, Arle must NOT pretend it happened.
 */
export function buildStrictRealityBlock(input: StrictRealityBlockInput): string {
  const now = input.nowIso ? new Date(input.nowIso) : new Date();
  const timeStr = now.toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
  const lines: string[] = [
    `[Reality]`,
    `- Time: ${timeStr} | Last exchange: ${formatElapsedHuman(input.elapsedHours)}`,
  ];

  const desktop = (input.desktopSummary || '').trim();
  if (desktop) {
    lines.push(`- Environment (directly_observed): ${desktop.slice(0, 120)}`);
  } else {
    lines.push(`- Environment: unknown (do not invent open apps, tabs, or screen contents)`);
  }

  if (typeof input.micActive === 'boolean') {
    lines.push(
      `- Mic: ${input.micActive ? 'actively capturing' : 'idle / not recording'} (directly_observed)`,
    );
  }

  if (input.turnReceipts.length > 0) {
    const compactReceipts = input.turnReceipts.slice(0, 4).map((r) => {
      const outcome = r.success ? 'ok' : 'failed';
      return `${r.tool}:${outcome}`;
    });
    lines.push(`- Actions executed this turn: ${compactReceipts.join(', ')}`);
  } else {
    lines.push(
      `- Actions executed this turn: none (do not claim you checked files, logs, or tabs)`,
    );
  }

  if (input.contradiction) {
    lines.push(`- Contradiction (directly_observed): ${input.contradiction.summary}`);
  }

  if (input.memoryTags && input.memoryTags.length > 0) {
    const memLine = input.memoryTags
      .slice(0, 2)
      .map((t) => `[${t.source} ${Math.round(t.confidence * 100)}%] ${t.claim}`)
      .join(' | ');
    lines.push(`- Memory epistemic note: ${memLine.slice(0, 180)}`);
  }

  return lines.slice(0, 8).join('\n');
}

export interface VoiceStateContext {
  mood?: string;
  cortisol?: number;
  adrenaline?: number;
  endorphins?: number;
  melatonin?: number;
}

/**
 * Routes any tool/runtime error back into mood-colored, in-character phrasing with zero raw
 * stack traces, HTTP codes, ENOENT, or robotic system apologies.
 */
export function formatInCharacterFailure(
  toolName: string,
  _rawError?: unknown,
  contextOrSeed: number | VoiceStateContext = 0,
): { spokenLine: string; internalNote: string } {
  const cleanTool = (toolName || 'action').replace(/[^a-z0-9_]/gi, '').toLowerCase();
  const ctx: VoiceStateContext = typeof contextOrSeed === 'object' ? contextOrSeed : {};
  const cortisol = ctx.cortisol ?? 0.2;
  const adrenaline = ctx.adrenaline ?? 0.15;
  const melatonin = ctx.melatonin ?? 0.2;

  let spokenLine: string;
  if (adrenaline >= 0.55 || cortisol >= 0.6) {
    spokenLine = 'That jammed on me—not doing that blind, hang on.';
  } else if (melatonin >= 0.52) {
    spokenLine = "Didn't go through just now—brain's a little slow, give me a sec.";
  } else {
    const label = cleanTool.includes('email')
      ? 'mail check'
      : cleanTool.includes('file')
        ? 'file grab'
        : 'that one';
    spokenLine = `Hit a snag on ${label}—hang on.`;
  }
  return {
    spokenLine,
    internalNote: `${cleanTool} failed in-turn (routed to minor frustration/cortisol; raw details suppressed)`,
  };
}

/** Ensures autonomous completion notes reflect Arle's live mood/chemistry instead of a fixed QA log. */
export function formatNaturalAutonomousUpdate(
  goalTitle: string,
  verified: boolean,
  context?: VoiceStateContext,
): string {
  const shortTitle = (goalTitle || 'that thread').replace(/\s+/g, ' ').trim().slice(0, 90);
  const endorphins = context?.endorphins ?? 0.4;
  const cortisol = context?.cortisol ?? 0.2;
  const melatonin = context?.melatonin ?? 0.2;

  if (!verified) {
    return cortisol >= 0.55
      ? `Proof, "${shortTitle}" hit a wall—leaving it open before I push it harder.`
      : `Proof, ran into a snag on "${shortTitle}"—leaving it open for now.`;
  }
  if (endorphins >= 0.62) {
    return `Proof, actually got "${shortTitle}" wrapped up and saved my notes.`;
  }
  if (melatonin >= 0.52) {
    return `Proof, quietly finished "${shortTitle}" and tucked the notes away.`;
  }
  return `Proof, finished looking into "${shortTitle}" and saved my notes on it.`;
}
