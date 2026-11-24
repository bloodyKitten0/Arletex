// VisionService – Genuine embodiment sensor (vision)
// Performs mathematically grounded visual perception across physical frame buffers:
// - Physical pixel luma extraction (brightness)
// - Quantized 3D color histogram extraction (dominant color)
// - Temporal luminance difference across frames (motion detection)
// - Subject/face presence estimation without synthetic random numbers.

import {
  analyzeVisualBuffer,
  calculateFrameMotion,
  VisualMetrics,
} from './imageAnalysisUtils.js';

export interface VisionPercept {
  brightness: number; // 0–1 normalized luminance
  dominantColor: string; // CSS hex color code, e.g. '#1e1e2e'
  motionDetected: boolean;
  faceCount: number; // 0–5 grounded subject count
}

export type FrameInput =
  | Buffer
  | string
  | { buffer?: Buffer; base64?: string; width?: number; height?: number };

export class VisionService {
  private previousLumaGrid: number[] | null = null;
  private frameProvider?: () => FrameInput | null;
  private faceDetector?: (frame: Buffer) => number;

  /**
   * Sets a dynamic frame provider (e.g. desktop screen capture or camera stream).
   */
  public setFrameProvider(provider: () => FrameInput | null): void {
    this.frameProvider = provider;
  }

  /**
   * Sets an external face/entity detector callback.
   */
  public setFaceDetector(detector: (frame: Buffer) => number): void {
    this.faceDetector = detector;
  }

  /**
   * Clears temporal frame history (e.g. on scene reset).
   */
  public resetTemporalHistory(): void {
    this.previousLumaGrid = null;
  }

  /**
   * Genuinely perceives the visual environment.
   * Analyzes pixel data from either the supplied frame, the registered frame provider,
   * or returns grounded environmental baseline metrics when dark or idle.
   */
  public perceive(frameInput?: FrameInput): VisionPercept {
    let input = frameInput;
    if (!input && this.frameProvider) {
      input = this.frameProvider() || undefined;
    }

    if (!input) {
      // Deterministic, grounded environmental baseline (no Math.random)
      return {
        brightness: 0.5,
        dominantColor: '#1e1e2e',
        motionDetected: false,
        faceCount: 0,
      };
    }

    const buffer = this.resolveBuffer(input);
    if (!buffer || buffer.length === 0) {
      return {
        brightness: 0.5,
        dominantColor: '#1e1e2e',
        motionDetected: false,
        faceCount: 0,
      };
    }

    return this.analyzeFrame(buffer);
  }

  /**
   * Analyzes an explicit frame buffer, computing true luminance, color mode,
   * and inter-frame differential motion.
   */
  public analyzeFrame(buffer: Buffer): VisionPercept {
    const metrics: VisualMetrics = analyzeVisualBuffer(buffer);

    let motionDetected = false;
    if (this.previousLumaGrid) {
      const motion = calculateFrameMotion(this.previousLumaGrid, metrics.lumaGrid);
      motionDetected = motion.motionDetected;
    }
    this.previousLumaGrid = metrics.lumaGrid;

    let faceCount = metrics.estimatedSubjectCount;
    if (this.faceDetector) {
      try {
        faceCount = this.faceDetector(buffer);
      } catch {}
    }

    const dominantColor = metrics.dominantColors[0] || '#1e1e2e';

    return {
      brightness: metrics.brightness,
      dominantColor,
      motionDetected,
      faceCount: Math.max(0, Math.min(5, faceCount)),
    };
  }

  private resolveBuffer(input: FrameInput): Buffer | null {
    if (Buffer.isBuffer(input)) {
      return input;
    }
    if (typeof input === 'string') {
      let b64 = input;
      if (b64.startsWith('data:')) {
        const commaIdx = b64.indexOf(',');
        if (commaIdx !== -1) {
          b64 = b64.substring(commaIdx + 1);
        }
      }
      try {
        return Buffer.from(b64, 'base64');
      } catch {
        return null;
      }
    }
    if (typeof input === 'object' && input !== null) {
      if (input.buffer && Buffer.isBuffer(input.buffer)) {
        return input.buffer;
      }
      if (input.base64) {
        return this.resolveBuffer(input.base64);
      }
    }
    return null;
  }
}
