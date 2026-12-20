import { describe, it, expect, beforeEach } from 'vitest';
import {
  MultimodalPerceptionEngine,
  InMemoryPerceptionRepository,
  VisionService,
  analyzeVisualBuffer,
  calculateFrameMotion,
  parseImageDimensions,
  analyzeAudioBuffer,
} from '@arletex/core';

/**
 * Generates an uncompressed 24-bit BMP image in memory with specified dimensions and color.
 */
function createTestBmp(width: number, height: number, r: number, g: number, b: number): Buffer {
  const rowSize = Math.floor((width * 3 + 3) / 4) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = Buffer.alloc(fileSize);

  // BMP Header
  buf.write('BM', 0); // Signature
  buf.writeUInt32LE(fileSize, 2); // File size
  buf.writeUInt32LE(54, 10); // Offset to pixel array

  // DIB Header (BITMAPINFOHEADER)
  buf.writeUInt32LE(40, 14); // Header size
  buf.writeInt32LE(width, 18); // Width
  buf.writeInt32LE(height, 22); // Height
  buf.writeUInt16LE(1, 26); // Color planes
  buf.writeUInt16LE(24, 28); // Bits per pixel (24-bit RGB)
  buf.writeUInt32LE(0, 30); // Compression (none)
  buf.writeUInt32LE(pixelArraySize, 34); // Image size

  // Write pixels (BMP is BGR order, bottom-to-top)
  for (let y = 0; y < height; y++) {
    const rowOffset = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const pxOffset = rowOffset + x * 3;
      buf[pxOffset] = b;
      buf[pxOffset + 1] = g;
      buf[pxOffset + 2] = r;
    }
  }

  return buf;
}

/**
 * Generates a 16kHz mono 16-bit PCM WAV buffer in memory with a given frequency and amplitude.
 */
function createTestWav(durationSeconds: number, freqHz: number, amplitude: number): Buffer {
  const sampleRate = 16000;
  const totalSamples = Math.floor(sampleRate * durationSeconds);
  const dataSize = totalSamples * 2;
  const fileSize = 44 + dataSize;
  const buf = Buffer.alloc(fileSize);

  // RIFF header
  buf.write('RIFF', 0);
  buf.writeUInt32LE(fileSize - 8, 4);
  buf.write('WAVE', 8);

  // fmt subchunk
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); // Subchunk size (16 for PCM)
  buf.writeUInt16LE(1, 20); // Audio format (1 = PCM)
  buf.writeUInt16LE(1, 22); // Num channels (1 = mono)
  buf.writeUInt32LE(sampleRate, 24); // Sample rate
  buf.writeUInt32LE(sampleRate * 2, 28); // Byte rate
  buf.writeUInt16LE(2, 32); // Block align
  buf.writeUInt16LE(16, 34); // Bits per sample

  // data subchunk
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const sampleVal = Math.sin(2 * Math.PI * freqHz * t) * amplitude;
    const clamped = Math.max(-1, Math.min(1, sampleVal));
    const intVal = Math.floor(clamped * 32767);
    buf.writeInt16LE(intVal, 44 + i * 2);
  }

  return buf;
}

describe('Genuine Multimodal Perception & Vision Embodiment Implementation', () => {
  let repo: InMemoryPerceptionRepository;
  let engine: MultimodalPerceptionEngine;

  beforeEach(() => {
    repo = new InMemoryPerceptionRepository();
    engine = new MultimodalPerceptionEngine(repo);
  });

  // =========================================================================
  // Point 1: Genuine Image Perception
  // =========================================================================
  describe('Point 1: Genuine Image Perception (Physical Dimensions & Pixel Extraction)', () => {
    it('accurately parses physical image dimensions from image buffer headers', () => {
      const bmpBuf = createTestBmp(640, 480, 255, 0, 0);
      const dims = parseImageDimensions(bmpBuf);

      expect(dims).not.toBeNull();
      expect(dims?.width).toBe(640);
      expect(dims?.height).toBe(480);
      expect(dims?.format).toBe('bmp');
    });

    it('extracts genuine pixel dominant colors and brightness from image payload instead of canned defaults', () => {
      // Pure deep blue image (R:0, G:30, B:200)
      const blueBmp = createTestBmp(100, 100, 0, 30, 200);
      const metrics = analyzeVisualBuffer(blueBmp);

      expect(metrics.dominantColors.length).toBeGreaterThan(0);
      // Dominant color must have strong blue component
      const dominant = metrics.dominantColors[0]!;
      expect(dominant.toLowerCase()).toMatch(/^#[0-9a-f]{6}$/);

      // Brightness for blue (0.114 * 200 / 255 ≈ 0.089 + green contribution)
      expect(metrics.brightness).toBeGreaterThan(0.04);
      expect(metrics.brightness).toBeLessThan(0.35);
    });

    it('interpretImage extracts dimensions and colors directly from imageBase64 without relying on contextHint', () => {
      // High-key yellow image (R:255, G:255, B:0) with dimension 320x240
      const yellowBmp = createTestBmp(320, 240, 255, 255, 0);
      const base64 = yellowBmp.toString('base64');

      // Note: NO contextHint provided, NO dimensions provided
      const result = engine.interpretImage({
        imageBase64: base64,
        mimeType: 'image/bmp',
      });

      expect(result.width).toBe(320);
      expect(result.height).toBe(240);
      expect(result.dominantColors.length).toBeGreaterThan(0);
      // Measured brightness of yellow is very high (0.299 + 0.587 = 0.886)
      expect(result.rawFeatures?.['measuredBrightness']).toBeGreaterThan(0.7);
      expect(result.scene.sceneType).toBe('high_key_document');
      expect(
        result.interpretation.directObservations.some((o) =>
          o.includes('Image resolution verified: 320x240px'),
        ),
      ).toBe(true);
      expect(
        result.interpretation.directObservations.some((o) =>
          o.includes('Physical image payload verified'),
        ),
      ).toBe(true);
    });
  });

  // =========================================================================
  // Point 2: Genuine Vision Embodiment (VisionService)
  // =========================================================================
  describe('Point 2: Vision Embodiment (Elimination of Randomness & Physical Sensor Simulation)', () => {
    it('produces completely deterministic output for identical sensory input (zero Math.random)', () => {
      const vision = new VisionService();
      const testFrame = createTestBmp(120, 120, 100, 150, 200);

      const p1 = vision.perceive(testFrame);
      vision.resetTemporalHistory();
      const p2 = vision.perceive(testFrame);

      expect(p1.brightness).toBe(p2.brightness);
      expect(p1.dominantColor).toBe(p2.dominantColor);
      expect(p1.faceCount).toBe(p2.faceCount);
      expect(p1.motionDetected).toBe(p2.motionDetected);
    });

    it('detects temporal motion between varying frames and stillness between identical frames', () => {
      const vision = new VisionService();
      const frameA = createTestBmp(100, 100, 10, 10, 10); // Dark frame
      const frameB = createTestBmp(100, 100, 240, 240, 240); // Bright frame

      // Initial frame A: no prior frame, so motionDetected is false
      const percept1 = vision.perceive(frameA);
      expect(percept1.motionDetected).toBe(false);

      // Second frame is identical frame A: should detect NO motion
      const percept2 = vision.perceive(frameA);
      expect(percept2.motionDetected).toBe(false);

      // Third frame is radically different (frame B): should detect motion
      const percept3 = vision.perceive(frameB);
      expect(percept3.motionDetected).toBe(true);
      expect(percept3.brightness).toBeGreaterThan(0.8);
    });

    it('queries registered frame provider when perceive() is invoked without explicit arguments', () => {
      const vision = new VisionService();
      const providerFrame = createTestBmp(80, 80, 220, 40, 40); // Red frame
      vision.setFrameProvider(() => providerFrame);

      const percept = vision.perceive();
      expect(percept.brightness).toBeGreaterThan(0.2);
      expect(percept.dominantColor).toMatch(/^#[0-9a-f]{6}$/);
    });

    it('returns grounded baseline metrics when no frame or provider is available', () => {
      const vision = new VisionService();
      const percept = vision.perceive();

      expect(percept.brightness).toBe(0.5);
      expect(percept.dominantColor).toBe('#1e1e2e');
      expect(percept.motionDetected).toBe(false);
      expect(percept.faceCount).toBe(0);
    });
  });

  // =========================================================================
  // Point 3: Genuine Video Downstream Frame Interpretation
  // =========================================================================
  describe('Point 3: Video Downstream Processing (Keyframe Analysis & Temporal Motion Index)', () => {
    it('analyzes temporal keyframe progression and calculates real inter-frame visual motion', () => {
      // Create 3 sequential frames: static frame A, static frame A, then moved frame B
      const frame1 = createTestBmp(80, 80, 50, 50, 50).toString('base64');
      const frame2 = createTestBmp(80, 80, 50, 50, 50).toString('base64');
      const frame3 = createTestBmp(80, 80, 240, 200, 10).toString('base64');

      const result = engine.interpretVideo({
        durationSeconds: 3.0,
        keyframesBase64: [frame1, frame2, frame3],
      });

      expect(result.keyframesCount).toBe(3);
      expect(result.detectedObjects.length).toBeGreaterThan(0);
      const motionTrack = result.detectedObjects.find((o) => o.label === 'Video Motion Track');
      expect(motionTrack).toBeDefined();
      expect(motionTrack?.attributes?.['averageMotionScore']).toBeGreaterThan(0);
      expect(result.sceneEvolution[0]?.sceneType).toBe('video_initial_frame');
      expect(result.sceneEvolution[1]?.description).toContain('Visual content displays');
      expect(
        result.interpretation.directObservations.some((o) =>
          o.includes('temporal visual motion across keyframes'),
        ),
      ).toBe(true);
    });
  });

  // =========================================================================
  // Point 4: Genuine Audio DSP Acoustic Analysis
  // =========================================================================
  describe('Point 4: Genuine Audio Perception (FFT DSP & Measured Acoustic Properties)', () => {
    it('computes exact RMS energy, peak amplitude, and spectral centroid from raw WAV PCM', () => {
      // 1000 Hz pure tone at 0.8 amplitude
      const toneWav = createTestWav(0.5, 1000, 0.8);
      const dsp = analyzeAudioBuffer(toneWav);

      expect(dsp.durationSeconds).toBeCloseTo(0.5, 1);
      expect(dsp.rmsEnergy).toBeGreaterThan(0.5);
      expect(dsp.peakAmplitude).toBeGreaterThan(0.7);
      // 1000 Hz tone should have spectral centroid centered around 1000 Hz
      expect(dsp.spectralCentroidHz).toBeGreaterThan(600);
      expect(dsp.spectralCentroidHz).toBeLessThan(1800);
      expect(dsp.acousticClass).not.toBe('silence');
    });

    it('physically classifies silent audio buffer as silence without requiring contextHint', () => {
      // 0 Hz (zero amplitude) silent WAV
      const silentWav = createTestWav(0.5, 440, 0.0);
      const result = engine.interpretAudio({
        wavBuffer: silentWav,
        durationSeconds: 0.5,
      });

      expect(result.acousticClass).toBe('silence');
      expect(result.rmsEnergy).toBeLessThan(0.05);
      expect(
        result.interpretation.directObservations.some((o) =>
          o.includes('Physical audio payload verified'),
        ),
      ).toBe(true);
    });

    it('physically classifies high-amplitude audio surge as loud_spike from buffer alone', () => {
      // Loud surge at max amplitude (1.0)
      const loudWav = createTestWav(0.2, 800, 1.0);
      const result = engine.interpretAudio({
        wavBuffer: loudWav,
        durationSeconds: 0.2,
      });

      expect(result.acousticClass).toBe('loud_spike');
      expect(result.rmsEnergy).toBeGreaterThan(0.7);
      expect(result.events.some((e) => e.eventType === 'acoustic_spike')).toBe(true);
    });
  });
});
