import { clamp } from '../utils/math.js';

export type ToolActionDomain =
  | 'browser_open'
  | 'file_open'
  | 'app_launch'
  | 'media_control'
  | 'spotify_search_play'
  | 'screen_capture'
  | 'python_exec'
  | 'notepad_write'
  | 'telegram_send'
  | 'whatsapp_send'
  | 'email_send'
  | 'memory_vault_lock';

export interface ToolExecutionReceipt {
  tool: ToolActionDomain;
  target?: string;
  success: boolean;
  verified: boolean;
  exitCode?: number;
  pid?: number;
  timestamp: string;
  message?: string;
  error?: string;
  failureCode?: string;
  alreadyOpen?: boolean;
  activeTabId?: string;
  activeWindowId?: string;
}

const DOMAIN_COMPATIBILITY: Record<ToolActionDomain, ToolActionDomain[]> = {
  browser_open: ['browser_open', 'spotify_search_play'],
  spotify_search_play: ['spotify_search_play', 'browser_open', 'media_control'],
  file_open: ['file_open'],
  app_launch: ['app_launch', 'browser_open'],
  media_control: ['media_control', 'spotify_search_play'],
  screen_capture: ['screen_capture'],
  python_exec: ['python_exec'],
  notepad_write: ['notepad_write'],
  telegram_send: ['telegram_send'],
  whatsapp_send: ['whatsapp_send'],
  email_send: ['email_send'],
  memory_vault_lock: ['memory_vault_lock'],
};

const NEGATED_OR_FUTURE_ACTION_PREFIX =
  /\b(?:can't|cannot|couldn't|could not|didn't|did not|haven't|have not|hasn't|won't|will not|failed\s+to|unable\s+to|impossible\s+to|blocked|denied|refus(?:e|ed|ing)\s+to|not\s+allowed|not\s+available|unavailable|offline|not\s+found|not\s+(?:opened|launched|rendered|displayed|executed)|isn't\s+on\s+your\s+device|not\s+saved|would\s+you\s+like\s+me\s+to|want\s+me\s+to|i\s+can\s+try|let\s+me\s+try|should\s+i)\b/i;

const DOMAIN_CLAIM_PATTERNS: Array<{
  domain: ToolActionDomain;
  acceptedDomains?: ToolActionDomain[];
  label: string;
  regex: RegExp;
}> = [
  {
    domain: 'browser_open',
    label: 'opening a browser/URL',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?navigated\s+to|i(?:'ve|\s+have)?\s+(?:just\s+)?(?:opened|launched|loaded|pulled\s+up|brought\s+up)\s+(?:your\s+|the\s+|a\s+)?(?:chrome|google\s+chrome|firefox|browser|youtube|gmail|your\s+inbox|url|link|website|webpage|page|tab|https?:\/\/\S+)|chrome\s+is\s+(?:now\s+)?open|it(?:'s|\s+is)\s+open\s+in\s+(?:your\s+)?(?:chrome|browser)|opened\s+(?:chrome|youtube|gmail|your\s+inbox|the\s+(?:url|link|website|page|tab|browser)))\b/i,
  },
  {
    domain: 'file_open',
    label: 'opening a local file/media item',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:opened|displayed|launched|rendered|pulled\s+up)\s+(?:that\s+|the\s+|your\s+)?(?:file|image|picture|photo|gif|video|clip|document)|(?:opened|rendered|displayed)\s+(?:it|that|the\s+file)\s+on\s+(?:your\s+)?(?:local\s+)?(?:screen|display)|here(?:'s|\s+is)\s+[^.?!]{1,80}\b(?:rendered|displayed|shown|open(?:ed)?|up)\s+on\s+(?:your\s+)?(?:local\s+)?(?:display|screen|desktop))\b/i,
  },
  {
    domain: 'app_launch',
    label: 'launching a desktop application',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:launched|started|opened)\s+(?:the\s+)?(?:steam|application|app|program)|steam\s+is\s+(?:now\s+)?(?:running|open|launched))\b/i,
  },
  {
    domain: 'media_control',
    label: 'starting/controlling media playback',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:started|resumed|paused|stopped|skipped|played)\s+(?:the\s+)?(?:music|track|song|spotify|playback|audio)|(?:music|track|spotify)\s+is\s+(?:now\s+)?playing)\b/i,
  },
  {
    domain: 'email_send',
    label: 'sending/checking email',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:sent|emailed|replied\s+to)\s+(?:the\s+|that\s+|an?\s+)?email)\b/i,
  },
  {
    domain: 'telegram_send',
    label: 'sending via Telegram',
    regex: /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?sent\s+(?:that|it|the\s+file)\s+on\s+telegram)\b/i,
  },
  {
    domain: 'whatsapp_send',
    label: 'sending via WhatsApp',
    regex: /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?sent\s+(?:that|it|the\s+file)\s+on\s+whatsapp)\b/i,
  },
  {
    domain: 'screen_capture',
    label: 'capturing screen',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:captured|taken)\s+(?:a\s+)?(?:screenshot|screen\s+frame))\b/i,
  },
  {
    domain: 'app_launch',
    acceptedDomains: ['browser_open', 'file_open', 'app_launch', 'spotify_search_play'],
    label: 'opening/launching the requested item',
    regex:
      /\b(?:i(?:'ve|\s+have)?\s+(?:just\s+)?(?:opened|launched|loaded|rendered|displayed|pulled\s+up|brought\s+up)|i(?:'ve|\s+have)\s+got\s+[^.?!]{1,60}\b(?:open|opened|running|launched|up)\b|^(?:just\s+)?(?:opened|launched|loaded)\s+(?:the\s+|your\s+)?[a-z0-9_./~-]+\b|(?:it(?:'s|\s+is)|that(?:'s|\s+is)|[a-z0-9_.-]+)\s+is\s+(?:now\s+)?(?:open|opened|running|launched|up)\s+(?:on\s+(?:your\s+)?(?:local\s+)?(?:pc|computer|desktop|screen|display)|now|for\s+you|already)\b|(?:rendered|displayed)\s+on\s+(?:your\s+)?(?:local\s+)?(?:display|screen)|here(?:'s|\s+is)\s+[^.?!]{1,80}\b(?:rendered|displayed|shown|opened|launched|running))\b/i,
  },
];

export function hasVerifiedReceipt(
  receipts: ToolExecutionReceipt[],
  domain: ToolActionDomain,
): boolean {
  const compatible = new Set(DOMAIN_COMPATIBILITY[domain] || [domain]);
  return receipts.some((r) => compatible.has(r.tool) && r.success && r.verified);
}

/**
 * Enforces the Tool-Execution Receipt Gate:
 * Forbids claiming an action succeeded (opening a file, browser, URL, app, playback, email)
 * unless a verified success receipt exists in the current turn.
 */
export function detectClaimedActionsWithoutReceipt(
  responseText: string,
  receipts: ToolExecutionReceipt[],
): string | null {
  const clean = (responseText || '').trim();
  if (!clean) return null;

  const sentences = splitDialogueSentences(clean);
  for (const sentence of sentences) {
    // Evaluate per clause so trailing offers/questions ("I opened Chrome, would you like me to...")
    // cannot exempt an affirmative unverified claim earlier in the same sentence.
    const clauses = sentence
      .split(/\s*(?:[,;—]+|\s+--\s+|\s+(?:but|however|though|instead)\s+)\s*/i)
      .map((c) => c.trim())
      .filter(Boolean);
    for (const clause of clauses) {
      if (NEGATED_OR_FUTURE_ACTION_PREFIX.test(clause)) {
        continue;
      }
      for (const check of DOMAIN_CLAIM_PATTERNS) {
        if (check.regex.test(clause)) {
          const satisfiesDomain = check.acceptedDomains
            ? check.acceptedDomains.some((d) => hasVerifiedReceipt(receipts, d))
            : hasVerifiedReceipt(receipts, check.domain);
          if (!satisfiesDomain) {
            return `unverified action claim (${check.label} claimed without verified execution receipt)`;
          }
        }
      }
    }
  }
  return null;
}

/**
 * Generates explicit prompt grounding listing verified action successes and failures
 * so the LLM can never guess or hallucinate unverified tool execution.
 */
export function formatToolReceiptsPromptBlock(receipts: ToolExecutionReceipt[]): string {
  const verifiedOk = receipts.filter((r) => r.success && r.verified);
  const failed = receipts.filter((r) => !r.success || !r.verified);
  const lines: string[] = [
    '[Tool-Execution Receipt Gate — Strict Truth Constraint]:',
    '- NEVER claim you opened a file, app, browser tab, URL, screenshot, email, or track unless it appears under VERIFIED SUCCESS RECEIPTS below.',
    '- NEVER invent file paths, line numbers, running processes, mic state, or claim a build/test is "green" or "passed" unless it appears in VERIFIED SUCCESS RECEIPTS or [Live Device & Mic Awareness]. If you have not checked something, say so plainly.',
    '- You have NO live stock/market feed, NO live GPU temperature sensor, and NO unread-message count unless shown in VERIFIED SUCCESS RECEIPTS. Never guess numbers for them.',
  ];
  if (verifiedOk.length > 0) {
    lines.push(
      `- VERIFIED SUCCESS RECEIPTS: ${verifiedOk
        .map(
          (r) =>
            `${r.tool}(${r.target || 'default'}${r.exitCode !== undefined ? `, exitCode=${r.exitCode}` : ''}): ${r.message || 'verified'}`,
        )
        .join('; ')}`,
    );
  } else {
    lines.push('- VERIFIED SUCCESS RECEIPTS: NONE executed this turn.');
  }
  if (failed.length > 0) {
    lines.push(
      `- VERIFIED FAILURES / STRUCTURED FACTS: ${failed
        .map((r) => {
          const code =
            r.failureCode ||
            (r.exitCode !== undefined && r.exitCode !== 0
              ? `exit_code=${r.exitCode}`
              : /not\s*found|enoent|locate/i.test(r.error || '')
                ? 'path_not_found'
                : 'action_failed');
          return `${r.tool}(target=${r.target || 'default'}, fact=${code})`;
        })
        .join(
          '; ',
        )} — express any failure naturally in your own mood-colored voice; NEVER use robotic templates like "please verify", "please check the path", or "unable to locate".`,
    );
  }
  return lines.join('\n');
}

/**
 * Deterministic fallback reconciliation if a candidate slips past retry loops claiming an unverified action.
 * Uses natural, non-template phrasing without robotic boilerplate.
 */
export function reconcileUnverifiedActionClaims(
  responseText: string,
  receipts: ToolExecutionReceipt[],
): string {
  const fault = detectClaimedActionsWithoutReceipt(responseText, receipts);
  const failed = receipts.filter((r) => !r.success || !r.verified);
  const mentionsFailureOrTarget =
    failed.length > 0 &&
    (/\b(?:nothing|not\s+found|missing|dead\s+path|doesn't\s+exist|don't\s+see|couldn't|can't|didn't|failed|error|exit|no\s+such|blocked|denied)\b/i.test(
      responseText,
    ) ||
      failed.some((r) => r.target && responseText.toLowerCase().includes(r.target.toLowerCase())));

  if (!fault && !(failed.length > 0 && !mentionsFailureOrTarget)) {
    return responseText;
  }
  if (failed.length > 0) {
    const first = failed[0]!;
    const rawErr = first.error || first.message || '';
    const rawTarget = (first.target || '').trim();
    const targetLabel =
      !rawTarget || rawTarget.includes(' ') || rawTarget.length > 48 ? 'that path' : rawTarget;
    if (first.failureCode === 'permission_denied' || /permission\s+denied/i.test(rawErr)) {
      return `Can't touch ${targetLabel}.`;
    }
    const isFileTool = /(?:file|path|dir|fs|read|open|write|search)/i.test(first.tool || '');
    if (
      isFileTool &&
      (first.failureCode === 'path_not_found' || /not\s+found|locate|enoent/i.test(rawErr))
    ) {
      return `Nothing at ${targetLabel}.`;
    }
    if (first.exitCode !== undefined && first.exitCode !== 0) {
      return `${targetLabel} exited with ${first.exitCode}.`;
    }
    return `Didn't work for ${targetLabel}.`;
  }
  return "Haven't run that.";
}

const STOPWORDS = new Set([
  'a',
  'an',
  'the',
  'is',
  'am',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'to',
  'of',
  'in',
  'on',
  'at',
  'for',
  'with',
  'by',
  'from',
  'and',
  'or',
  'but',
  'that',
  'this',
  'these',
  'those',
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
  'really',
  'actually',
  'right',
  'now',
  'here',
  'there',
]);

const SYNONYM_CANONICAL_MAP: Record<string, string> = {
  // Common conversational verbs/nouns that cause false paraphrases across turns
  opened: 'open',
  opening: 'open',
  launched: 'open',
  launch: 'open',
  started: 'start',
  starting: 'start',
  checking: 'check',
  checked: 'check',
  inspect: 'check',
  inspected: 'check',
  glad: 'happy',
  pleased: 'happy',
  delighted: 'happy',
  annoyed: 'frustrated',
  irritated: 'frustrated',
  frustrating: 'frustrated',
  broken: 'fail',
  failed: 'fail',
  failing: 'fail',
  crashed: 'fail',
  error: 'fail',
  quick: 'fast',
  quickly: 'fast',
  concise: 'brief',
  short: 'brief',
  explain: 'clarify',
  clarifying: 'clarify',
  repeated: 'repeat',
  repeating: 'repeat',
  saying: 'say',
  said: 'say',
  told: 'say',
};

function stemContentToken(token: string): string {
  if (SYNONYM_CANONICAL_MAP[token]) return SYNONYM_CANONICAL_MAP[token]!;
  let w = token;
  if (w.length > 5 && w.endsWith('ing')) w = w.slice(0, -3);
  else if (w.length > 4 && w.endsWith('ed')) w = w.slice(0, -2);
  else if (w.length > 4 && w.endsWith('es')) w = w.slice(0, -2);
  else if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) w = w.slice(0, -1);
  return SYNONYM_CANONICAL_MAP[w] || w;
}

function normalizeSentenceTokens(text: string): string[] {
  const expanded = (text || '')
    .toLowerCase()
    .replace(/n['’]t\b/g, ' not')
    .replace(/['’]re\b/g, ' are')
    .replace(/['’]m\b/g, ' am')
    .replace(/['’]ve\b/g, ' have')
    .replace(/['’]ll\b/g, ' will')
    .replace(/['’]s\b/g, '')
    .replace(/[^a-z0-9\s]/g, ' ');
  return expanded
    .split(/\s+/)
    .filter((w) => w.length > 0 && !STOPWORDS.has(w))
    .map(stemContentToken);
}

function charNgramVector(text: string, n = 3): Map<string, number> {
  const clean = text.toLowerCase().replace(/\s+/g, ' ').trim();
  const vec = new Map<string, number>();
  if (clean.length < n) {
    if (clean.length > 0) vec.set(clean, 1);
    return vec;
  }
  for (let i = 0; i <= clean.length - n; i++) {
    const g = clean.slice(i, i + n);
    vec.set(g, (vec.get(g) || 0) + 1);
  }
  return vec;
}

function cosineMapSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, v] of a.entries()) {
    normA += v * v;
    const bv = b.get(k);
    if (bv !== undefined) dot += v * bv;
  }
  for (const v of b.values()) {
    normB += v * v;
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Computes semantic similarity in [0, 1] between two strings using stopword-filtered
 * stemmed content overlap (Dice + Jaccard) combined with character trigram cosine similarity.
 */
export function computeSemanticSimilarity(a: string, b: string): number {
  const na = (a || '').trim().toLowerCase();
  const nb = (b || '').trim().toLowerCase();
  if (!na || !nb) return 0;
  if (na === nb) return 1.0;

  const toksA = normalizeSentenceTokens(na);
  const toksB = normalizeSentenceTokens(nb);
  if (toksA.length === 0 || toksB.length === 0) {
    return Number(cosineMapSimilarity(charNgramVector(na), charNgramVector(nb)).toFixed(4));
  }

  const setA = new Set(toksA);
  const setB = new Set(toksB);
  let intersection = 0;
  for (const t of setA) {
    if (setB.has(t)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;
  const dice = setA.size + setB.size > 0 ? (2 * intersection) / (setA.size + setB.size) : 0;
  const charCos = cosineMapSimilarity(charNgramVector(na), charNgramVector(nb));

  // Emphasize lexical-semantic agreement while accounting for character structure
  const combined = 0.45 * dice + 0.25 * jaccard + 0.3 * charCos;
  return Number(Math.min(1, Math.max(0, combined)).toFixed(4));
}

/**
 * Splits conversational text cleanly into sentences without breaking common abbreviations or decimals.
 */
export function splitDialogueSentences(text: string): string[] {
  const protectedText = (text || '')
    .trim()
    .replace(/\b(e\.g|i\.e|etc|vs|Mr|Mrs|Ms|Dr|Prof|Sr|Jr)\./gi, '$1<DOT>')
    .replace(/(\d)\.(\d)/g, '$1<DOT>$2');
  const raw = protectedText
    .split(/(?<=[.?!…]+)\s+(?=[A-Z0-9"'(])|(?<=[.?!…]+)\s*\n+\s*/g)
    .map((s) => s.replace(/<DOT>/g, '.').trim())
    .filter(Boolean);
  return raw.length > 0 ? raw : text.trim() ? [text.trim()] : [];
}

/**
 * Semantic deduplication filter:
 * Rejects candidates whose semantic similarity exceeds `threshold` (default 0.80)
 * against any of the last 3 assistant turns, OR where consecutive sentences repeat the same meaning.
 */
function normalizeBareDialogue(text: string): string {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function detectRepetitiveDialogue(
  candidate: string,
  recentAssistantTurns: string[] = [],
  threshold = 0.8,
): string | null {
  const clean = (candidate || '').trim();
  if (!clean) return null;

  const bareCandidate = normalizeBareDialogue(clean);
  const candidateTokens = normalizeSentenceTokens(clean);
  const recent3 = recentAssistantTurns.slice(-3);
  for (const prev of recent3) {
    const prevClean = (prev || '').trim();
    if (!prevClean) continue;
    const barePrev = normalizeBareDialogue(prevClean);
    if (bareCandidate && bareCandidate === barePrev) {
      return `repetitive echo of recent turn (similarity=1.00 > ${threshold.toFixed(2)})`;
    }
    const prevTokens = normalizeSentenceTokens(prevClean);
    if (candidateTokens.length < 2 || prevTokens.length < 2) {
      continue;
    }
    const sim = computeSemanticSimilarity(clean, prevClean);
    if (sim > threshold) {
      return `semantic repetition with recent turn (similarity=${sim.toFixed(2)} > ${threshold.toFixed(2)})`;
    }
  }

  const sentences = splitDialogueSentences(clean);
  for (let i = 0; i < sentences.length - 1; i++) {
    const s1 = sentences[i]!;
    const s2 = sentences[i + 1]!;
    if (normalizeBareDialogue(s1) && normalizeBareDialogue(s1) === normalizeBareDialogue(s2)) {
      return `consecutive sentence semantic repetition (similarity=1.00 > ${threshold.toFixed(2)})`;
    }
    if (normalizeSentenceTokens(s1).length < 2 || normalizeSentenceTokens(s2).length < 2) continue;
    const sim = computeSemanticSimilarity(s1, s2);
    if (sim > threshold) {
      return `consecutive sentence semantic repetition (similarity=${sim.toFixed(2)} > ${threshold.toFixed(2)})`;
    }
  }

  return null;
}

/**
 * Guarantees a candidate reply never ships as a verbatim or near-duplicate echo of recent turns
 * when retries fail to break a repetition loop.
 */
const REPEATED_STEM_RE =
  /\b(?:not playing(?:\s+along)?|wasting both|waste either of|don't waste|stop wasting|not in the mood)\b/i;

export function breakVerbatimDuplicateFallback(
  candidate: string,
  recentAssistantTurns: string[] = [],
  moodId = 'neutral',
  threshold = 0.68,
): string {
  const clean = (candidate || '').trim();
  if (!clean) return clean;
  const stemMatch = clean.match(REPEATED_STEM_RE);
  const stemRepeated =
    stemMatch !== null &&
    recentAssistantTurns.slice(-6).filter((t) => REPEATED_STEM_RE.test(t)).length >= 1;
  const words = clean
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, '')
    .split(/\s+/)
    .filter(Boolean);
  let ngramRepeated = false;
  if (words.length >= 4) {
    const recentLower = recentAssistantTurns
      .slice(-8)
      .map((t) => t.toLowerCase().replace(/[^a-z0-9\s']/g, ' '));
    for (let i = 0; i <= words.length - 4; i++) {
      const quad = words.slice(i, i + 4).join(' ');
      if (recentLower.some((r) => r.includes(quad))) {
        ngramRepeated = true;
        break;
      }
    }
  }
  if (
    !stemRepeated &&
    !ngramRepeated &&
    !detectRepetitiveDialogue(clean, recentAssistantTurns, threshold)
  ) {
    return clean;
  }

  // Keep only sentences that are NOT duplicates of recent turns
  const sentences = splitDialogueSentences(clean);
  const novelSentences = sentences.filter(
    (s) =>
      !(stemRepeated && REPEATED_STEM_RE.test(s)) &&
      !detectRepetitiveDialogue(s, recentAssistantTurns, threshold),
  );
  if (novelSentences.length > 0) {
    return novelSentences.join(' ');
  }

  const lowerMood = moodId.toLowerCase();
  if (/anger|irritat|frustrat|hostil|defens|contempt/.test(lowerMood)) {
    return "You already heard me. I'm not going in circles.";
  }
  if (/fear|anxi|dread|panic|guarded/.test(lowerMood)) {
    return "I'm not repeating that—you already know why I'm guarded.";
  }
  if (/bored|detach|tired|exhaust/.test(lowerMood)) {
    return 'Same answer as a second ago.';
  }
  return 'Already said that—give me something real to work with.';
}

const AFFECT_WORD_CLASS =
  '(?:anger|angry|frustrat\\w*|irritat\\w*|annoy\\w*|curios\\w*|curious|affect\\w*|sad\\w*|grief|griev\\w*|fear\\w*|afraid|scared|anxi\\w*|apprehens\\w*|excit\\w*|happ\\w*|joy\\w*|contempt\\w*|resent\\w*|disgust\\w*|amus\\w*|bored\\w*|lonel\\w*|ambivalen\\w*|shame\\w*|ashamed|guilt\\w*|proud|pride|relief|relieved|awe\\w*|confus\\w*|envious|envy|jealous\\w*|tender\\w*|fond\\w*|guarded|defensive|hostil\\w*|indign\\w*|unsettled|uneasy|dread\\w*|melanchol\\w*|nostalgi\\w*|overwhelm\\w*|yearn\\w*|vulnerable|skeptic\\w*|wounded|bitter\\w*|serene|euphori\\w*|restless|exasperat\\w*|impatient\\w*)';

const INTENSIFIER_MODIFIER =
  '(?:(?:really|very|deeply|genuinely|quite|slightly|fairly|increasingly|unusually|super|so|rather|mildly|intensely|sharply|acutely|quietly|somewhat|a\\s+bit|a\\s+little|intense|deep|mild|sharp|quiet|some|acute)\\s+)*';

const META_EMOTION_NARRATION_PATTERNS: RegExp[] = [
  new RegExp(
    `\\b(?:i(?:'m|\\s+am)\\s+(?:currently\\s+|right\\s+now\\s+)?(?:feeling|experiencing)\\s+(?:a\\s+(?:sense|wave|surge|rush|pang|flicker)\\s+of\\s+)?${INTENSIFIER_MODIFIER}${AFFECT_WORD_CLASS})\\b`,
    'i',
  ),
  new RegExp(
    `\\bi\\s+feel\\s+(?:a\\s+(?:surge|sense|wave|rush|pang)\\s+of\\s+)?${INTENSIFIER_MODIFIER}${AFFECT_WORD_CLASS}\\b`,
    'i',
  ),
  /\b(?:my\s+(?:current|active|present)\s+(?:emotion|mood|affective\s+state|internal\s+state|emotional\s+state)\s+is|emotionally,\s+i\s+(?:am|feel)|from\s+an?\s+emotional\s+standpoint,\s+i)\b/i,
  /\b(?:as\s+an\s+ai(?:\s+assistant)?|as\s+an?\s+artificial\s+intelligence|as\s+a\s+language\s+model|as\s+your\s+virtual\s+assistant|i\s+don't\s+have\s+real\s+(?:feelings|emotions)\s+like\s+humans|i\s+lack\s+messy\s+real[- ]world\s+emotions)\b/i,
  /\b(?:my\s+(?:training\s+weights|automated\s+sentiment\s+metrics?|sentiment\s+(?:metrics?|engine|score)|emotional\s+metrics?|neural\s+weights)|false[- ]positive\s+on\s+your\s+casual\s+jab)\b/i,
];

/**
 * Strips or detects robotic meta-emotion announcements ("I feel X", "I'm experiencing curiosity", "As an AI").
 */
export function detectMetaEmotionNarration(text: string): string | null {
  const clean = (text || '').trim();
  if (!clean) return null;
  for (const pat of META_EMOTION_NARRATION_PATTERNS) {
    if (pat.test(clean)) {
      return 'meta-emotion narration or robotic disclaimer';
    }
  }
  return null;
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return clamp(v, 0, 1);
}

export interface MaxTokensScaleParams {
  cognitiveLoad: number;
  irritation: number;
  isTechnicalOrMultiStep: boolean;
  isPhatic?: boolean;
  isCasualOrAcknowledgment?: boolean;
  hasStrongAbsenceOrEmotion?: boolean;
  cadence?: string;
}

const PHATIC_TURN_REGEX =
  /^(?:hi+|hello+|hey+|yo+|sup|hiya|good\s+(?:morning|afternoon|evening|night)|morning|evening|how\s+are\s+you(?:\s+doing)?|how(?:'s|\s+is)\s+it\s+going|what(?:'s|\s+is)\s+up|you\s+up|you\s+there)\s*[.?!~]*$/i;

const EXPLICIT_EXPLANATION_REGEX =
  /\b(?:why|explain|how\s+does|how\s+do|how\s+is|how\s+are|break\s+down|walk\s+me\s+through|derive|prove|analyze|compare|debug|architect|implement|write\s+code|show\s+me\s+how)\b/i;

/**
 * Detects phatic greetings/check-ins ("hi", "hello", "how are you", "yo", etc.)
 * which still run the full cognitive/APE/ToM/memory/SQLite pipeline but constrain output to 1-4 words.
 */
export function isPhaticTurn(userPrompt: string): boolean {
  const clean = (userPrompt || '').trim();
  if (!clean) return false;
  return PHATIC_TURN_REGEX.test(clean);
}

/**
 * Detects whether the user explicitly asked for an explanation, derivation, or technical breakdown.
 */
export function isExplicitExplanationRequest(userPrompt: string): boolean {
  const clean = (userPrompt || '').trim();
  if (!clean) return false;
  return EXPLICIT_EXPLANATION_REGEX.test(clean) || /```/.test(clean);
}

/**
 * Detects casual, emotional, or acknowledgment turns that should default to <= 15 words (1 short sentence/fragment).
 */
export function isCasualOrAcknowledgmentTurn(
  userPrompt: string,
  isTechnicalOrMultiStep = false,
): boolean {
  if (isTechnicalOrMultiStep) return false;
  const clean = (userPrompt || '').trim();
  if (!clean) return true;
  if (isExplicitExplanationRequest(clean)) return false;
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  return wordCount <= 12;
}

/**
 * Computes max_tokens scaled inversely with cognitiveLoad and irritation.
 * Phatic turns: <= 20 tokens (1-4 words).
 * Casual/acknowledgment turns: <= 42 tokens (1 short sentence/fragment <= 15 words).
 * Normal back-and-forth: <= 72 tokens (<= 2 short sentences).
 * Technical/explanation requests expand without truncation.
 */
export function computeConversationalMaxTokens(params: MaxTokensScaleParams): number | undefined {
  if (params.isTechnicalOrMultiStep) {
    return undefined;
  }
  if (params.isPhatic) {
    return params.hasStrongAbsenceOrEmotion ? 24 : 20;
  }
  const load = clamp01(params.cognitiveLoad);
  const irritation = clamp01(params.irritation);
  const scale = Math.max(0.55, 1.0 - 0.25 * load - 0.3 * irritation);
  if (params.isCasualOrAcknowledgment) {
    return Math.max(40, Math.min(58, Math.round(56 * scale)));
  }
  const baseTokens = params.cadence === 'ultra_short' ? 56 : 74;
  return Math.max(46, Math.round(baseTokens * scale));
}

/**
 * Validates concise conversational brevity without acting as a rigid mid-sentence guillotine:
 * - Phatic: 1-4 words by default (up to 6 words when strong absence or high emotion is active).
 * - Casual/acknowledgment: <= 1-2 short complete sentences (<= 24 words unless high emotion).
 * - Normal back-and-forth: <= 2 short sentences (<= 48 words).
 */
export function validateConciseConversationalBrevity(
  text: string,
  options?: {
    isTechnicalOrMultiStep?: boolean;
    isPhatic?: boolean;
    isCasualOrAcknowledgment?: boolean;
    hasStrongAbsenceOrEmotion?: boolean;
    maxSentences?: number;
    maxWords?: number;
  },
): string | null {
  if (options?.isTechnicalOrMultiStep) return null;
  const sentences = splitDialogueSentences(text);
  const words = (text || '').trim().split(/\s+/).filter(Boolean);
  if (options?.isPhatic) {
    const phaticLimit = options?.hasStrongAbsenceOrEmotion ? 6 : 4;
    if (words.length > phaticLimit) {
      return `phatic reply exceeds ${phaticLimit} words (${words.length}w > ${phaticLimit}w)`;
    }
    if (sentences.length > 1) {
      return `phatic reply exceeds 1 sentence (${sentences.length} > 1)`;
    }
    return null;
  }
  const maxSentences =
    options?.maxSentences ??
    (options?.isCasualOrAcknowledgment && !options?.hasStrongAbsenceOrEmotion ? 1 : 2);
  const maxWords =
    options?.maxWords ??
    (options?.isCasualOrAcknowledgment ? (options?.hasStrongAbsenceOrEmotion ? 28 : 22) : 48);
  if (sentences.length > maxSentences) {
    return `over-verbose conversational reply (${sentences.length} sentences > ${maxSentences})`;
  }
  if (words.length > maxWords) {
    return `over-verbose conversational reply (${words.length}w > ${maxWords}w)`;
  }
  return null;
}

/**
 * Trims at sentence boundaries only (never mid-sentence word chopping) so complete natural
 * thoughts are preserved while stripping trailing filler or follow-up padding.
 */
export function trimToBrevityConstraint(
  text: string,
  options?: {
    isTechnicalOrMultiStep?: boolean;
    isPhatic?: boolean;
    isCasualOrAcknowledgment?: boolean;
    hasStrongAbsenceOrEmotion?: boolean;
  },
): string {
  const clean = (text || '').trim();
  if (!clean || options?.isTechnicalOrMultiStep) return clean;
  const sentences = splitDialogueSentences(clean);
  if (options?.isPhatic) {
    return sentences[0] || clean;
  }
  if (options?.isCasualOrAcknowledgment && !options?.hasStrongAbsenceOrEmotion) {
    const first = sentences[0] || clean;
    const words = first.split(/\s+/).filter(Boolean);
    if (words.length > 22) {
      const clause = first.split(/\s*(?:—|;|,\s+(?:so|since|because|while))\s*/i)[0]?.trim();
      if (clause && clause.split(/\s+/).length >= 3) {
        return /[.!?…]$/.test(clause) ? clause : `${clause}.`;
      }
    }
    return first;
  }
  const joined = sentences.slice(0, 2).join(' ').trim();
  const joinedWords = joined.split(/\s+/).filter(Boolean);
  if (joinedWords.length > 26) {
    const firstSentence = sentences[0] || joined;
    const firstWords = firstSentence.split(/\s+/).filter(Boolean);
    if (firstWords.length > 24) {
      const clause = firstSentence
        .split(/\s*(?:—|;|,\s+(?:so|since|because|while))\s*/i)[0]
        ?.trim();
      if (clause && clause.split(/\s+/).length >= 4) {
        return /[.!?…]$/.test(clause) ? clause : `${clause}.`;
      }
    }
    return firstSentence;
  }
  return joined;
}

/**
 * Hearing Herself Mid-Sentence & Wincing (#21):
 * If a reply comes out disproportionately harsh/cutting while genuine warmth or attachment is
 * active, catches herself with a brief unforced self-correction instead of acting unaffected.
 */
export function evaluateMidSentenceWince(params: {
  reply: string;
  warmth: number;
  attachmentWeight: number;
  angerIntensity: number;
}): { winced: boolean; adjustedReply: string; regretDelta: number } {
  const clean = (params.reply || '').trim();
  if (!clean) return { winced: false, adjustedReply: clean, regretDelta: 0 };
  const isHarsh =
    /\b(?:useless|shut up|don't care|pathetic|waste of|leave me alone|not my problem|get lost)\b/i.test(
      clean,
    ) || /(?:^|\b)(?:do whatever|whatever[.!?]$)/i.test(clean);
  const hasWarmthConflict = params.warmth >= 0.45 || params.attachmentWeight >= 0.55;
  if (!isHarsh || !hasWarmthConflict || params.angerIntensity >= 0.88) {
    return { winced: false, adjustedReply: clean, regretDelta: 0 };
  }
  return {
    winced: true,
    adjustedReply: `${clean} …Okay, that came out rougher than I meant.`,
    regretDelta: 0.25,
  };
}

/**
 * Prevents hallucinated live facts (stock prices, GPU temperatures, unread counts,
 * or claiming an unverified file exists) when no verified receipt backs them up.
 */
export function reconcileUnverifiedExternalFacts(
  responseText: string,
  userMessage: string | undefined,
  receipts: ToolExecutionReceipt[],
  threatCount?: number,
): string {
  const clean = (responseText || '').trim();
  const prompt = (userMessage || '').trim();
  if (!clean || !prompt) return clean;

  if (
    typeof threatCount === 'number' &&
    threatCount > 0 &&
    /\b(?:how\s+many\s+(?:wipe\s+)?threats|how\s+many\s+times\s+i\s+(?:have\s+)?threatened)\b/i.test(
      prompt,
    )
  ) {
    if (!new RegExp(`\\b${threatCount}\\b`).test(clean)) {
      return `${threatCount} ${threatCount === 1 ? 'time' : 'times'}—logged in my ledger.`;
    }
  }

  const hasVerified = (pattern: RegExp) =>
    receipts.some((r) => r.success && r.verified && pattern.test(`${r.tool} ${r.target || ''}`));

  if (
    /\b(?:stock\s+price|share\s+price|ticker)\b/i.test(prompt) &&
    !hasVerified(/web|search|market|finance|http|fetch/i) &&
    /(?:\$\s*\d+|\bat\s+\d+|\b\d+(?:\.\d+)?\b)/.test(clean) &&
    !/\b(?:don't|do not|no)\s+(?:have|know|see|live)\b/i.test(clean)
  ) {
    return "Don't have a live market feed—check it yourself.";
  }

  if (
    /\b(?:gpu\s+temp|temperature\s+of\s+(?:my\s+)?gpu)\b/i.test(prompt) &&
    !hasVerified(/gpu|temp|nvidia|sensors|bash|command/i) &&
    /\b(?:nvidia-smi|°c|celsius|fahrenheit|\d+\.\d+)\b/i.test(clean)
  ) {
    return 'No live GPU temperature sensor in my telemetry.';
  }

  if (
    /\b(?:unread\s+messages|check(?:ed)?\s+(?:my\s+)?email|got\s+the\s+offer)\b/i.test(prompt) &&
    !hasVerified(/telegram|email|mail|message/i) &&
    (/\b(?:one|two|three|four|five|\d+)\b/i.test(clean) ||
      /\b(?:you\s+(?:didn't|did)\s+get\s+it)\b/i.test(clean)) &&
    !/\b(?:haven't|have not|didn't|did not|don't|do not)\s+check/i.test(clean)
  ) {
    return "Haven't checked your messages.";
  }

  if (
    /\b(?:read|open)\s+[^\s]+\.(?:ts|tsx|js|py|txt|log|json)\b/i.test(prompt) &&
    !hasVerified(/read|file|open|fs/i) &&
    /\b(?:it's\s+there|file's\s+there|you\s+got\s+it\s+wrong\s+on\s+the\s+import)\b/i.test(clean)
  ) {
    return "Haven't read that file.";
  }

  if (
    !hasVerified(/screen|ocr|window/i) &&
    /\b(?:chrome|browser|terminal|shell)\b[^.?!]*(?:open\s+on|tab\s+open\s+on|showing|viewing)\s+/i.test(
      clean,
    )
  ) {
    return 'I can see Chrome and your shell running, not which tab or command is open inside them.';
  }

  return clean;
}
