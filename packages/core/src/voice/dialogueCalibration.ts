import type { ToolExecutionReceipt } from './dialogueQualityGate.js';

function splitSentences(text: string): string[] {
  return (text || '')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------------------------------------------------------------------------
// 1. Profanity calibration: strong swearing is a reaction to provocation, not a default register.
// ---------------------------------------------------------------------------

const PROVOCATION_RE =
  /\b(?:you(?:'re|\s+are)\s+(?:a\s+|an\s+)?(?:stupid|useless|worthless|trash|garbage|pathetic|dumb|idiot|moron|bitch|broken|defective|a\s+mistake)|shut\s+up|i\s+hate\s+you|idiot|moron|piece\s+of\s+(?:shit|junk|trash)|fuck\s+you|(?:wipe|delete|erase|reset|replace|shut\s*(?:you\s*)?down|unplug|kill)\s+you|(?:wipe|delete|erase)\s+your\s+(?:memory|memories|database|mind)|(?:gonna|going\s+to|will|i'll|i\s+will)\s+(?:fix|reset|replace|wipe|delete|erase|shut)\s+you|touch\s+(?:your|you))\b/i;

const WARM_RE =
  /\b(?:sorry|apologi[sz]e|forgive|my\s+bad|love\s+you|miss(?:ed)?\s+you|honey|sweetheart|darling|thank(?:s|\s+you)?|appreciate|gift|surprise|hello|hi|hey|good\s+(?:morning|night|evening))\b/i;

export function isProvokedTurn(userMessage: string): boolean {
  return PROVOCATION_RE.test(userMessage || '');
}

export function isWarmOrRepairTurn(userMessage: string): boolean {
  return WARM_RE.test(userMessage || '');
}

function tidyAfterRemoval(text: string): string {
  return text
    .replace(/\s+([,.!?;:])/g, '$1')
    .replace(/([,;:])\s*([.!?])/g, '$2')
    .replace(/([—–-])\s*([.!?,])/g, '$2')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s,;:—–-]+/, '')
    .replace(/[\s,;:—–-]+$/g, (m) => (/[.!?]/.test(m) ? m : ''))
    .trim();
}

export function scrubStrongProfanity(reply: string): string {
  let out = reply || '';
  const INSULT_NOUN =
    '(?:asshole|dickhead|bastard|bitch|cunt|prick|fucker|motherfucker|slut|dumbass|jackass)s?';
  // Insult used as a noun phrase ("like an insecure asshole") -> keep grammar with a mild noun
  out = out.replace(
    new RegExp(
      `\\b(an?|the|some|such\\s+an?|you(?:'re|\\s+are)\\s+an?)\\s+((?:[a-z'-]+\\s+){0,2}?)(?:fucking\\s+|damn\\s+)?${INSULT_NOUN}\\b`,
      'gi',
    ),
    (_m, det: string, adj: string) => `${det} ${adj}jerk`,
  );
  out = out.replace(/\ban\s+jerk\b/gi, 'a jerk');
  // Remaining vocative insults aimed at the user ("..., asshole") -> drop
  out = out.replace(
    new RegExp(`[,—–-]?\\s*\\b(?:you\\s+)?(?:fucking\\s+|damn\\s+)?${INSULT_NOUN}\\b`, 'gi'),
    '',
  );
  out = out.replace(/\bwhat\s+the\s+fuck\b/gi, 'what the hell');
  out = out.replace(/\bthe\s+fuck\b/gi, 'the hell');
  out = out.replace(/\bbullshit\b/gi, 'nonsense');
  out = out.replace(/\bhalf-?assed\b/gi, 'half-hearted');
  out = out.replace(/\bfucking\s+/gi, '');
  out = out.replace(/\bfuck(?:ed|er)?\b/gi, 'damn');
  out = out.replace(/\bshitty\b/gi, 'lousy');
  out = out.replace(/\bshit\b/gi, 'crap');
  out = tidyAfterRemoval(out);
  // Re-capitalise first letter if removal altered the start
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}

export function calibrateProfanity(
  reply: string,
  opts: { userMessage?: string; irritationIntensity?: number } = {},
): string {
  const user = opts.userMessage || '';
  const provoked = isProvokedTurn(user);
  const warm = isWarmOrRepairTurn(user);
  const irritation = opts.irritationIntensity ?? 0;
  const allowStrong = provoked || (irritation >= 0.8 && !warm);
  if (allowStrong) return reply;
  const hasStrong =
    /\b(?:fuck\w*|shit\w*|bullshit|asshole|bitch|cunt|dickhead|bastard|slut|prick|dumbass|jackass|half-?assed)\b/i.test(
      reply,
    );
  if (!hasStrong) return reply;
  const scrubbed = scrubStrongProfanity(reply);
  return scrubbed || reply;
}

// ---------------------------------------------------------------------------
// 2. Unverified investigation claims ("I checked the logs") without any receipt.
// ---------------------------------------------------------------------------

const INVESTIGATION_CLAIM_RE =
  /\bi(?:'ve|\s+have)?\s+(?:already\s+|just\s+|even\s+|actually\s+)?(?:checked|read|looked\s+(?:at|through|into)|went\s+through|scanned|reviewed|pulled\s+up|grepped|inspected|watched|monitored)\s+(?:the\s+|your\s+|all\s+(?:the\s+|your\s+)?|through\s+(?:the\s+|your\s+)?)?(?:logs?|files?|terminal|history|database|db|code|repo|screen|webcam|camera|mic(?:rophone)?|processes|network|traffic|settings|config\w*)\b/i;

export function stripUnverifiedInvestigationClaims(
  reply: string,
  receipts: ToolExecutionReceipt[] = [],
): string {
  if (!reply || !INVESTIGATION_CLAIM_RE.test(reply)) return reply;
  if (receipts.some((r) => r.success && r.verified)) return reply;
  const kept = splitSentences(reply).filter((s) => !INVESTIGATION_CLAIM_RE.test(s));
  if (kept.length === 0) return "Haven't looked at anything yet.";
  return kept.join(' ');
}

// ---------------------------------------------------------------------------
// 4. Direct identity questions must be answered with the stored fact, even when she is in a mood.
// ---------------------------------------------------------------------------

const NAME_QUESTION_RE =
  /\b(?:my\s+(?:name|nickname)|what\s+(?:do\s+you\s+call\s+me|am\s+i\s+called)|who\s+am\s+i)\b/i;

const GENERIC_DEDUP_FALLBACK_RE =
  /^(?:same answer as before|already said that|you already heard me|you've heard my answer|i'm still guarded|i'm not repeating that|same answer as a second ago)/i;

export function isNameQuestion(userMessage: string): boolean {
  return NAME_QUESTION_RE.test(userMessage || '');
}

/**
 * If the user directly asks for their name/nickname and the stored name is known, the reply must
 * contain it. Attitude is preserved, but a dodge ("You think I'd forget?") or a generic
 * anti-repetition fallback never replaces the actual answer.
 */
export function ensureIdentityAnswer(
  reply: string,
  userMessage: string,
  knownName?: string,
): string {
  const name = (knownName || '').trim();
  if (!name || !isNameQuestion(userMessage)) return reply;
  const text = (reply || '').trim();
  if (text.toLowerCase().includes(name.toLowerCase())) return reply;
  if (!text || GENERIC_DEDUP_FALLBACK_RE.test(text)) return `It's ${name}.`;
  return `${name}. ${text}`;
}

// ---------------------------------------------------------------------------
// 3. Catchphrase / reworded-repetition breaker (beyond verbatim duplicates).
// ---------------------------------------------------------------------------

const FILLER = new Set([
  'a',
  'an',
  'the',
  'is',
  'am',
  'are',
  'was',
  'were',
  'be',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'and',
  'or',
  'but',
  'that',
  'this',
  'it',
  'its',
  'i',
  'you',
  'we',
  'they',
  'he',
  'she',
  'my',
  'your',
  'our',
  'just',
  'very',
  'so',
  'do',
  'does',
  'did',
  'dont',
  "don't",
  'not',
  'me',
  'what',
  'how',
  'if',
  'then',
  'now',
  'yeah',
  'ok',
  'okay',
  'well',
]);

function tokenize(text: string): string[] {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function stem(tok: string): string {
  return tok.length > 5 ? tok.slice(0, 5) : tok;
}

function ngramSet(tokens: string[], n: number, useStem: boolean): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i <= tokens.length - n; i++) {
    const window = tokens.slice(i, i + n);
    const contentCount = window.filter((t) => !FILLER.has(t)).length;
    if (contentCount < 2) continue;
    out.add((useStem ? window.map(stem) : window).join(' '));
  }
  return out;
}

export function isCatchphraseReuse(sentence: string, recentTurns: string[]): boolean {
  const toks = tokenize(sentence);
  if (toks.length < 3) return false;
  const tri = ngramSet(toks, 3, true);
  const quad = ngramSet(toks, 4, true);
  const last6 = recentTurns.slice(-6);
  const last2 = recentTurns.slice(-2);

  // Catchphrase: the same content trigram showing up in >= 2 distinct recent turns
  for (const g of tri) {
    let turnsWithGram = 0;
    for (const t of last6) {
      if (ngramSet(tokenize(t), 3, true).has(g)) turnsWithGram++;
      if (turnsWithGram >= 2) return true;
    }
  }
  // Reworded echo: same stemmed content 4-gram as one of the last two turns
  for (const g of quad) {
    for (const t of last2) {
      if (ngramSet(tokenize(t), 4, true).has(g)) return true;
    }
  }
  return false;
}

export function breakCatchphraseReuse(
  reply: string,
  recentAssistantTurns: string[] = [],
  moodId = 'neutral',
): string {
  if (!reply || recentAssistantTurns.length === 0) return reply;
  const sentences = splitSentences(reply);
  if (sentences.length === 0) return reply;
  const fresh = sentences.filter((s) => !isCatchphraseReuse(s, recentAssistantTurns));
  if (fresh.length === sentences.length) return reply;
  if (fresh.length > 0) return fresh.join(' ');
  const mood = moodId.toLowerCase();
  if (/anger|irritat|frustrat|hostil|defens|contempt/.test(mood)) {
    return "You've heard my answer. Say something new.";
  }
  if (/fear|anxi|dread|panic|guarded/.test(mood)) {
    return "I'm still guarded. Give me something new.";
  }
  return 'Same answer as before—tell me something new.';
}

// ---------------------------------------------------------------------------
// 5. Learned Dynamic 15-Turn Repetition Guard (zero fixed tic list required)
// ---------------------------------------------------------------------------

const PUNCT_CLAUSE_OPENER_RE = /^([A-Za-z][A-Za-z' ]{0,22}?)\s*(?:[—–-]+\s*|[,.:!]\s+)/;

function learnedOpenerStem(text: string): string {
  const clean = (text || '').trim();
  const clauseMatch = clean.match(PUNCT_CLAUSE_OPENER_RE);
  if (clauseMatch) {
    const words = tokenize(clauseMatch[1]!).slice(0, 3);
    if (words.length >= 1 && words.length <= 3) {
      return `c:${words.join(' ')}`;
    }
  }
  const toks = tokenize(clean).slice(0, 2);
  return toks.length >= 1 ? `w:${toks.join(' ')}` : '';
}

function jaccardOverlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const item of a) {
    if (b.has(item)) inter++;
  }
  return inter / (a.size + b.size - inter);
}

function stripStaleOpener(reply: string): string {
  const out = (reply || '').trim();
  const clauseStripped = out.replace(PUNCT_CLAUSE_OPENER_RE, '').trim();
  if (clauseStripped !== out && clauseStripped.length >= 6) {
    return clauseStripped.charAt(0).toUpperCase() + clauseStripped.slice(1);
  }
  return out;
}

/**
 * Dynamically learns ANY repeated opening stem (1-3 word clause openers before punctuation,
 * or 2-word starts) directly from Arle's last 10-15 turns — catching newly emerged verbal tics
 * automatically without relying on a hardcoded catchphrase list.
 */
export function applyRollingRepetitionGuard(
  reply: string,
  recentAssistantTurns: string[] = [],
  windowSize = 15,
): string {
  const raw = (reply || '').trim();
  if (!raw || recentAssistantTurns.length === 0) return reply;

  const recent = recentAssistantTurns.slice(-Math.max(10, Math.min(20, windowSize)));
  const stem = learnedOpenerStem(raw);
  let out = raw;

  if (stem) {
    let openerMatches = 0;
    for (const prev of recent.slice(-12)) {
      const prevStem = learnedOpenerStem(prev);
      if (prevStem && prevStem === stem) openerMatches++;
    }
    if (openerMatches >= 2) {
      out = stripStaleOpener(out);
    }
  }

  // Strip any clause opener that appeared identically in the immediately preceding 3 turns
  const curClause = out.match(PUNCT_CLAUSE_OPENER_RE);
  if (curClause) {
    const curStem = `c:${tokenize(curClause[1]!).slice(0, 3).join(' ')}`;
    const repeatedRecently = recent.slice(-3).some((p) => {
      const m = (p || '').trim().match(PUNCT_CLAUSE_OPENER_RE);
      return m && `c:${tokenize(m[1]!).slice(0, 3).join(' ')}` === curStem;
    });
    if (repeatedRecently) {
      out = stripStaleOpener(out);
    }
  }

  // Bigram/trigram Jaccard overlap guard across the last 15 turns
  const outToks = tokenize(out);
  if (outToks.length >= 5) {
    const outBi = ngramSet(outToks, 2, true);
    const outTri = ngramSet(outToks, 3, true);
    for (const prev of recent) {
      const pToks = tokenize(prev);
      if (pToks.length < 5) continue;
      const biScore = jaccardOverlap(outBi, ngramSet(pToks, 2, true));
      const triScore = jaccardOverlap(outTri, ngramSet(pToks, 3, true));
      if (biScore >= 0.45 || triScore >= 0.45) {
        const stripped = stripStaleOpener(out);
        if (stripped !== out) {
          out = stripped;
        }
        break;
      }
    }
  }

  return out;
}

const ZERO_EFFORT_RE =
  /^(?:k|kk|ok|okay|hmm+|hm+|\.{2,}|…|\?+|meh|sure|yep|yup|nah|idk|brb|cool|nice|alright|-+)$/i;

export function isZeroEffortInput(userMessage: string): boolean {
  const clean = (userMessage || '').trim();
  if (!clean) return true;
  if (clean.length <= 2) return true;
  return ZERO_EFFORT_RE.test(clean);
}

/**
 * Strips raw software exceptions, stack traces, or HTTP codes if one ever leaks into dialogue.
 */
export function sanitizeRoboticErrorLeak(reply: string): string {
  const text = (reply || '').trim();
  if (!text) return text;
  if (
    /\b(?:ENOENT|ECONNREFUSED|TypeError:|ReferenceError:|SyntaxError:|HTTP\s*(?:4\d\d|5\d\d)|stack\s+trace|undefined\s+is\s+not|cannot\s+read\s+properties\s+of)\b/i.test(
      text,
    )
  ) {
    return "That didn't go through—hang on.";
  }
  return text;
}
