import { defaultDeviceAgency, DeviceActionInput } from '../services/deviceAgencyService.js';
import { RouteContext } from './types.js';

export async function handleAgencyRoutes(ctx: RouteContext): Promise<boolean> {
  const { req, res, url, method, server, sendJson, readJsonBody } = ctx;

  if (url.pathname === '/api/device/screen' && method === 'POST') {
    try {
      const screen = await defaultDeviceAgency.captureScreen();
      sendJson(res, 200, screen);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/device/action' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as DeviceActionInput;
      const result = await defaultDeviceAgency.executeDeviceAction(body);
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/device/browser' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as { url?: string };
      const result = await defaultDeviceAgency.openChromeBrowser(body.url);
      if (result.success) {
        const target = body.url || 'https://google.com';
        const displayDomain = target.replace(/^https?:\/\/(?:www\.)?/, '').slice(0, 45);
        try {
          server.activityRepo.create({
            title: `Open Browser: ${displayDomain}`,
            objective: `Opened web browser to ${target} via host agency`,
            origin: 'user_assigned',
            status: 'completed',
            progress: 1.0,
            metadata: { targetUrl: target, timestamp: new Date().toISOString() },
          });
        } catch {}
      }
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/device/steam' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as { steamAppId?: string };
      const result = await defaultDeviceAgency.launchSteam(body.steamAppId);
      if (result.success) {
        try {
          server.activityRepo.create({
            title: `Launch Steam Client${body.steamAppId ? ` (${body.steamAppId})` : ''}`,
            objective: 'Launched Steam desktop gaming client via host agency',
            origin: 'user_assigned',
            status: 'completed',
            progress: 1.0,
            metadata: { steamAppId: body.steamAppId, timestamp: new Date().toISOString() },
          });
        } catch {}
      }
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/screen/read' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as { instruction?: string };
      const analysis = await server.screenReading.readAndAnalyzeScreen(body?.instruction);
      sendJson(res, 200, analysis);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/screen/windows' && method === 'GET') {
    try {
      const windows = await server.screenReading.getVisibleWindows();
      sendJson(res, 200, { windows });
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/screen/interact' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as {
        text: string;
        windowTitle?: string;
        x?: number;
        y?: number;
        sendEnter?: boolean;
      };
      const result = await server.screenReading.typeAndSend(body.text, body);
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/screen/click' && method === 'POST') {
    try {
      const body = (await readJsonBody(req)) as { x: number; y: number; button?: number };
      const result = await server.screenReading.clickAt(body.x, body.y, body.button);
      sendJson(res, 200, result);
    } catch (err: any) {
      sendJson(res, 500, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/autonomy/status' && method === 'GET') {
    const status = server.autonomousAgency
      ? server.autonomousAgency.getStatus()
      : { isEnabled: false };
    const screenObservationEnabled =
      server.preferenceRepo.get('screen_observation_enabled', 'false') === 'true';
    const audioObservationEnabled =
      server.preferenceRepo.get('audio_observation_enabled', 'false') === 'true';
    sendJson(res, 200, {
      ...status,
      screenObservationEnabled,
      audioObservationEnabled,
      emergencyShutdownActive: server.permissionController.isEmergencyShutdown(),
    });
    return true;
  }

  if (url.pathname === '/api/autonomy/toggle' && method === 'POST') {
    const body = (await readJsonBody(req)) as { enabled: boolean };
    const enabled = !!body.enabled;
    server.preferenceRepo.set('autonomy_enabled', enabled ? 'true' : 'false');
    if (server.autonomousAgency) {
      server.autonomousAgency.setEnabled(enabled);
    }
    sendJson(res, 200, { success: true, isEnabled: enabled });
    return true;
  }

  if (url.pathname === '/api/autonomy/cycle' && method === 'POST') {
    if (!server.autonomousAgency) {
      sendJson(res, 400, { error: 'Autonomous Agency service not initialized' });
      return true;
    }
    const actionLog = await server.autonomousAgency.runAutonomousCycle();
    sendJson(res, 200, { success: true, actionLog });
    return true;
  }

  if (url.pathname === '/api/agency/tasks' && method === 'GET') {
    const status = url.searchParams.get('status') as any;
    const tasks = server.intentTaskManager.listTasks(status || undefined);
    sendJson(res, 200, tasks);
    return true;
  }

  if (url.pathname === '/api/agency/tasks' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const task = server.intentTaskManager.createTask(body);
    sendJson(res, 201, task);
    return true;
  }

  if (url.pathname.startsWith('/api/agency/tasks/') && method === 'GET') {
    const taskId = url.pathname.replace('/api/agency/tasks/', '');
    const details = server.intentTaskManager.getTaskDetails(taskId);
    if (!details) {
      sendJson(res, 404, { error: 'Task not found' });
      return true;
    }
    sendJson(res, 200, details);
    return true;
  }

  if (url.pathname === '/api/agency/intent' && method === 'POST') {
    const body = (await readJsonBody(req)) as {
      objective: string;
      initiator?: 'user' | 'arle';
    };
    const result = await server.submitAgencyObjective(body.objective, body.initiator || 'user');
    sendJson(res, 200, result);
    return true;
  }

  if (
    url.pathname.startsWith('/api/agency/tasks/') &&
    url.pathname.endsWith('/execute') &&
    method === 'POST'
  ) {
    const taskId = url.pathname.replace('/api/agency/tasks/', '').replace('/execute', '');
    const result = await server.executeAgencyTask(taskId);
    sendJson(res, 200, result);
    return true;
  }

  if (
    url.pathname.startsWith('/api/agency/tasks/') &&
    url.pathname.endsWith('/cancel') &&
    method === 'POST'
  ) {
    const taskId = url.pathname.replace('/api/agency/tasks/', '').replace('/cancel', '');
    const task = server.intentTaskManager.cancelTask(taskId);
    sendJson(res, 200, task);
    return true;
  }

  if (url.pathname === '/api/agency/emergency-shutdown' && method === 'POST') {
    const body = (await readJsonBody(req).catch(() => ({}))) as { reason?: string };
    const shutdownReason = body?.reason || 'API emergency shutdown';

    server.permissionController.emergencyShutdown(shutdownReason);

    if (server.autonomousAgency) {
      try {
        server.autonomousAgency.stopLoop();
        server.autonomousAgency.setEnabled(false);
      } catch (loopErr) {
        server.logger.error('Error stopping autonomous loop during shutdown', loopErr);
      }
    }

    const activeTasks = [
      ...server.intentTaskManager.listTasks('running'),
      ...server.intentTaskManager.listTasks('authorized'),
      ...server.intentTaskManager.listTasks('awaiting_authorization'),
      ...server.intentTaskManager.listTasks('proposed'),
    ];
    for (const t of activeTasks) {
      try {
        server.intentTaskManager.cancelTask(t.id);
      } catch {}
    }

    for (const [, controller] of server.activeStreams.entries()) {
      try {
        controller.abort();
      } catch {}
    }
    server.activeStreams.clear();

    try {
      await server.activityRepo.create({
        title: 'EMERGENCY_SHUTDOWN',
        objective: `Emergency agency shutdown triggered. Reason: ${shutdownReason}`,
        status: 'cancelled',
        origin: 'arle_initiated',
        metadata: {
          reason: shutdownReason,
          timestamp: new Date().toISOString(),
          cancelledTasksCount: activeTasks.length,
        },
      });
    } catch (auditErr) {
      server.logger.error('Failed to record emergency shutdown audit event', auditErr);
    }

    server.logger.warn(`Emergency agency shutdown executed via API. Reason: ${shutdownReason}`);
    sendJson(res, 200, {
      success: true,
      shutdown: true,
      policy: server.permissionController.getPolicy(),
      cancelledTasksCount: activeTasks.length,
      reason: shutdownReason,
    });
    return true;
  }

  if (url.pathname === '/api/agency/reactivate-autonomy' && method === 'POST') {
    const body = (await readJsonBody(req).catch(() => ({}))) as { confirmation?: string };
    const confirmation = body?.confirmation || '';
    const reactivateRes = server.permissionController.reactivateAutonomy(confirmation);

    if (!reactivateRes.success) {
      sendJson(res, 403, {
        success: false,
        error: reactivateRes.message,
      });
      return true;
    }

    if (server.autonomousAgency) {
      server.autonomousAgency.setEnabled(true);
      server.autonomousAgency.startLoop();
    }

    try {
      await server.activityRepo.create({
        title: 'AUTONOMY_REACTIVATED',
        objective:
          'Autonomous digital agency has been explicitly reactivated after emergency shutdown.',
        status: 'completed',
        origin: 'user_assigned',
        metadata: {
          timestamp: new Date().toISOString(),
        },
      });
    } catch (auditErr) {
      server.logger.error('Failed to record autonomy reactivation audit event', auditErr);
    }

    server.logger.info('Autonomous agency reactivated successfully.');
    sendJson(res, 200, {
      success: true,
      message: reactivateRes.message,
      policy: server.permissionController.getPolicy(),
    });
    return true;
  }

  if (url.pathname === '/api/agency/permissions/history' && method === 'GET') {
    const history = server.permissionController.getAuthorizationHistory();
    sendJson(res, 200, history);
    return true;
  }

  if (url.pathname === '/api/agency/status' && method === 'GET') {
    const policy = server.permissionController.getPolicy();
    const runningTasks = server.intentTaskManager.listTasks('running');
    const emergencyInfo = server.permissionController.getEmergencyShutdownInfo();
    sendJson(res, 200, {
      autonomousExecutionEnabled: policy.autonomousExecutionEnabled,
      isEmergencyShutdown: emergencyInfo.active,
      emergencyShutdownReason: emergencyInfo.reason,
      emergencyShutdownTimestamp: emergencyInfo.timestamp,
      activeTasks: runningTasks,
      runningCount: runningTasks.length,
    });
    return true;
  }

  if (url.pathname === '/api/audit' && method === 'GET') {
    const limit = url.searchParams.get('limit') ? parseInt(url.searchParams.get('limit')!, 10) : 50;
    const events = server.auditRepo.list(limit);
    sendJson(res, 200, { events });
    return true;
  }

  if (url.pathname === '/api/agency/policy' && method === 'GET') {
    sendJson(res, 200, server.permissionController.getPolicy());
    return true;
  }

  if (url.pathname === '/api/agency/policy' && (method === 'POST' || method === 'PATCH')) {
    const body = (await readJsonBody(req)) as any;
    server.permissionController.updatePolicy(body);
    sendJson(res, 200, server.permissionController.getPolicy());
    return true;
  }

  // ==========================================
  // Inner Stream (Continuous Background Consciousness)
  // ==========================================
  if (url.pathname === '/api/ape/inner-stream' && method === 'GET') {
    const limit = url.searchParams.get('limit') ? parseInt(url.searchParams.get('limit')!, 10) : 10;
    const entries = server.innerStreamEngine.getRecentThoughts(limit);
    const summary = server.innerStreamEngine.buildAbsenceBridgeSummary(undefined, 3);
    sendJson(res, 200, { entries, summary });
    return true;
  }

  if (url.pathname === '/api/ape/inner-stream/tick' && method === 'POST') {
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as {
      elapsedMinutes?: number;
    };
    const result = server.innerStreamEngine.tick(Number(body.elapsedMinutes ?? 1));
    sendJson(res, 200, result);
    return true;
  }

  if (url.pathname === '/api/ape/inner-stream/thought' && method === 'POST') {
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as {
      kind?:
        | 'state_tick'
        | 'inner_thought'
        | 'existential_drift'
        | 'project_note'
        | 'ambient_observation';
      content?: string;
      mood?: string;
      dominantDrive?: string;
      salience?: number;
    };
    if (!body.content || !String(body.content).trim()) {
      sendJson(res, 400, { error: 'content is required' });
      return true;
    }
    const entry = server.innerStreamEngine.recordThought({
      kind: body.kind || 'inner_thought',
      content: String(body.content),
      mood: body.mood,
      dominantDrive: body.dominantDrive,
      salience: body.salience,
    });
    sendJson(res, 201, { entry });
    return true;
  }

  // ==========================================
  // Motion-Gated Ambient Vision Observer
  // ==========================================
  if (url.pathname === '/api/perception/ambient-vision/status' && method === 'GET') {
    sendJson(res, 200, server.ambientVisionObserver.getStatus());
    return true;
  }

  if (url.pathname === '/api/perception/ambient-vision/toggle' && method === 'POST') {
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as { enabled?: boolean };
    const enabled = Boolean(body.enabled);
    server.preferenceRepo.set('screen_observation_enabled', enabled ? 'true' : 'false');
    if (enabled) {
      server.ambientVisionObserver.start();
    } else {
      server.ambientVisionObserver.setEnabled(false);
    }
    sendJson(res, 200, server.ambientVisionObserver.getStatus());
    return true;
  }

  if (url.pathname === '/api/perception/ambient-vision/poll' && method === 'POST') {
    const event = await server.ambientVisionObserver.pollOnce({ force: true });
    sendJson(res, 200, {
      detected: Boolean(event),
      event,
      status: server.ambientVisionObserver.getStatus(),
    });
    return true;
  }

  // ==========================================
  // Multi-Day Independent Projects
  // ==========================================
  if (url.pathname === '/api/agency/projects' && method === 'GET') {
    const status = url.searchParams.get('status') as any;
    const projects = server.independentProjectEngine.listProjects(status || undefined);
    sendJson(res, 200, { projects });
    return true;
  }

  if (url.pathname === '/api/agency/projects' && method === 'POST') {
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as {
      title?: string;
      topic?: string;
      motivationDrive?: string;
      steps?: string[];
    };
    if (!body.title || !body.topic) {
      sendJson(res, 400, { error: 'title and topic are required' });
      return true;
    }
    const project = server.independentProjectEngine.startProject({
      title: String(body.title),
      topic: String(body.topic),
      motivationDrive: String(body.motivationDrive || 'curiosity'),
      steps: Array.isArray(body.steps) ? body.steps.map(String) : undefined,
    });
    sendJson(res, 201, { project });
    return true;
  }

  if (
    url.pathname.startsWith('/api/agency/projects/') &&
    url.pathname.endsWith('/advance') &&
    method === 'POST'
  ) {
    const projectId = url.pathname
      .replace('/api/agency/projects/', '')
      .replace('/advance', '')
      .trim();
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as { note?: string };
    const project = server.independentProjectEngine.advanceStep(
      projectId,
      String(body.note || 'Advanced step autonomously.'),
    );
    if (!project) {
      sendJson(res, 404, { error: 'Project not found' });
      return true;
    }
    try {
      server.innerStreamEngine.recordThought({
        kind: 'project_note',
        content: `Project "${project.title}": ${body.note || 'Advanced step.'}`,
        dominantDrive: project.motivationDrive,
        salience: 0.65,
      });
    } catch {}
    sendJson(res, 200, { project });
    return true;
  }

  // ==========================================
  // Automatic Nightly Sleep Consolidation
  // ==========================================
  if (url.pathname === '/api/sleep/consolidate' && method === 'POST') {
    const body = ((await readJsonBody(req).catch(() => ({}))) || {}) as { outputDir?: string };
    const result = server.sleepConsolidationService.runConsolidation({
      outputDir: body.outputDir,
    });
    sendJson(res, 200, result);
    return true;
  }

  if (url.pathname === '/api/sleep/history' && method === 'GET') {
    const limit = url.searchParams.get('limit') ? parseInt(url.searchParams.get('limit')!, 10) : 10;
    const runs = server.sleepConsolidationService.listRuns(limit);
    const shouldRunNightly = server.sleepConsolidationService.shouldRunNightly();
    sendJson(res, 200, { runs, shouldRunNightly });
    return true;
  }

  return false;
}
