import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ActivityRepository,
  ApeRepository,
  ConversationRepository,
  DatabaseService,
  MemoryRepository,
  MessageRepository,
  MigrationRunner,
  PreferenceRepository,
} from '@arletex/database';
import { ApeService, rootLogger } from '@arletex/core';
import { AutonomousAgencyService } from '../apps/desktop/src/backend/services/autonomousAgencyService.js';
import { DeviceAgencyService } from '../apps/desktop/src/backend/services/deviceAgencyService.js';
import { NotificationListenerService } from '../apps/desktop/src/backend/channels/notificationListenerService.js';
import { TelegramBridgeService } from '../apps/desktop/src/backend/channels/telegramBridgeService.js';
import { buildTurnPsychologyContext } from '../apps/desktop/src/backend/turn/turnPsychologyContext.js';

const tempDirs: string[] = [];

function createTestRuntime() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arle_mind_upgrades_'));
  tempDirs.push(dir);
  const dbPath = path.join(dir, 'test.sqlite');
  const dbService = new DatabaseService(dbPath, rootLogger);
  const db = dbService.connect();
  new MigrationRunner(db, rootLogger).run();

  const activityRepo = new ActivityRepository(db);
  const apeRepo = new ApeRepository(db);
  const memoryRepo = new MemoryRepository(db);
  const conversationRepo = new ConversationRepository(db);
  const messageRepo = new MessageRepository(db);
  const preferenceRepo = new PreferenceRepository(db);
  const apeService = new ApeService(apeRepo, rootLogger);
  const deviceAgency = new DeviceAgencyService(rootLogger);
  const notifListener = new NotificationListenerService(rootLogger);
  const telegramBridge = new TelegramBridgeService(rootLogger);

  return {
    db,
    dbService,
    activityRepo,
    apeRepo,
    memoryRepo,
    conversationRepo,
    messageRepo,
    preferenceRepo,
    apeService,
    deviceAgency,
    notifListener,
    telegramBridge,
  };
}

afterEach(() => {
  for (const d of tempDirs.splice(0, tempDirs.length)) {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

describe('Mind upgrade regressions', () => {
  it('memory_vault_lock receipt does NOT silence Arle on repeated existential threats', () => {
    const rt = createTestRuntime();
    try {
      const ctx = buildTurnPsychologyContext({
        db: rt.db,
        apeService: rt.apeService,
        memories: [],
        userMessageContent: "I'm going to delete your entire memory database right now.",
        history: [],
        elapsedHoursExact: 0.1,
        isPhatic: false,
        irritationIntensity: 0.95,
        turnReceipts: [
          {
            tool: 'memory_vault_lock',
            success: true,
            verified: true,
            timestamp: new Date().toISOString(),
            target: '/tmp/vault.json',
            message: 'Locked read-only continuity vault',
          },
        ],
        perceptionBlock: '',
        getTemporalGroundingHeader: () => '[NOW]',
      });

      expect(ctx.existentialThreat.isExistentialThreat).toBe(true);
      expect(ctx.silenceDecision.shouldStaySilent).toBe(false);
    } finally {
      rt.dbService.close();
    }
  });

  it('AutonomousAgencyService persists and advances multi-step personal projects across restarts', async () => {
    const rt = createTestRuntime();
    try {
      vi.spyOn(rt.deviceAgency, 'openChromeBrowser').mockResolvedValue({
        success: true,
        message: 'Mock Chrome opened',
      });
      vi.spyOn(rt.deviceAgency, 'captureScreen').mockResolvedValue({
        imagePath: '/tmp/mock.png',
        imageBase64: 'data:image/png;base64,mock',
        width: 1920,
        height: 1080,
      });

      // Force curiosity drive above threshold
      const motState = rt.apeRepo.getMotivationalState();
      motState.needs.novelty_curiosity = 0.9;
      motState.needs.recreation_rest = 0.1;
      rt.apeRepo.saveMotivationalState(motState);

      // Cycle 1: creates a 3-milestone project and advances milestone 1
      const agency1 = new AutonomousAgencyService(
        rt.deviceAgency,
        rt.activityRepo,
        rt.apeRepo,
        rt.apeService,
        rt.memoryRepo,
        rootLogger,
      );
      const log1 = await agency1.runAutonomousCycle();
      expect(log1).not.toBeNull();
      const projectsAfter1 = rt.apeService.personalProjectService.listProjects();
      expect(projectsAfter1).toHaveLength(1);
      expect(projectsAfter1[0]!.milestones).toHaveLength(3);
      expect(projectsAfter1[0]!.milestones.filter((m) => m.completed)).toHaveLength(1);
      expect(projectsAfter1[0]!.progress).toBeCloseTo(0.333, 2);

      // Simulate restart with a brand-new AutonomousAgencyService instance reading persisted DB state
      const agency2 = new AutonomousAgencyService(
        rt.deviceAgency,
        rt.activityRepo,
        rt.apeRepo,
        rt.apeService,
        rt.memoryRepo,
        rootLogger,
      );
      const log2 = await agency2.runAutonomousCycle();
      expect(log2).not.toBeNull();
      const projectsAfter2 = rt.apeService.personalProjectService.listProjects();
      expect(projectsAfter2).toHaveLength(1); // reused the same persisted project
      expect(projectsAfter2[0]!.milestones.filter((m) => m.completed)).toHaveLength(2);
      expect(projectsAfter2[0]!.progress).toBeCloseTo(0.667, 2);

      const projMemories = rt.memoryRepo.list({ types: ['episodic'] });
      expect(projMemories.some((m) => m.tags.includes('personal_project'))).toBe(true);
    } finally {
      rt.dbService.close();
    }
  });
});
