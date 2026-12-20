import {
  CancelInferenceInputSchema,
  UpdateInferenceConfigInputSchema,
} from '@arletex/contracts';
import { RouteContext } from './types.js';

export async function handleModelRoutes(ctx: RouteContext): Promise<boolean> {
  const { req, res, url, method, server, sendJson, readJsonBody } = ctx;

  if (url.pathname === '/api/models' && method === 'GET') {
    const installedOnly = url.searchParams.get('installed') === 'true';
    const models = server.modelRegistry.listModels(installedOnly);
    sendJson(res, 200, { models });
    return true;
  }

  if (url.pathname === '/api/models/active' && method === 'GET') {
    const activeModelId =
      server.preferenceRepo.get('active_model_name') || server.config.inference.defaultModelId;
    const resolution = server.modelRegistry.resolveModel(
      activeModelId,
      server.config.inference.fallbackModelId,
      server.config.inference.provider,
    );
    sendJson(res, 200, resolution);
    return true;
  }

  if (url.pathname === '/api/models/resolve' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const requested = body.modelId || server.config.inference.defaultModelId;
    const fallback = body.fallbackModelId || server.config.inference.fallbackModelId;
    const resolution = server.modelRegistry.resolveModel(
      requested,
      fallback,
      server.config.inference.provider,
    );
    sendJson(res, 200, resolution);
    return true;
  }

  if (url.pathname === '/api/models/benchmarks' && method === 'GET') {
    const candA = url.searchParams.get('candidateA') || 'Arle-9B-Q4_K_M';
    const candB = url.searchParams.get('candidateB') || 'Qwen3.5-9B-Heretic-Q4_K_M';
    try {
      const comparison = server.modelRegistry.compareCandidates(candA, candB);
      sendJson(res, 200, comparison);
    } catch (err: any) {
      sendJson(res, 400, { error: err.message });
    }
    return true;
  }

  if (url.pathname === '/api/models/validate-vision' && method === 'POST') {
    const body = (await readJsonBody(req)) as any;
    const modelId = body.modelId || 'Qwen3.5-9B-Heretic-Q4_K_M';
    const validation = server.modelRegistry.validateVisionProjector(modelId);
    sendJson(res, 200, validation);
    return true;
  }

  if (url.pathname === '/api/inference/health' && method === 'GET') {
    const health = await server.checkInferenceHealth();
    sendJson(res, 200, health);
    return true;
  }

  if (url.pathname === '/api/inference/config' && method === 'GET') {
    sendJson(res, 200, server.inferenceGateway.getConfig());
    return true;
  }

  if (url.pathname === '/api/inference/config' && (method === 'POST' || method === 'PATCH')) {
    const body = await readJsonBody(req);
    const validated = UpdateInferenceConfigInputSchema.parse(body);
    const updated = server.updateInferenceConfig(validated);
    sendJson(res, 200, updated);
    return true;
  }

  if (
    (url.pathname === '/api/inference/cancel' || url.pathname === '/api/voice/barge-in') &&
    method === 'POST'
  ) {
    const body = await readJsonBody(req);
    if (url.pathname === '/api/voice/barge-in') {
      const cancelled = server.cancelInference('all');
      sendJson(res, 200, { interrupted: true, cancelled });
      return true;
    }
    const validated = CancelInferenceInputSchema.parse(body);
    const cancelled = server.cancelInference(validated.requestId);
    sendJson(res, 200, { cancelled });
    return true;
  }

  return false;
}
