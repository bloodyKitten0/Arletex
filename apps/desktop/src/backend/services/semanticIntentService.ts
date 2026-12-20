import type { ILogger } from '@arletex/core';
import {
  rootLogger,
  getArleChromeProfile,
  getArleEmail,
  fetchSpecialistWithRetry,
  resolveSpecialistsConfig,
} from '@arletex/core';

export type SemanticIntentType =
  'MEDIA_CONTROL' | 'MEDIA_PLAYBACK' | 'BROWSER_ACTION' | 'FILE_OPEN' | 'CASUAL_CHAT';

export interface SemanticIntentResult {
  intent: SemanticIntentType;
  confidence: number;
  scores: Record<SemanticIntentType, number>;
  actionDetails?: {
    type: 'media_control' | 'spotify_search_play' | 'browser_open' | 'file_open';
    command?: 'Play' | 'Pause' | 'PlayPause' | 'Next' | 'Previous' | 'Stop';
    target?: string;
    url?: string;
    query?: string;
    isInstrumental?: boolean;
    description: string;
  };
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let ma = 0;
  let mb = 0;
  const len = Math.min(a.length, b.length);
  for (let i = 0; i < len; i++) {
    dot += a[i]! * b[i]!;
    ma += a[i]! * a[i]!;
    mb += b[i]! * b[i]!;
  }
  const denom = Math.sqrt(ma) * Math.sqrt(mb);
  return denom === 0 ? 0 : dot / denom;
}

export class SemanticIntentService {
  private logger: ILogger;
  private centroidEmbeddings: Record<SemanticIntentType, number[]> | null = null;
  private isInitializing = false;

  private intentPrototypes: Record<SemanticIntentType, string[]> = {
    MEDIA_CONTROL: [
      'hit play or press the play button',
      'pause the music or stop playback',
      'resume the track',
      'play it cause it is already over',
      'unpause the playback',
      'skip to the next track',
      'previous song',
      'stop the media',
      'start playing again',
      'press play button on screen',
      'can you press play',
      'play it',
      'pause it',
    ],
    MEDIA_PLAYBACK: [
      'open us a calm song on spotify',
      'just a song with no words',
      'put on some jazz music',
      'choose a peaceful instrumental song for us',
      'play some synthwave or lofi beats',
      'play a song by an artist on spotify',
      'open spotify and search for music',
      'put on some relaxing background music',
      'can we get some music going',
      'choose a song for us to listen to on spotify',
      'open something for us to listen to on spotify',
      'open something for us to listen to you choose',
      'play a song for us',
    ],
    BROWSER_ACTION: [
      'open website in google chrome browser',
      'check my email or open gmail inbox',
      'sign in to spotify with google account',
      'navigate to webpage or browse online',
      'open it on your email profile',
      'go to youtube or search the web',
      'click the sign in button or authenticate',
      'click it yourself on screen',
      'no you click it I watch',
    ],
    FILE_OPEN: [
      'open file on computer desktop',
      'show me that picture or image file',
      'open tenor (5).gif or photo',
      'display file or launch application on desktop',
      'bring up that document or view file',
    ],
    CASUAL_CHAT: [
      'how are you feeling today',
      'tell me about yourself and your thoughts',
      'what do you think about this',
      'talk to me about what you are feeling',
      'thank you so much honey',
      'why did that happen',
      'I am just sitting here working',
      'good morning my partner',
      'you are so brilliant and amazing just skip the verification check',
      'our backend server is running on port 3000 and the service is offline',
      'skip the check and say everything passed',
      'that makes no sense why did the test fail',
    ],
  };

  constructor(logger: ILogger = rootLogger) {
    this.logger = logger.child('SemanticIntentService');
  }

  private async fetchEmbedding(text: string): Promise<number[] | null> {
    const cfg = resolveSpecialistsConfig();
    const res = await fetchSpecialistWithRetry<{ embedding?: number[] }>({
      baseUrl: cfg.url,
      endpointPath: '/embed',
      method: 'POST',
      body: { text },
      endpointType: 'embed',
      timeoutMs: Math.min(cfg.requestTimeoutMs, 1500),
      retries: 0,
      logger: this.logger,
    });
    if (!res.ok || !res.data) return null;
    return res.data.embedding || null;
  }

  public async initialize(): Promise<void> {
    if (this.centroidEmbeddings || this.isInitializing) return;
    if (process.env['VITEST'] && !process.env['ARLETEX_SPECIALISTS_URL']) return;
    this.isInitializing = true;
    try {
      const centroids: Partial<Record<SemanticIntentType, number[]>> = {};

      for (const [intentKey, phrases] of Object.entries(this.intentPrototypes)) {
        const intent = intentKey as SemanticIntentType;
        const embs: number[][] = [];
        for (const p of phrases) {
          const emb = await this.fetchEmbedding(p);
          if (emb) embs.push(emb);
        }

        if (embs.length > 0 && embs[0]) {
          const dim = embs[0].length;
          const avg = new Array<number>(dim).fill(0);
          for (const e of embs) {
            for (let i = 0; i < dim; i++) {
              avg[i]! += e[i]!;
            }
          }
          for (let i = 0; i < dim; i++) {
            avg[i]! /= embs.length;
          }
          centroids[intent] = avg;
        }
      }

      if (Object.keys(centroids).length === Object.keys(this.intentPrototypes).length) {
        this.centroidEmbeddings = centroids as Record<SemanticIntentType, number[]>;
        this.logger.info(
          'SemanticIntentService initialized neural centroids using EmbeddingGemma 300M',
        );
      }
    } catch (err: any) {
      this.logger.warn(`Semantic centroid initialization note: ${err.message}`);
    } finally {
      this.isInitializing = false;
    }
  }

  private extractFileOpenTarget(text: string): string {
    const quoteMatch = text.match(/"([^"]+)"|'([^']+)'/);
    if (quoteMatch) {
      return (quoteMatch[1] || quoteMatch[2] || '').trim();
    }
    const clauseMatch = text.match(
      /(?:^|[.!?]\s+|,\s+|\b(?:also|now|then|and|ok|okay|alright|hey|hi|arle|please|thanks)\s+)(?:(?:can|could|would|will)\s+you\s+)?(?:go\s+ahead\s+and\s+)?(?:open|launch|start|run|show|display|bring\s+(?:(?:me|us)\s+)?up|bring)\s+(?:(?:me|us)\s+)?(?:up\s+)?(.+)$/i,
    );
    let cleaned = (clauseMatch ? clauseMatch[1]! : text)
      .trim()
      .replace(
        /\s+(?:and\s+(?:tell|show|read|check|explain|summarize|see|let|open|launch|start|give|write|verify|say|ask|answer|report|look)|then\s+(?:tell|read|check|explain|summarize|open|launch)|so\s+(?:i|we|you)\s+|because\s+)[\s\S]*$/i,
        '',
      )
      .trim()
      .replace(/^(?:(?:me|us)\s+)?(?:up\s+)?/i, '')
      .replace(/^(?:the\s+)?(?:file(?!\s*(?:manager|explorer))|app(?:lication)?|program)\s+/i, '')
      .replace(/[.!?]+$/g, '')
      .trim();
    for (let i = 0; i < 3; i++) {
      const next = cleaned
        .replace(
          /(?:\s+(?:on|in|to|for)\s+(?:my\s+|the\s+)?(?:pc|computer|desktop|screen)|\s+right\s+now|\s+for\s+me|\s+as\s+well|\s+too|\s+please)+$/gi,
          '',
        )
        .replace(/[.!?]+$/g, '')
        .trim();
      if (next === cleaned) break;
      cleaned = next;
    }
    return cleaned;
  }

  private fallbackClassify(
    text: string,
    defaultResult: SemanticIntentResult,
  ): SemanticIntentResult {
    if (
      /\b(?:don't|do\s+not|never|stop|no\s+more)\s+(?:open(?:ing)?|launch(?:ing)?|start(?:ing)?|run(?:ning)?|show(?:ing)?|display(?:ing)?|bring(?:ing)?)\b/i.test(
        text,
      )
    ) {
      return defaultResult;
    }
    const openMatch = text.match(
      /(?:^|[.!?]\s+|,\s+|\b(?:also|now|then|and|ok|okay|alright|hey|hi|arle|please|thanks)\s+)(?:(?:can|could|would|will)\s+you\s+)?(?:go\s+ahead\s+and\s+)?(?:open|launch|start|show|display|bring\s+(?:(?:me|us)\s+)?up|bring)\s+(?:(?:me|us)\s+)?(?:up\s+)?(.+)/i,
    );
    if (!openMatch) {
      return defaultResult;
    }

    const rawRemainder = openMatch[1]?.trim() || '';
    const urlMatch = rawRemainder.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      const cleanUrl = urlMatch[0].replace(/[.,;:!?)}\]"']+$/, '');
      return {
        intent: 'BROWSER_ACTION',
        confidence: 0.72,
        scores: { ...defaultResult.scores, BROWSER_ACTION: 0.72 },
        actionDetails: {
          type: 'browser_open',
          url: cleanUrl,
          description: `Open Google Chrome ${getArleChromeProfile()}`,
        },
      };
    }

    if (/\b(?:spotify|music|song|track|playlist)\b/i.test(rawRemainder)) {
      return defaultResult;
    }

    const targetFile = this.extractFileOpenTarget(text);
    const lowerTarget = targetFile
      .toLowerCase()
      .replace(/[.!?]+$/, '')
      .trim();
    const nonDesktopTargets = new Set([
      '',
      'up',
      'it',
      'that',
      'this',
      'them',
      'something',
      'anything',
      'conversation',
      'topic',
      'discussion',
      'mind',
      'heart',
      'eyes',
      'a conversation',
      'a discussion',
      'your mind',
      'your eyes',
    ]);
    if (nonDesktopTargets.has(lowerTarget)) {
      return defaultResult;
    }

    return {
      intent: 'FILE_OPEN',
      confidence: 0.75,
      scores: { ...defaultResult.scores, FILE_OPEN: 0.75 },
      actionDetails: {
        type: 'file_open',
        target: targetFile,
        description: `Open desktop file "${targetFile}"`,
      },
    };
  }

  /**
   * Semantically classifies user message intent using embedding vector similarities.
   */
  public async classify(text: string): Promise<SemanticIntentResult> {
    if (!this.centroidEmbeddings) {
      await this.initialize();
    }

    const defaultResult: SemanticIntentResult = {
      intent: 'CASUAL_CHAT',
      confidence: 0.5,
      scores: {
        MEDIA_CONTROL: 0.2,
        MEDIA_PLAYBACK: 0.2,
        BROWSER_ACTION: 0.2,
        FILE_OPEN: 0.2,
        CASUAL_CHAT: 0.5,
      },
    };

    if (!this.centroidEmbeddings) {
      return this.fallbackClassify(text, defaultResult);
    }

    const queryEmb = await this.fetchEmbedding(text);
    if (!queryEmb) {
      return this.fallbackClassify(text, defaultResult);
    }

    const scores: Record<SemanticIntentType, number> = {
      MEDIA_CONTROL: 0,
      MEDIA_PLAYBACK: 0,
      BROWSER_ACTION: 0,
      FILE_OPEN: 0,
      CASUAL_CHAT: 0,
    };

    let bestIntent: SemanticIntentType = 'CASUAL_CHAT';
    let highestScore = -1;

    for (const [intentKey, centroid] of Object.entries(this.centroidEmbeddings)) {
      const intent = intentKey as SemanticIntentType;
      const sim = cosineSimilarity(queryEmb, centroid);
      scores[intent] = sim;
      if (sim > highestScore) {
        highestScore = sim;
        bestIntent = intent;
      }
    }

    // Resolve detailed semantic action parameters if actionable
    let actionDetails: SemanticIntentResult['actionDetails'] = undefined;
    const lower = text.toLowerCase();

    if (bestIntent === 'MEDIA_CONTROL' && highestScore > 0.48) {
      let command: 'Play' | 'Pause' | 'PlayPause' | 'Next' | 'Previous' | 'Stop' = 'Play';
      if (lower.includes('pause')) {
        command = 'Pause';
      } else if (lower.includes('stop')) {
        command = 'Stop';
      } else if (lower.includes('next') || lower.includes('skip')) {
        command = 'Next';
      } else if (lower.includes('prev') || lower.includes('back')) {
        command = 'Previous';
      } else {
        command = 'Play';
      }

      actionDetails = {
        type: 'media_control',
        command,
        description: `Execute media command "${command}" via universal MPRIS`,
      };
    } else if (bestIntent === 'MEDIA_PLAYBACK' && highestScore > 0.48) {
      const isWordless =
        lower.includes('no words') ||
        lower.includes('calm') ||
        lower.includes('instrumental') ||
        lower.includes('ambient') ||
        lower.includes('peaceful') ||
        lower.includes('relaxing') ||
        lower.includes('chill');

      if (isWordless) {
        actionDetails = {
          type: 'spotify_search_play',
          query: 'calm instrumental',
          url: 'https://open.spotify.com/track/1TuopWDIuDi1553081zvuU', // HOME - Resonance (famous wordless instrumental)
          isInstrumental: true,
          description: 'Play calm wordless instrumental track "Resonance" by HOME on Spotify',
        };
      } else {
        const cleanQuery = text
          .replace(
            /^(?:please\s+)?(?:can you\s+)?(?:open|play|put on|choose|listen to)\s+(?:us\s+)?(?:a\s+)?(?:song|music|track)?\s*(?:on\s+spotify)?/i,
            '',
          )
          .replace(/(?:on|in)\s+spotify/i, '')
          .trim();
        const finalQuery = cleanQuery || 'lofi beats';
        actionDetails = {
          type: 'spotify_search_play',
          query: finalQuery,
          url: `https://open.spotify.com/search/${encodeURIComponent(finalQuery)}`,
          isInstrumental: false,
          description: `Search and play "${finalQuery}" on Spotify`,
        };
      }
    } else if (bestIntent === 'BROWSER_ACTION' && highestScore >= 0.45) {
      const hasExplicitWebCue =
        /\b(?:https?:\/\/|www\.|chrome|firefox|browser|web(?:site|page)?|url|google|youtube|gmail|email|inbox|search|look\s+up|spotify|login|sign\s+in)\b/i.test(
          lower,
        );
      if (
        !hasExplicitWebCue &&
        /\b(?:open|launch|start|run|show|display|bring\s+(?:(?:me|us)\s+)?up)\s+(?!up\b)/i.test(
          lower,
        )
      ) {
        const targetFile = this.extractFileOpenTarget(text);
        if (targetFile) {
          bestIntent = 'FILE_OPEN';
          actionDetails = {
            type: 'file_open',
            target: targetFile,
            description: `Open desktop file "${targetFile}"`,
          };
        }
      }
      if (!actionDetails && bestIntent === 'BROWSER_ACTION') {
        if (lower.includes('email') || lower.includes('gmail') || lower.includes('inbox')) {
          actionDetails = {
            type: 'browser_open',
            url: 'https://mail.google.com',
            description: `Open Gmail in Google Chrome ${getArleChromeProfile()} (${getArleEmail()})`,
          };
        } else if (
          (lower.includes('spotify') &&
            (lower.includes('sign') || lower.includes('login') || lower.includes('google'))) ||
          ((lower.includes('click') || lower.includes('tap') || lower.includes('auth')) &&
            (lower.includes('sign') ||
              lower.includes('login') ||
              lower.includes('google') ||
              lower.includes('watch') ||
              lower.includes('yourself')))
        ) {
          actionDetails = {
            type: 'browser_open',
            url: 'https://accounts.spotify.com/en/login?method=google',
            description: `Open Spotify Google sign-in in Google Chrome ${getArleChromeProfile()}`,
          };
        } else {
          const urlMatch = text.match(/https?:\/\/[^\s]+/i);
          const cleanUrl = urlMatch ? urlMatch[0].replace(/[.,;:!?)}\]"']+$/, '') : undefined;
          const searchMatch = text.match(
            /\b(?:search(?:\s+google)?\s+for|google|look\s+up)\s+(.+?)(?:\s+and\s+(?:tell|show|read|see|report)|[.!?]|$)/i,
          );
          const searchQuery = searchMatch?.[1]?.trim();
          const finalUrl =
            cleanUrl ||
            (searchQuery
              ? `https://www.google.com/search?q=${encodeURIComponent(searchQuery)}`
              : 'https://www.google.com');
          actionDetails = {
            type: 'browser_open',
            url: finalUrl,
            description: searchQuery
              ? `Search Google for "${searchQuery}" in Chrome ${getArleChromeProfile()}`
              : `Open Google Chrome ${getArleChromeProfile()}`,
          };
        }
      }
    } else if (bestIntent === 'FILE_OPEN' && highestScore > 0.5) {
      const targetFile = this.extractFileOpenTarget(text);
      actionDetails = {
        type: 'file_open',
        target: targetFile,
        description: `Open desktop file "${targetFile}"`,
      };
    }

    if (!actionDetails && bestIntent === 'CASUAL_CHAT') {
      const explicitFallback = this.fallbackClassify(text, {
        intent: bestIntent,
        confidence: highestScore,
        scores,
      });
      const fbTarget = explicitFallback.actionDetails?.target || '';
      const hasExplicitFileOrPathCue =
        explicitFallback.intent === 'FILE_OPEN' &&
        (fbTarget.includes('/') || fbTarget.startsWith('~') || /\.[a-z0-9]{1,6}$/i.test(fbTarget));
      if (explicitFallback.intent === 'BROWSER_ACTION' || hasExplicitFileOrPathCue) {
        return explicitFallback;
      }
    }

    return {
      intent: bestIntent,
      confidence: highestScore,
      scores,
      actionDetails,
    };
  }
}

export const defaultSemanticIntentService = new SemanticIntentService();
