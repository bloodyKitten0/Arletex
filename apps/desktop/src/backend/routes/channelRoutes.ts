import os from 'node:os';
import path from 'node:path';
import { WhatsAppConfigSchema, WhatsAppSendInputSchema } from '@arletex/contracts';
import { DeepPsychologyEngine } from '@arletex/core';
import { defaultNotificationListener } from '../channels/notificationListenerService.js';
import { defaultTelegramBridge } from '../channels/telegramBridgeService.js';
import { RouteContext } from './types.js';

export async function handleChannelRoutes(ctx: RouteContext): Promise<boolean> {
  const { req, res, url, method, server, sendJson, readJsonBody, readRawBody } = ctx;

  if (url.pathname === '/api/social/contacts' && (method === 'GET' || method === 'POST')) {
    const deepPsych = new DeepPsychologyEngine({ db: (server.memoryRepo as any).db });
    if (method === 'POST') {
      const body = ((await readJsonBody(req)) || {}) as Record<string, any>;
      const record = deepPsych.recordExternalSocialContact({
        contactKey: String(body.contactKey || ''),
        displayName: String(body.displayName || body.contactKey || 'Unknown'),
        channel: (body.channel as any) || 'email',
        valenceDelta: Number(body.valenceDelta ?? 0),
        impression: String(body.impression || ''),
      });
      sendJson(res, 200, { contact: record });
      return true;
    }
    sendJson(res, 200, { contacts: deepPsych.listExternalSocialContacts(20) });
    return true;
  }

  if (url.pathname === '/api/notifications/status' && method === 'GET') {
    sendJson(res, 200, {
      isRunning: server.notificationListener?.isRunning() ?? false,
    });
    return true;
  }

  if (url.pathname === '/api/notifications/simulate' && method === 'POST') {
    const body = (await readJsonBody(req)) as {
      appName?: string;
      summary?: string;
      body?: string;
    };
    const notif = (server.notificationListener || defaultNotificationListener).simulateNotification(
      body.appName || 'Google Chrome',
      body.summary || 'Proof (Telegram)',
      body.body || 'Hello Arle',
    );
    sendJson(res, 200, { success: true, notification: notif });
    return true;
  }

  if (url.pathname === '/api/telegram/status' && method === 'GET') {
    const status = (server.telegramBridge || defaultTelegramBridge).getStatus();
    sendJson(res, 200, status);
    return true;
  }

  if (url.pathname === '/api/telegram/configure' && method === 'POST') {
    const body = (await readJsonBody(req)) as {
      botToken: string;
      targetChatId?: string;
      allowedChatIds?: (string | number)[];
      allowedUserIds?: number[];
    };
    if (body.botToken) {
      server.preferenceRepo.set('telegram_bot_token', body.botToken.trim());
      if (body.targetChatId) {
        server.preferenceRepo.set('telegram_target_chat_id', body.targetChatId.trim());
      }
      (server.telegramBridge || defaultTelegramBridge).configure(
        body.botToken,
        body.targetChatId,
        body.allowedChatIds,
        body.allowedUserIds,
      );
      void (server.telegramBridge || defaultTelegramBridge).startPolling();
    }
    sendJson(res, 200, {
      success: true,
      status: (server.telegramBridge || defaultTelegramBridge).getStatus(),
    });
    return true;
  }

  if (url.pathname === '/api/telegram/send' && method === 'POST') {
    const body = (await readJsonBody(req)) as { text: string; chatId?: string };
    const targetChatId =
      body.chatId || (server.telegramBridge || defaultTelegramBridge).getStatus().targetChatId;
    if (!targetChatId) {
      sendJson(res, 400, { error: 'No target chat ID provided or saved' });
      return true;
    }
    const sent = await (server.telegramBridge || defaultTelegramBridge).sendMessage(
      targetChatId,
      body.text,
    );
    if (!sent) {
      sendJson(res, 403, {
        success: false,
        error: 'Telegram destination not authorized or failed delivery',
      });
      return true;
    }
    sendJson(res, 200, { success: true });
    return true;
  }

  if (url.pathname.startsWith('/api/telegram/media/') && method === 'GET') {
    const mediaId = url.pathname.replace('/api/telegram/media/', '').trim();
    const media = await server.getTelegramMediaById(mediaId);
    if (!media) {
      sendJson(res, 404, { error: 'Media not found or unapproved' });
      return true;
    }
    sendJson(res, 200, media);
    return true;
  }

  if (url.pathname === '/api/telegram/send-media' && method === 'POST') {
    const body = (await readJsonBody(req)) as {
      type: 'photo' | 'video' | 'audio' | 'voice' | 'document';
      chatId: string | number;
      mediaPath: string;
      caption?: string;
      title?: string;
      performer?: string;
      fileName?: string;
    };
    const bridge = server.telegramBridge || defaultTelegramBridge;
    if (typeof body.mediaPath === 'string' && !/^https?:\/\//i.test(body.mediaPath)) {
      const resolvedMedia = path.resolve(body.mediaPath);
      const allowedRoots = [
        path.resolve(process.env['ARLETEX_DATA_DIR'] || path.join(os.homedir(), '.arletex')),
        path.resolve(os.tmpdir()),
      ];
      const isAllowed = allowedRoots.some(
        (root) => resolvedMedia === root || resolvedMedia.startsWith(root + path.sep),
      );
      if (!isAllowed) {
        sendJson(res, 403, { error: 'mediaPath is outside allowed media directories' });
        return true;
      }
      body.mediaPath = resolvedMedia;
    }
    let sendResult;
    if (body.type === 'photo') {
      sendResult = await bridge.sendPhoto(body.chatId, body.mediaPath, body.caption);
    } else if (body.type === 'video') {
      sendResult = await bridge.sendVideo(body.chatId, body.mediaPath, body.caption);
    } else if (body.type === 'audio') {
      sendResult = await bridge.sendAudio(
        body.chatId,
        body.mediaPath,
        body.caption,
        body.title,
        body.performer,
      );
    } else if (body.type === 'voice') {
      sendResult = await bridge.sendVoice(body.chatId, body.mediaPath, body.caption);
    } else {
      sendResult = await bridge.sendDocument(
        body.chatId,
        body.mediaPath,
        body.caption,
        body.fileName,
      );
    }
    sendJson(res, sendResult.ok ? 200 : 403, sendResult);
    return true;
  }

  if (url.pathname === '/api/telegram/proposals' && method === 'GET') {
    const initiative = server.getTelegramInitiative();
    const proposals = initiative.listProposals();
    const stats = initiative.getDeliveryStats();
    sendJson(res, 200, { success: true, proposals, stats });
    return true;
  }

  if (url.pathname === '/api/telegram/proposals' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const initiative = server.getTelegramInitiative();
    const proposal = initiative.createProposal(body);
    sendJson(res, 201, { success: true, proposal });
    return true;
  }

  if (url.pathname.match(/^\/api\/telegram\/proposals\/[^/]+\/deliver$/) && method === 'POST') {
    const proposalId = url.pathname.split('/')[4]!;
    const initiative = server.getTelegramInitiative();
    const result = await initiative.deliverProposal(proposalId);
    sendJson(res, result.success ? 200 : 422, { success: result.success, result });
    return true;
  }

  if (url.pathname === '/api/telegram/emergency-shutdown' && method === 'POST') {
    const body = (await readJsonBody(req)) as { action?: 'trigger' | 'reset' };
    const initiative = server.getTelegramInitiative();
    if (body.action === 'reset') {
      initiative.resetEmergencyShutdown();
    } else {
      initiative.triggerEmergencyShutdown();
    }
    sendJson(res, 200, {
      success: true,
      isEmergencyShutdownActive: initiative.getEmergencyShutdownStatus(),
    });
    return true;
  }

  if (url.pathname === '/api/whatsapp/status' && method === 'GET') {
    const status = await server.whatsAppAdapter.getStatus();
    sendJson(res, 200, status);
    return true;
  }

  if (url.pathname === '/api/whatsapp/configure' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const validated = WhatsAppConfigSchema.partial().parse(body);
    if (validated.enabled !== undefined) {
      server.preferenceRepo.set('whatsapp_enabled', String(validated.enabled));
    }
    if (validated.baseUrl) {
      server.preferenceRepo.set('whatsapp_base_url', validated.baseUrl.trim());
    }
    if (validated.webhookSecret !== undefined) {
      server.preferenceRepo.set('whatsapp_webhook_secret', validated.webhookSecret.trim());
    }
    if (validated.ownerJid !== undefined) {
      server.preferenceRepo.set('whatsapp_owner_jid', validated.ownerJid.trim());
    }
    if (validated.autoReply !== undefined) {
      server.preferenceRepo.set('whatsapp_auto_reply', String(validated.autoReply));
    }
    server.whatsAppAdapter.updateConfig(validated);
    const status = await server.whatsAppAdapter.getStatus();
    sendJson(res, 200, {
      success: true,
      status,
      config: server.whatsAppAdapter.getConfig(),
    });
    return true;
  }

  if (url.pathname === '/api/whatsapp/webhook' && method === 'POST') {
    const rawBody = await readRawBody(req);
    const sigHeader =
      (req.headers['x-hub-signature-256'] as string) ||
      (req.headers['x-gowa-signature'] as string) ||
      (req.headers['authorization'] as string);
    const result = await server.whatsAppAdapter.processInboundWebhook(rawBody, sigHeader);
    sendJson(res, 200, result);
    return true;
  }

  if (url.pathname === '/api/whatsapp/send' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const input = WhatsAppSendInputSchema.parse(body);
    const result = await server.whatsAppAdapter.sendMessage(input);
    sendJson(res, 200, result);
    return true;
  }

  if (url.pathname === '/api/whatsapp/send-media' && method === 'POST') {
    const body = (await readJsonBody(req)) as {
      recipientJid: string;
      mediaPath: string;
      caption?: string;
      mediaType?: 'image' | 'video' | 'audio' | 'document';
    };
    const input = WhatsAppSendInputSchema.parse({
      recipientJid: body.recipientJid,
      text: body.caption || '',
      mediaPath: body.mediaPath,
      mediaType: body.mediaType || 'document',
    });
    const result = await server.whatsAppAdapter.sendMessage(input);
    sendJson(res, result.success ? 200 : 500, result);
    return true;
  }

  if (url.pathname === '/api/whatsapp/pair' && method === 'POST') {
    const body = (await readJsonBody(req).catch(() => ({}))) as any;
    if (body?.phone) {
      const result = await server.whatsAppAdapter.getPairingCode(body.phone);
      sendJson(res, 200, result);
    } else {
      const result = await server.whatsAppAdapter.getPairingQr();
      sendJson(res, 200, result);
    }
    return true;
  }

  if (url.pathname === '/api/whatsapp/disconnect' && method === 'POST') {
    const ok = await server.whatsAppAdapter.disconnect();
    sendJson(res, 200, { success: ok });
    return true;
  }

  if (url.pathname === '/api/whatsapp/toggle' && method === 'POST') {
    const body = (await readJsonBody(req)) as { enabled: boolean };
    server.whatsAppAdapter.toggleEnabled(body.enabled);
    server.preferenceRepo.set('whatsapp_enabled', String(body.enabled));
    const status = await server.whatsAppAdapter.getStatus();
    sendJson(res, 200, { success: true, status });
    return true;
  }

  return false;
}
