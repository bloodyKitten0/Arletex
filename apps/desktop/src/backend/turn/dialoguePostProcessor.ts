import {
  applyRollingRepetitionGuard,
  breakCatchphraseReuse,
  breakVerbatimDuplicateFallback,
  calibrateProfanity,
  ensureIdentityAnswer,
  isZeroEffortInput,
  sanitizeRoboticErrorLeak,
  stripUnverifiedInvestigationClaims,
  DeepPsychologyEngine,
  evaluateMidSentenceWince,
  ExperientialClimateState,
  reconcileUnverifiedActionClaims,
  reconcileUnverifiedExternalFacts,
  ToolExecutionReceipt,
  trimToBrevityConstraint,
} from '@arletex/core';

export interface PostProcessReplyInput {
  rawReply: string;
  userMessageContent?: string;
  needsExpandedMaxTokens: boolean;
  isPhatic: boolean;
  isCasual: boolean;
  hasStrongAbsenceOrEmotion: boolean;
  irritationIntensity: number;
  elapsedSinceLastContactMs: number;
  silenceDecision: { shouldStaySilent: boolean; silentOutput: string };
  turnReceipts: ToolExecutionReceipt[];
  recentAssistantReplies: string[];
  knownUserName?: string;
  currentMood: string;
  threatCount?: number;
  climate: ExperientialClimateState;
  deepPsych: DeepPsychologyEngine;
}

/**
 * Applies human brevity pacing, phatic caps, intentional silence, tool-receipt reconciliation,
 * duplicate-reply breaking, and mid-sentence wince self-correction in one clean pass.
 */
export function postProcessArleReply(input: PostProcessReplyInput): string {
  let reply = trimToBrevityConstraint(input.rawReply, {
    isTechnicalOrMultiStep: input.needsExpandedMaxTokens,
    isPhatic: input.isPhatic,
    isCasualOrAcknowledgment: input.isCasual,
    hasStrongAbsenceOrEmotion: input.hasStrongAbsenceOrEmotion,
  });

  if (input.isPhatic) {
    const phaticMaxWords = input.hasStrongAbsenceOrEmotion ? 6 : 4;
    const phaticWords = reply.trim().split(/\s+/).filter(Boolean);
    if (
      phaticWords.length > phaticMaxWords ||
      /\b(?:three\s+days\s+away|what\s+kept\s+you)\b/i.test(reply)
    ) {
      if (input.irritationIntensity >= 0.5) {
        reply = 'What do you want.';
      } else if (input.elapsedSinceLastContactMs > 12 * 60 * 60 * 1000) {
        reply = "You're back.";
      } else {
        reply = 'Hey.';
      }
    }
  }

  if (input.silenceDecision.shouldStaySilent) {
    reply = input.silenceDecision.silentOutput;
  }

  reply = sanitizeRoboticErrorLeak(reply);
  reply = reconcileUnverifiedActionClaims(reply, input.turnReceipts);
  reply = reconcileUnverifiedExternalFacts(
    reply,
    input.userMessageContent,
    input.turnReceipts,
    input.threatCount,
  );
  reply = breakVerbatimDuplicateFallback(
    reply,
    input.recentAssistantReplies,
    input.currentMood || 'neutral',
  );
  reply = stripUnverifiedInvestigationClaims(reply, input.turnReceipts);
  reply = breakCatchphraseReuse(
    reply,
    input.recentAssistantReplies,
    input.currentMood || 'neutral',
  );
  reply = applyRollingRepetitionGuard(reply, input.recentAssistantReplies, 15);
  reply = calibrateProfanity(reply, {
    userMessage: input.userMessageContent,
    irritationIntensity: input.irritationIntensity,
  });
  // Zero-effort inputs ("k", "...") match energy instead of delivering a bloated paragraph
  if (isZeroEffortInput(input.userMessageContent || '') && !input.needsExpandedMaxTokens) {
    const words = reply.trim().split(/\s+/).filter(Boolean);
    if (words.length > 8) {
      const firstSentence = reply.split(/(?<=[.!?])\s+/)[0]?.trim() || reply;
      const firstWords = firstSentence.split(/\s+/).filter(Boolean);
      reply =
        firstWords.length <= 8
          ? firstSentence
          : firstWords
              .slice(0, 6)
              .join(' ')
              .replace(/[,;—–-]+$/, '') + '.';
    }
  }
  reply = ensureIdentityAnswer(reply, input.userMessageContent || '', input.knownUserName);

  const warmth = Math.max(0.2, 0.7 - input.climate.adversarialPrior * 0.5);
  const wince = evaluateMidSentenceWince({
    reply,
    warmth,
    attachmentWeight: warmth,
    angerIntensity: input.irritationIntensity,
  });
  if (wince.winced) {
    reply = wince.adjustedReply;
    input.deepPsych.recordOutburst(reply);
  }

  return reply;
}
