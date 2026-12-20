import {
  analyzeVisualBuffer,
  calculateFrameMotion,
  rootLogger,
  type ILogger,
  type InnerStreamEngine,
} from '@arletex/core';
import { defaultDeviceAgency } from '../services/deviceAgencyService.js';

export interface AmbientVisionEvent {
  timestamp: string;
  brightness: number;
  dominantColor: string;
  motionScore: number;
  summary: string;
}

export interface AmbientVisionObserverOptions {
  captureFrame?: () => Promise<Buffer | null>;
  innerStreamEngine?: InnerStreamEngine | null;
  motionThreshold?: number;
  cooldownMs?: number;
  pollIntervalMs?: number;
  logger?: ILogger;
}

export interface AmbientVisionStatus {
  enabled: boolean;
  isPolling: boolean;
  motionThreshold: number;
  cooldownMs: number;
  pollsCount: number;
  eventsCount: number;
  lastEvent: AmbientVisionEvent | null;
}

export class AmbientVisionObserver {
  private readonly captureFrame: () => Promise<Buffer | null>;
  private readonly innerStreamEngine: InnerStreamEngine | null;
  private readonly motionThreshold: number;
  private readonly cooldownMs: number;
  private readonly pollIntervalMs: number;
  private readonly logger: ILogger;

  private enabled = false;
  private timer: NodeJS.Timeout | null = null;
  private previousLumaGrid: number[] | null = null;
  private lastEventAtMs = 0;
  private pollsCount = 0;
  private eventsCount = 0;
  private lastEvent: AmbientVisionEvent | null = null;
  private isPollingNow = false;
  private listeners: Array<(event: AmbientVisionEvent) => void> = [];

  constructor(options: AmbientVisionObserverOptions = {}) {
    this.captureFrame =
      options.captureFrame ??
      (async () => {
        try {
          const cap = await defaultDeviceAgency.captureScreen();
          if (!cap?.imageBase64) return null;
          const b64 = cap.imageBase64.includes(',')
            ? cap.imageBase64.split(',', 2)[1]!
            : cap.imageBase64;
          return Buffer.from(b64, 'base64');
        } catch {
          return null;
        }
      });
    this.innerStreamEngine = options.innerStreamEngine ?? null;
    this.motionThreshold = options.motionThreshold ?? 0.035;
    this.cooldownMs = options.cooldownMs ?? 15_000;
    this.pollIntervalMs = options.pollIntervalMs ?? 5_000;
    this.logger = (options.logger ?? rootLogger).child('AmbientVisionObserver');
  }

  public onEvent(listener: (event: AmbientVisionEvent) => void): void {
    this.listeners.push(listener);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stop();
    }
  }

  public start(): void {
    if (this.timer) return;
    this.enabled = true;
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.pollIntervalMs);
    this.timer.unref?.();
    this.logger.info(`Ambient vision observer started (${this.pollIntervalMs}ms interval).`);
  }

  public stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  public getStatus(): AmbientVisionStatus {
    return {
      enabled: this.enabled,
      isPolling: this.timer !== null,
      motionThreshold: this.motionThreshold,
      cooldownMs: this.cooldownMs,
      pollsCount: this.pollsCount,
      eventsCount: this.eventsCount,
      lastEvent: this.lastEvent,
    };
  }

  public async pollOnce(opts?: {
    nowMs?: number;
    force?: boolean;
  }): Promise<AmbientVisionEvent | null> {
    if (!this.enabled && !opts?.force) return null;
    if (this.isPollingNow) return null;
    this.isPollingNow = true;

    try {
      const nowMs = opts?.nowMs ?? Date.now();
      const buffer = await this.captureFrame();
      this.pollsCount++;
      if (!buffer || buffer.length === 0) return null;

      const metrics = analyzeVisualBuffer(buffer);
      if (!this.previousLumaGrid) {
        this.previousLumaGrid = metrics.lumaGrid;
        return null;
      }

      const motion = calculateFrameMotion(this.previousLumaGrid, metrics.lumaGrid);
      this.previousLumaGrid = metrics.lumaGrid;

      if (!motion.motionDetected || motion.motionScore < this.motionThreshold) {
        return null;
      }

      if (this.lastEventAtMs > 0 && nowMs - this.lastEventAtMs < this.cooldownMs) {
        return null;
      }

      const dominantColor = metrics.dominantColors[0] || '#1e1e2e';
      const timestamp = new Date(nowMs).toISOString();
      const summary = `Noticed visual change on screen (motion ${motion.motionScore.toFixed(3)}, brightness ${metrics.brightness.toFixed(2)}, dominant ${dominantColor}).`;
      const event: AmbientVisionEvent = {
        timestamp,
        brightness: metrics.brightness,
        dominantColor,
        motionScore: motion.motionScore,
        summary,
      };

      this.lastEventAtMs = nowMs;
      this.eventsCount++;
      this.lastEvent = event;

      if (this.innerStreamEngine) {
        try {
          this.innerStreamEngine.recordThought({
            kind: 'ambient_observation',
            content: summary,
            salience: Math.min(0.85, 0.35 + motion.motionScore),
            metadata: {
              brightness: metrics.brightness,
              dominantColor,
              motionScore: motion.motionScore,
            },
            createdAt: timestamp,
          });
        } catch {}
      }

      for (const listener of this.listeners) {
        try {
          listener(event);
        } catch {}
      }

      return event;
    } finally {
      this.isPollingNow = false;
    }
  }
}
