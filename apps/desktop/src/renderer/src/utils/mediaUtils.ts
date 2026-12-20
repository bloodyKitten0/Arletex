// Media Utilities for Audio & Image processing in Arletex Renderer

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const cleanBase64 = base64.includes(',') ? base64.split(',')[1]! : base64;
  const byteCharacters = atob(cleanBase64.trim());
  const byteNumbers = new Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1] || '';
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

let activeAudioElement: HTMLAudioElement | null = null;
let activeQueueId = 0;
let cancelActivePlayback: (() => void) | null = null;
let activeStreamingPlayer: StreamingVoicePlayer | null = null;
let sharedAudioContext: AudioContext | null = null;

function warmAudioContext(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
      sharedAudioContext = new AudioCtx();
    }
    if (sharedAudioContext.state === 'suspended') {
      void sharedAudioContext.resume();
    }
  } catch {}
}

export function stopCurrentAudio(): void {
  activeQueueId++;
  if (activeStreamingPlayer) {
    try {
      activeStreamingPlayer.stop();
    } catch {}
    activeStreamingPlayer = null;
  }
  if (cancelActivePlayback) {
    try {
      cancelActivePlayback();
    } catch {}
    cancelActivePlayback = null;
  }
  if (activeAudioElement) {
    try {
      activeAudioElement.pause();
      activeAudioElement.src = '';
      activeAudioElement.currentTime = 0;
    } catch {}
    activeAudioElement = null;
  }
}

export async function playWavBase64(base64: string): Promise<HTMLAudioElement> {
  stopCurrentAudio();
  const queueId = ++activeQueueId;
  const dataUrl = base64.startsWith('data:') ? base64 : `data:audio/wav;base64,${base64}`;
  const audio = new Audio(dataUrl);
  activeAudioElement = audio;

  return new Promise((resolve, reject) => {
    cancelActivePlayback = () => {
      try {
        audio.pause();
        audio.src = '';
      } catch {}
      if (activeAudioElement === audio) activeAudioElement = null;
      resolve(audio);
    };

    audio.onended = () => {
      if (activeAudioElement === audio) activeAudioElement = null;
      resolve(audio);
    };
    audio.onerror = (e) => {
      if (activeAudioElement === audio) activeAudioElement = null;
      reject(e);
    };
    audio.play().catch((err) => {
      if (activeAudioElement === audio) activeAudioElement = null;
      if (queueId === activeQueueId) {
        reject(err);
      } else {
        resolve(audio);
      }
    });
  });
}

export interface SpeechChunk {
  text: string;
  tone?: string;
  leadPaddingMs: number;
}

export function cleanTextForSpeech(text: string): string {
  return text
    .replace(
      /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu,
      '',
    )
    .replace(/\[(?:action|cmd|tone|thought|mood|emotion|state|register):[^\]]*\]/gi, '')
    .replace(/```[\s\S]*?```/g, 'Code block omitted.')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/^#+\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/^[•\-\*]\s+/gm, '')
    .replace(/—/g, ' — ')
    .replace(/–/g, ' - ')
    .replace(/…/g, '... ')
    .replace(/\.{3,}/g, '... ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function splitIntoSpeechChunks(rawText: string): SpeechChunk[] {
  if (!rawText) return [];

  // Match sentences ending in punctuation or end of string
  const sentenceRegex = /[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g;
  const rawSentences = rawText.match(sentenceRegex) || [rawText];

  const chunks: SpeechChunk[] = [];
  let buffer = '';
  let activeTone: string | undefined = undefined;

  for (const s of rawSentences) {
    let segment = s.trim();
    if (!segment) continue;

    // Detect and extract [tone: ...], [emotion: ...], or [register: ...] tag if present
    const toneMatch = segment.match(/\[(?:tone|emotion|register):\s*([^\]]+)\]/i);
    let segmentTone: string | undefined = activeTone;
    if (toneMatch && toneMatch[1]) {
      segmentTone = toneMatch[1].trim().toLowerCase();
      segment = segment.replace(/\[(?:tone|emotion|register):\s*[^\]]+\]/gi, '').trim();
    }

    const clean = cleanTextForSpeech(segment);
    if (!clean) continue;

    // If tone changed and we already have buffered speech, flush buffer immediately to reflect tone shift
    if (buffer && segmentTone !== activeTone) {
      chunks.push({
        text: buffer,
        tone: activeTone,
        leadPaddingMs: chunks.length === 0 ? 280 : 0,
      });
      buffer = '';
    }
    activeTone = segmentTone;

    if (!buffer) {
      buffer = clean;
    } else if (buffer.length + clean.length < 240) {
      buffer += ' ' + clean;
    } else {
      // Avoid pushing an overly short opening chunk (< 45 chars) by itself
      if (chunks.length === 0 && buffer.length < 45) {
        buffer += ' ' + clean;
      } else {
        chunks.push({
          text: buffer,
          tone: activeTone,
          leadPaddingMs: chunks.length === 0 ? 280 : 0,
        });
        buffer = clean;
      }
    }
  }

  if (buffer) {
    chunks.push({
      text: buffer,
      tone: activeTone,
      leadPaddingMs: chunks.length === 0 ? 280 : 0,
    });
  }

  return chunks;
}

export async function playSpeechQueue(
  chunks: SpeechChunk[],
  synthesizeFn: (
    chunkText: string,
    tone?: string,
    leadPaddingMs?: number,
  ) => Promise<{ audioBase64?: string | null }>,
  onEnd?: () => void,
  onError?: (err: any) => void,
): Promise<void> {
  stopCurrentAudio();
  const queueId = ++activeQueueId;
  let isCancelled = false;

  cancelActivePlayback = () => {
    isCancelled = true;
  };

  if (!chunks.length) {
    if (onEnd) onEnd();
    return;
  }

  // Pre-warm the audio hardware sink to prevent any initial clipping (singleton context)
  warmAudioContext();

  try {
    const firstChunk = chunks[0]!;
    let nextAudioPromise: Promise<{ audioBase64?: string | null }> | null = synthesizeFn(
      firstChunk.text,
      firstChunk.tone,
      firstChunk.leadPaddingMs,
    );

    let playedAnyChunk = false;
    for (let i = 0; i < chunks.length; i++) {
      if (queueId !== activeQueueId || isCancelled) return;

      const currentRes = await nextAudioPromise;
      if (queueId !== activeQueueId || isCancelled) return;

      // Pre-fetch next chunk in background while this one plays
      if (i + 1 < chunks.length) {
        const nextChunk = chunks[i + 1]!;
        nextAudioPromise = synthesizeFn(nextChunk.text, nextChunk.tone, nextChunk.leadPaddingMs);
      } else {
        nextAudioPromise = null;
      }

      if (!currentRes?.audioBase64 || isCancelled) continue;
      playedAnyChunk = true;

      await new Promise<void>((resolve) => {
        if (queueId !== activeQueueId || isCancelled) {
          resolve();
          return;
        }
        const dataUrl = currentRes.audioBase64!.startsWith('data:')
          ? currentRes.audioBase64!
          : `data:audio/wav;base64,${currentRes.audioBase64}`;
        const audio = new Audio(dataUrl);
        activeAudioElement = audio;

        const cleanup = () => {
          if (activeAudioElement === audio) activeAudioElement = null;
          resolve();
        };

        const prevCancel = cancelActivePlayback;
        cancelActivePlayback = () => {
          isCancelled = true;
          try {
            audio.pause();
            audio.src = '';
            audio.currentTime = 0;
          } catch {}
          if (activeAudioElement === audio) activeAudioElement = null;
          if (prevCancel) prevCancel();
          cleanup();
        };

        audio.onended = cleanup;
        audio.onerror = cleanup;
        audio.play().catch(cleanup);
      });
    }
    if (!playedAnyChunk && !isCancelled && chunks.length > 0) {
      if (onError)
        onError(
          new Error('Voice synthesis returned no audio data. Kokoro model may be initializing.'),
        );
    }
  } catch (err) {
    if (onError && !isCancelled) onError(err);
  } finally {
    if (queueId === activeQueueId && !isCancelled) {
      if (onEnd) onEnd();
    }
  }
}

/**
 * Streaming Voice Player — Pipelined sentence-level speech playback.
 * Synthesizes and buffers audio chunks in real time as the assistant generates tokens,
 * eliminating waiting time so the user hears Arle speak on the very first completed sentence.
 */
export class StreamingVoicePlayer {
  private queueId: number;
  private isCancelled = false;
  private isStreamDone = false;
  private orderedSlots: Map<number, HTMLAudioElement | null> = new Map();
  private nextDispatchIndex = 0;
  private nextPlayIndex = 0;
  private isPlaying = false;
  private activeAudio: HTMLAudioElement | null = null;
  private processedCharIndex = 0;
  private activeTone: string | undefined = undefined;
  private chunkCount = 0;
  private synthesizeFn: (
    chunkText: string,
    tone?: string,
    leadPaddingMs?: number,
  ) => Promise<{ audioBase64?: string | null }>;
  private onSpeakingChange?: (isSpeaking: boolean) => void;
  private onEnd?: () => void;
  private onError?: (err: any) => void;
  private activeSynthesesCount = 0;

  constructor(options: {
    synthesizeFn: (
      chunkText: string,
      tone?: string,
      leadPaddingMs?: number,
    ) => Promise<{ audioBase64?: string | null }>;
    onSpeakingChange?: (isSpeaking: boolean) => void;
    onEnd?: () => void;
    onError?: (err: any) => void;
  }) {
    stopCurrentAudio();
    this.queueId = ++activeQueueId;
    this.synthesizeFn = options.synthesizeFn;
    this.onSpeakingChange = options.onSpeakingChange;
    this.onEnd = options.onEnd;
    this.onError = options.onError;
    activeStreamingPlayer = this;

    // Pre-warm audio sink (singleton context)
    warmAudioContext();
  }

  public feedText(fullStreamingText: string): void {
    if (this.isCancelled || this.queueId !== activeQueueId) return;

    const unparsed = fullStreamingText.slice(this.processedCharIndex);
    if (!unparsed) return;

    // Split on sentence-ending punctuation or line breaks
    const sentenceEndRegex = /([^.!?\n]+[.!?\n]+)(?:\s+|$)/g;
    let match: RegExpExecArray | null;
    let lastMatchEnd = 0;

    while ((match = sentenceEndRegex.exec(unparsed)) !== null) {
      const rawChunk = match[1];
      if (rawChunk && rawChunk.trim()) {
        this.dispatchChunk(rawChunk.trim());
      }
      lastMatchEnd = sentenceEndRegex.lastIndex;
    }

    if (lastMatchEnd > 0) {
      this.processedCharIndex += lastMatchEnd;
    }
  }

  public finishStream(finalFullText?: string): void {
    if (this.isCancelled || this.queueId !== activeQueueId) return;
    this.isStreamDone = true;

    if (finalFullText && finalFullText.length > this.processedCharIndex) {
      const remainder = finalFullText.slice(this.processedCharIndex).trim();
      if (remainder) {
        this.dispatchChunk(remainder);
        this.processedCharIndex = finalFullText.length;
      }
    }

    this.checkIfAllCompleted();
  }

  private dispatchChunk(rawText: string): void {
    const toneMatch = rawText.match(/\[(?:tone|emotion|register):\s*([^\]]+)\]/i);
    if (toneMatch && toneMatch[1]) {
      this.activeTone = toneMatch[1].trim().toLowerCase();
      rawText = rawText.replace(/\[(?:tone|emotion|register):\s*[^\]]+\]/gi, '').trim();
    }

    const clean = cleanTextForSpeech(rawText);
    if (!clean || clean.length < 2) return;

    const isFirst = this.chunkCount === 0;
    this.chunkCount++;
    const leadPaddingMs = isFirst ? 250 : 0;
    const tone = this.activeTone;

    const slotIndex = this.nextDispatchIndex++;
    this.activeSynthesesCount++;
    this.onSpeakingChange?.(true);

    this.synthesizeFn(clean, tone, leadPaddingMs)
      .then((res) => {
        this.activeSynthesesCount--;
        if (this.isCancelled || this.queueId !== activeQueueId) return;

        if (res?.audioBase64) {
          const dataUrl = res.audioBase64.startsWith('data:')
            ? res.audioBase64
            : `data:audio/wav;base64,${res.audioBase64}`;
          this.orderedSlots.set(slotIndex, new Audio(dataUrl));
        } else {
          this.orderedSlots.set(slotIndex, null);
        }
        this.playNext();
      })
      .catch((err) => {
        this.activeSynthesesCount--;
        this.orderedSlots.set(slotIndex, null);
        if (this.onError && !this.isCancelled && this.queueId === activeQueueId) {
          this.onError(err);
        }
        this.playNext();
      });
  }

  private playNext(): void {
    if (this.isCancelled || this.queueId !== activeQueueId) return;
    if (this.isPlaying) return;

    while (this.orderedSlots.has(this.nextPlayIndex)) {
      const audio = this.orderedSlots.get(this.nextPlayIndex) ?? null;
      this.orderedSlots.delete(this.nextPlayIndex);
      this.nextPlayIndex++;

      if (!audio) {
        continue;
      }

      this.isPlaying = true;
      this.activeAudio = audio;
      this.onSpeakingChange?.(true);

      const onDone = () => {
        this.isPlaying = false;
        this.activeAudio = null;
        this.playNext();
      };

      audio.onended = onDone;
      audio.onerror = onDone;
      audio.play().catch(onDone);
      return;
    }

    this.checkIfAllCompleted();
  }

  private checkIfAllCompleted(): void {
    if (
      this.isStreamDone &&
      this.activeSynthesesCount === 0 &&
      this.nextPlayIndex >= this.nextDispatchIndex &&
      !this.isPlaying
    ) {
      this.onSpeakingChange?.(false);
      this.onEnd?.();
      if (activeStreamingPlayer === this) {
        activeStreamingPlayer = null;
      }
    }
  }

  public stop(): void {
    this.isCancelled = true;
    if (this.activeAudio) {
      try {
        this.activeAudio.pause();
        this.activeAudio.src = '';
        this.activeAudio.currentTime = 0;
      } catch {}
      this.activeAudio = null;
    }
    this.orderedSlots.clear();
    this.isPlaying = false;
    this.onSpeakingChange?.(false);
  }
}
