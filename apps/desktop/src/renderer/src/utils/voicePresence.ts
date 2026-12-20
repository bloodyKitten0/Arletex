import { stopCurrentAudio } from './mediaUtils';

export interface VadOptions {
  speechThreshold?: number;
  onsetFrames?: number;
  silenceHoldMs?: number;
}

export interface VadTickResult {
  rms: number;
  isSpeaking: boolean;
  triggeredOnset: boolean;
  triggeredBargeIn: boolean;
  triggeredUtteranceEnd: boolean;
}

export function computeRmsEnergy(samples: Float32Array): number {
  if (!samples || samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i] ?? 0;
    sumSq += s * s;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Pure, DOM-free Voice Activity Detection state machine (unit-testable in Node).
 */
export class VadStateMachine {
  private readonly speechThreshold: number;
  private readonly onsetFrames: number;
  private readonly silenceHoldMs: number;
  private consecutiveSpeechFrames = 0;
  private isSpeaking = false;
  private lastSpeechAtMs = 0;

  constructor(options: VadOptions = {}) {
    this.speechThreshold = options.speechThreshold ?? 0.035;
    this.onsetFrames = Math.max(1, options.onsetFrames ?? 3);
    this.silenceHoldMs = options.silenceHoldMs ?? 850;
  }

  public get speaking(): boolean {
    return this.isSpeaking;
  }

  public reset(): void {
    this.consecutiveSpeechFrames = 0;
    this.isSpeaking = false;
    this.lastSpeechAtMs = 0;
  }

  public process(rms: number, nowMs: number, assistantIsActive: boolean): VadTickResult {
    let triggeredOnset = false;
    let triggeredBargeIn = false;
    let triggeredUtteranceEnd = false;

    if (rms >= this.speechThreshold) {
      this.consecutiveSpeechFrames++;
      this.lastSpeechAtMs = nowMs;
      if (!this.isSpeaking && this.consecutiveSpeechFrames >= this.onsetFrames) {
        this.isSpeaking = true;
        triggeredOnset = true;
        if (assistantIsActive) {
          triggeredBargeIn = true;
        }
      }
    } else {
      this.consecutiveSpeechFrames = 0;
      if (this.isSpeaking && nowMs - this.lastSpeechAtMs >= this.silenceHoldMs) {
        this.isSpeaking = false;
        triggeredUtteranceEnd = true;
      }
    }

    return {
      rms,
      isSpeaking: this.isSpeaking,
      triggeredOnset,
      triggeredBargeIn,
      triggeredUtteranceEnd,
    };
  }
}

export interface VoicePresenceControllerOptions extends VadOptions {
  isAssistantActive: () => boolean;
  onBargeIn?: () => void;
  onSpeechStateChange?: (isUserSpeaking: boolean) => void;
  onTranscript?: (transcript: string) => void;
  onNotice?: (message: string) => void;
}

/**
 * Hands-free always-on local VAD + barge-in controller using browser Web Audio.
 */
export class VoicePresenceController {
  private readonly vad: VadStateMachine;
  private readonly options: VoicePresenceControllerOptions;
  private audioCtx: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private sampleBuffer: Float32Array<ArrayBuffer> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private recorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private isRunning = false;

  constructor(options: VoicePresenceControllerOptions) {
    this.options = options;
    this.vad = new VadStateMachine(options);
  }

  public get running(): boolean {
    return this.isRunning;
  }

  public async start(): Promise<boolean> {
    if (this.isRunning) return true;
    if (!navigator.mediaDevices?.getUserMedia) {
      this.options.onNotice?.('Hands-free voice presence requires microphone access.');
      return false;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      this.mediaStream = stream;
      this.audioCtx = ctx;
      this.analyser = analyser;
      this.sampleBuffer = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      this.isRunning = true;
      this.vad.reset();

      this.pollTimer = setInterval(() => this.tick(), 60);
      return true;
    } catch (err: any) {
      this.options.onNotice?.(err?.message || 'Unable to enable hands-free microphone.');
      this.stop();
      return false;
    }
  }

  private tick(): void {
    if (!this.isRunning || !this.analyser || !this.sampleBuffer) return;
    this.analyser.getFloatTimeDomainData(this.sampleBuffer);
    const rms = computeRmsEnergy(this.sampleBuffer);
    const result = this.vad.process(rms, Date.now(), this.options.isAssistantActive());

    if (result.triggeredBargeIn) {
      stopCurrentAudio();
      void window.arletexApi?.bargeIn?.();
      this.options.onBargeIn?.();
    }

    if (result.triggeredOnset) {
      this.options.onSpeechStateChange?.(true);
      this.startRecordingUtterance();
    }

    if (result.triggeredUtteranceEnd) {
      this.options.onSpeechStateChange?.(false);
      this.stopAndTranscribeUtterance();
    }
  }

  private startRecordingUtterance(): void {
    if (!this.mediaStream || typeof MediaRecorder === 'undefined') return;
    try {
      this.recordedChunks = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = mimeType
        ? new MediaRecorder(this.mediaStream, { mimeType })
        : new MediaRecorder(this.mediaStream);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          this.recordedChunks.push(ev.data);
        }
      };
      recorder.onstop = () => {
        const chunks = this.recordedChunks;
        this.recordedChunks = [];
        if (chunks.length === 0) return;
        const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
        if (blob.size < 256) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64Data = String(reader.result || '');
          try {
            const res = await window.arletexApi?.transcribeAudio?.(base64Data, 'webm');
            const text = res?.success ? res.data?.transcript?.trim() : '';
            if (text) {
              this.options.onTranscript?.(text);
            }
          } catch {}
        };
        reader.readAsDataURL(blob);
      };
      this.recorder = recorder;
      recorder.start(200);
    } catch {}
  }

  private stopAndTranscribeUtterance(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {}
    }
    this.recorder = null;
  }

  public stop(): void {
    this.isRunning = false;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.recorder && this.recorder.state !== 'inactive') {
      try {
        this.recorder.stop();
      } catch {}
    }
    this.recorder = null;
    this.recordedChunks = [];
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioCtx) {
      try {
        void this.audioCtx.close();
      } catch {}
      this.audioCtx = null;
    }
    this.analyser = null;
    this.sampleBuffer = null;
    this.vad.reset();
    this.options.onSpeechStateChange?.(false);
  }
}
