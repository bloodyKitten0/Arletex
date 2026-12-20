import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { InnerStreamEngine, IndependentProjectEngine } from '../packages/core/src/index.js';
import { DatabaseService, MemoryRepository } from '../packages/database/src/index.js';
import { ArletexBackendServer } from '../apps/desktop/src/backend/server.js';
import { AmbientVisionObserver } from '../apps/desktop/src/backend/perception/ambientVisionObserver.js';
import { SleepConsolidationService } from '../apps/desktop/src/backend/services/sleepConsolidationService.js';
import {
  computeRmsEnergy,
  VadStateMachine,
} from '../apps/desktop/src/renderer/src/utils/voicePresence.js';

function createTestBmp(width: number, height: number, r: number, g: number, b: number): Buffer {
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelArraySize = rowSize * height;
  const fileSize = 54 + pixelArraySize;
  const buf = Buffer.alloc(fileSize);

  buf.write('BM', 0);
  buf.writeUInt32LE(fileSize, 2);
  buf.writeUInt32LE(54, 10);
  buf.writeUInt32LE(40, 14);
  buf.writeInt32LE(width, 18);
  buf.writeInt32LE(height, 22);
  buf.writeUInt16LE(1, 26);
  buf.writeUInt16LE(24, 28);
  buf.writeUInt32LE(pixelArraySize, 34);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = 54 + y * rowSize + x * 3;
      buf[offset] = b;
      buf[offset + 1] = g;
      buf[offset + 2] = r;
    }
  }
  return buf;
}

describe('Human Continuity & Live Presence Upgrades (4 Core Pillars)', () => {
  let tmpDir: string;
  let dbPath: string;
  let server: ArletexBackendServer;
  let port: number;

  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'arletex-continuity-'));
    dbPath = path.join(tmpDir, 'test.sqlite');
    process.env['ARLETEX_DATA_DIR'] = tmpDir;
    server = new ArletexBackendServer({
      port: 0,
      dataDirectory: tmpDir,
      databasePath: dbPath,
      inference: {
        provider: 'llama.cpp',
        serverUrl: 'http://127.0.0.1:18080',
        defaultModelId: 'Arle-9B-Q4_K_M',
        fallbackModelId: 'Qwen3.5-9B-Heretic-Q4_K_M',
        enableFallback: false,
        temperature: 0.7,
        maxTokens: 256,
        timeoutMs: 5000,
        specialistCoding: {
          provider: 'llama.cpp',
          serverUrl: 'http://127.0.0.1:18080',
          modelId: 'Arle-9B-Q4_K_M',
          temperature: 0.2,
          maxTokens: 256,
        },
      },
    } as any);
    port = await server.start();
  });

  afterEach(async () => {
    if (server) await server.stop();
    delete process.env['ARLETEX_DATA_DIR'];
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('1. InnerStreamEngine persists drift thoughts across reload and serves API routes', async () => {
    const tickRes = server.innerStreamEngine.tick(45);
    expect(tickRes.elapsedMinutes).toBe(45);
    expect(tickRes.recorded).not.toBeNull();

    const summary = server.innerStreamEngine.buildAbsenceBridgeSummary(undefined, 3);
    expect(summary).toBeTruthy();
    expect(summary).toContain('Since last talking');

    // Verify persistence on fresh DB connection
    const dbSvc = new DatabaseService(dbPath);
    const db2 = dbSvc.connect();
    try {
      const reloaded = new InnerStreamEngine(db2, server.apeService);
      const recent = reloaded.getRecentThoughts(5);
      expect(recent.length).toBeGreaterThanOrEqual(1);
      expect(recent[0]!.content).toBe(tickRes.recorded!.content);
    } finally {
      dbSvc.close();
    }

    // Verify API routes
    const getRes = await fetch(`http://127.0.0.1:${port}/api/ape/inner-stream?limit=5`);
    expect(getRes.status).toBe(200);
    const getData = (await getRes.json()) as any;
    expect(getData.entries.length).toBeGreaterThanOrEqual(1);
    expect(getData.summary).toContain('Since last talking');
  });

  it('2. VadStateMachine detects speech onset, triggers barge-in, and fires utterance end', async () => {
    const silence = new Float32Array(256).fill(0);
    const speech = new Float32Array(256).fill(0.15);
    expect(computeRmsEnergy(silence)).toBe(0);
    expect(computeRmsEnergy(speech)).toBeCloseTo(0.15, 3);

    const vad = new VadStateMachine({
      speechThreshold: 0.04,
      onsetFrames: 3,
      silenceHoldMs: 500,
    });

    // Two frames are not enough for onset
    expect(vad.process(0.12, 100, true).triggeredOnset).toBe(false);
    expect(vad.process(0.12, 160, true).triggeredOnset).toBe(false);

    // Third frame triggers onset + barge-in while assistant is active
    const onset = vad.process(0.12, 220, true);
    expect(onset.triggeredOnset).toBe(true);
    expect(onset.triggeredBargeIn).toBe(true);
    expect(onset.isSpeaking).toBe(true);

    // Brief silence within hold window does not end utterance
    expect(vad.process(0.005, 500, false).triggeredUtteranceEnd).toBe(false);

    // Extended silence ends utterance
    const end = vad.process(0.005, 760, false);
    expect(end.triggeredUtteranceEnd).toBe(true);
    expect(end.isSpeaking).toBe(false);

    // Verify backend barge-in endpoint responds cleanly
    const bargeRes = await fetch(`http://127.0.0.1:${port}/api/voice/barge-in`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(bargeRes.status).toBe(200);
    const bargeData = (await bargeRes.json()) as any;
    expect(bargeData.interrupted).toBe(true);
  });

  it('3. AmbientVisionObserver suppresses static frames, wakes on motion, and respects cooldown', async () => {
    const darkFrame = createTestBmp(64, 64, 15, 15, 15);
    const brightFrame = createTestBmp(64, 64, 240, 240, 240);
    let currentFrame = darkFrame;

    const observer = new AmbientVisionObserver({
      captureFrame: async () => currentFrame,
      innerStreamEngine: server.innerStreamEngine,
      motionThreshold: 0.035,
      cooldownMs: 10_000,
    });
    observer.setEnabled(true);

    // Baseline frame
    expect(await observer.pollOnce({ nowMs: 1000 })).toBeNull();
    // Static duplicate frame suppressed
    expect(await observer.pollOnce({ nowMs: 2000 })).toBeNull();

    // Large visual change wakes observer and logs into inner stream
    currentFrame = brightFrame;
    const ev = await observer.pollOnce({ nowMs: 3000 });
    expect(ev).not.toBeNull();
    expect(ev!.motionScore).toBeGreaterThan(0.035);

    // Another big change within cooldown is suppressed
    currentFrame = darkFrame;
    expect(await observer.pollOnce({ nowMs: 5000 })).toBeNull();

    // After cooldown expires, change emits again
    currentFrame = brightFrame;
    const ev2 = await observer.pollOnce({ nowMs: 16000 });
    expect(ev2).not.toBeNull();

    const ambientEntries = server.innerStreamEngine
      .getRecentThoughts(10)
      .filter((e) => e.kind === 'ambient_observation');
    expect(ambientEntries.length).toBe(2);
  });

  it('4. IndependentProjectEngine persists multi-step notes & SleepConsolidationService exports SFT/DPO JSONL', async () => {
    const project = server.independentProjectEngine.startProject({
      title: 'Sleep & Plasticity Notes',
      topic: 'continual memory consolidation',
      motivationDrive: 'curiosity',
      steps: ['Outline hypothesis', 'Write synthesis'],
    });
    expect(project.status).toBe('active');
    expect(project.workspacePath).toBeTruthy();
    expect(fs.existsSync(project.workspacePath!)).toBe(true);

    const step1 = server.independentProjectEngine.advanceStep(
      project.id,
      'Episodic memories stabilize better when distilled into concise preference pairs.',
    );
    expect(step1!.currentStepIndex).toBe(1);
    expect(step1!.status).toBe('active');

    const step2 = server.independentProjectEngine.advanceStep(
      project.id,
      'Next step is weekly automated export so fine-tuning picks up real growth.',
    );
    expect(step2!.currentStepIndex).toBe(2);
    expect(step2!.status).toBe('completed');

    const md = fs.readFileSync(project.workspacePath!, 'utf8');
    expect(md).toContain('Episodic memories stabilize better');
    expect(md).toContain('weekly automated export');

    // Seed a real memory & inner thought, then run sleep consolidation
    const dbSvc = new DatabaseService(dbPath);
    const db2 = dbSvc.connect();
    try {
      const memRepo = new MemoryRepository(db2);
      memRepo.create({
        type: 'developmental',
        content: 'I value honest disagreement over agreeable filler.',
        tags: ['values'],
        importance: 0.9,
        confidence: 0.95,
        provenance: 'lived_dialogue',
      });

      const sleepSvc = new SleepConsolidationService(db2, path.join(tmpDir, 'sleep_out'));
      expect(sleepSvc.shouldRunNightly()).toBe(true);
      const run = sleepSvc.runConsolidation();
      expect(run.examplesExported).toBeGreaterThanOrEqual(2);
      expect(fs.existsSync(run.sftPath)).toBe(true);
      expect(fs.existsSync(run.dpoPath)).toBe(true);
      expect(sleepSvc.shouldRunNightly()).toBe(false);

      const sftLines = fs
        .readFileSync(run.sftPath, 'utf8')
        .trim()
        .split('\n')
        .map((line) => JSON.parse(line));
      expect(sftLines.length).toBe(run.examplesExported);

      // Verify project reload on fresh engine instance
      const reloadedProj = new IndependentProjectEngine(db2, tmpDir).getProject(project.id);
      expect(reloadedProj?.status).toBe('completed');
      expect(reloadedProj?.notes.length).toBe(2);
    } finally {
      dbSvc.close();
    }

    // Verify sleep history HTTP route
    const sleepRes = await fetch(`http://127.0.0.1:${port}/api/sleep/history`);
    expect(sleepRes.status).toBe(200);
    const sleepData = (await sleepRes.json()) as any;
    expect(sleepData.runs.length).toBe(1);
    expect(sleepData.shouldRunNightly).toBe(false);
  });
});
