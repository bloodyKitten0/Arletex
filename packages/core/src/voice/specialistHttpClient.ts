import { SpecialistsConfig, SpecialistsConfigSchema } from '@arletex/contracts';
import { ILogger, rootLogger } from '../logger.js';

export type SpecialistEndpointType = 'stt' | 'tts' | 'ocr' | 'embed' | 'health' | 'generic';

export interface SpecialistFetchOptions {
  endpointPath: string;
  baseUrl?: string;
  method?: 'GET' | 'POST';
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
  signal?: AbortSignal;
  endpointType?: SpecialistEndpointType;
  logger?: ILogger;
}

export interface SpecialistFetchResult<T = unknown> {
  ok: boolean;
  status: number;
  data?: T;
  rawText?: string;
  error?: string;
  errorCode?: 'TIMEOUT' | 'ABORTED' | 'HTTP_ERROR' | 'NETWORK_ERROR' | 'INVALID_JSON';
  timedOut: boolean;
  cancelled: boolean;
  attempts: number;
  durationMs: number;
}

function parsePositiveIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeIntEnv(key: string, fallback: number): number {
  const raw = process.env[key];
  if (raw === undefined || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function resolveSpecialistsConfig(
  overrides?: Partial<SpecialistsConfig>,
): SpecialistsConfig {
  const port = process.env['ARLETEX_SPECIALISTS_PORT'] || '39282';
  const defaultUrl = process.env['ARLETEX_SPECIALISTS_URL'] || `http://127.0.0.1:${port}`;
  return SpecialistsConfigSchema.parse({
    url: overrides?.url || defaultUrl,
    requestTimeoutMs:
      overrides?.requestTimeoutMs ?? parsePositiveIntEnv('ARLETEX_SPECIALISTS_TIMEOUT_MS', 30000),
    sttTimeoutMs: overrides?.sttTimeoutMs ?? parsePositiveIntEnv('ARLETEX_STT_TIMEOUT_MS', 25000),
    ttsTimeoutMs: overrides?.ttsTimeoutMs ?? parsePositiveIntEnv('ARLETEX_TTS_TIMEOUT_MS', 35000),
    retries: overrides?.retries ?? parseNonNegativeIntEnv('ARLETEX_SPECIALISTS_RETRIES', 2),
    retryDelayMs:
      overrides?.retryDelayMs ?? parseNonNegativeIntEnv('ARLETEX_SPECIALISTS_RETRY_DELAY_MS', 500),
  });
}

function resolveEndpointTimeout(
  cfg: SpecialistsConfig,
  endpointType: SpecialistEndpointType = 'generic',
  explicitTimeoutMs?: number,
): number {
  if (explicitTimeoutMs && explicitTimeoutMs > 0) return explicitTimeoutMs;
  if (endpointType === 'stt') return cfg.sttTimeoutMs;
  if (endpointType === 'tts') return cfg.ttsTimeoutMs;
  if (endpointType === 'health') return Math.min(cfg.requestTimeoutMs, 5000);
  if (endpointType === 'embed') return Math.min(cfg.requestTimeoutMs, 6000);
  return cfg.requestTimeoutMs;
}

function isTransientHttpStatus(status: number): boolean {
  return status === 408 || status === 429 || status === 502 || status === 503 || status === 504;
}

function isTransientNetworkError(err: unknown): boolean {
  const msg = String((err as any)?.message || err || '').toLowerCase();
  const code = String((err as any)?.code || (err as any)?.cause?.code || '').toUpperCase();
  return (
    code === 'ECONNREFUSED' ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'UND_ERR_CONNECT_TIMEOUT' ||
    code === 'UND_ERR_HEADERS_TIMEOUT' ||
    msg.includes('fetch failed') ||
    msg.includes('econnrefused') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout') ||
    msg.includes('socket hang up') ||
    msg.includes('network') ||
    msg.includes('timeout')
  );
}

async function delayWithSignal(ms: number, signal?: AbortSignal): Promise<boolean> {
  if (ms <= 0) return !signal?.aborted;
  if (signal?.aborted) return false;
  return new Promise<boolean>((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      resolve(false);
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Resilient specialist HTTP client with configurable `.env` timeouts, retries with backoff,
 * AbortSignal propagation, and structured error logging.
 */
export async function fetchSpecialistWithRetry<T = unknown>(
  options: SpecialistFetchOptions,
): Promise<SpecialistFetchResult<T>> {
  const cfg = resolveSpecialistsConfig();
  const logger = (options.logger || rootLogger).child('SpecialistsHttp');
  const baseUrl = (options.baseUrl || cfg.url).replace(/\/+$/, '');
  const endpointPath = options.endpointPath.startsWith('/')
    ? options.endpointPath
    : `/${options.endpointPath}`;
  const fullUrl = `${baseUrl}${endpointPath}`;
  const timeoutMs = resolveEndpointTimeout(cfg, options.endpointType, options.timeoutMs);
  const maxRetries = options.retries ?? cfg.retries;
  const maxAttempts = 1 + Math.max(0, maxRetries);
  const retryDelayMs = options.retryDelayMs ?? cfg.retryDelayMs;

  const overallStart = Date.now();
  let lastError = 'Unknown specialist request error';
  let lastErrorCode: SpecialistFetchResult['errorCode'] = 'NETWORK_ERROR';
  let lastStatus = 0;
  let lastRawText: string | undefined;
  let lastTimedOut = false;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    if (options.signal?.aborted) {
      return {
        ok: false,
        status: 0,
        error: 'Request aborted by caller',
        errorCode: 'ABORTED',
        timedOut: false,
        cancelled: true,
        attempts: attempt - 1,
        durationMs: Date.now() - overallStart,
      };
    }

    const attemptController = new AbortController();
    let timedOutThisAttempt = false;

    const timeoutTimer = setTimeout(() => {
      timedOutThisAttempt = true;
      attemptController.abort(new Error(`Specialist timeout after ${timeoutMs}ms`));
    }, timeoutMs);

    const onCallerAbort = () => {
      attemptController.abort(options.signal?.reason);
    };
    options.signal?.addEventListener('abort', onCallerAbort, { once: true });

    try {
      const res = await fetch(fullUrl, {
        method: options.method || (options.body !== undefined ? 'POST' : 'GET'),
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: attemptController.signal,
      });

      clearTimeout(timeoutTimer);
      lastStatus = res.status;

      const textBody = await res.text();
      lastRawText = textBody;

      if (!res.ok) {
        let extractedError = textBody || res.statusText || `HTTP ${res.status}`;
        try {
          const errJson = JSON.parse(textBody) as { error?: string; detail?: string };
          extractedError = errJson.error || errJson.detail || extractedError;
        } catch {}

        lastError = `Specialist ${endpointPath} returned HTTP ${res.status}: ${extractedError}`;
        lastErrorCode = 'HTTP_ERROR';
        lastTimedOut = false;

        logger.warn(`Specialist HTTP error on ${endpointPath}`, {
          endpoint: fullUrl,
          endpointType: options.endpointType || 'generic',
          attempt,
          maxAttempts,
          statusCode: res.status,
          durationMs: Date.now() - overallStart,
          error: extractedError,
        });

        if (isTransientHttpStatus(res.status) && attempt < maxAttempts) {
          const proceeded = await delayWithSignal(retryDelayMs * attempt, options.signal);
          if (!proceeded) {
            return {
              ok: false,
              status: res.status,
              rawText: lastRawText,
              error: 'Request aborted while backing off for retry',
              errorCode: 'ABORTED',
              timedOut: false,
              cancelled: true,
              attempts: attempt,
              durationMs: Date.now() - overallStart,
            };
          }
          continue;
        }

        break;
      }

      try {
        const parsed = (textBody ? JSON.parse(textBody) : {}) as T;
        return {
          ok: true,
          status: res.status,
          data: parsed,
          rawText: textBody,
          timedOut: false,
          cancelled: false,
          attempts: attempt,
          durationMs: Date.now() - overallStart,
        };
      } catch (jsonErr: any) {
        lastError = `Invalid JSON response from specialist ${endpointPath}: ${jsonErr.message}`;
        lastErrorCode = 'INVALID_JSON';
        logger.error(lastError, {
          endpoint: fullUrl,
          attempt,
          maxAttempts,
          statusCode: res.status,
          durationMs: Date.now() - overallStart,
        });
        break;
      }
    } catch (err: any) {
      clearTimeout(timeoutTimer);

      const callerAborted = Boolean(options.signal?.aborted) && !timedOutThisAttempt;
      if (callerAborted) {
        return {
          ok: false,
          status: 0,
          error: 'Request aborted by caller',
          errorCode: 'ABORTED',
          timedOut: false,
          cancelled: true,
          attempts: attempt,
          durationMs: Date.now() - overallStart,
        };
      }

      const isTimeoutErr =
        timedOutThisAttempt ||
        err?.name === 'TimeoutError' ||
        /timeout/i.test(String(err?.message || ''));

      lastTimedOut = isTimeoutErr;
      lastErrorCode = isTimeoutErr ? 'TIMEOUT' : 'NETWORK_ERROR';
      lastError = isTimeoutErr
        ? `Specialist ${endpointPath} timed out after ${timeoutMs}ms`
        : `Specialist ${endpointPath} connection failed: ${err?.message || String(err)}`;

      logger.warn(`Specialist request attempt failed on ${endpointPath}`, {
        endpoint: fullUrl,
        endpointType: options.endpointType || 'generic',
        attempt,
        maxAttempts,
        timeoutMs,
        timedOut: isTimeoutErr,
        errorCode: (err as any)?.code || (err as any)?.cause?.code || lastErrorCode,
        errorMessage: err?.message || String(err),
        durationMs: Date.now() - overallStart,
      });

      const canRetry = (isTimeoutErr || isTransientNetworkError(err)) && attempt < maxAttempts;
      if (canRetry) {
        const proceeded = await delayWithSignal(retryDelayMs * attempt, options.signal);
        if (!proceeded) {
          return {
            ok: false,
            status: 0,
            error: 'Request aborted while backing off for retry',
            errorCode: 'ABORTED',
            timedOut: lastTimedOut,
            cancelled: true,
            attempts: attempt,
            durationMs: Date.now() - overallStart,
          };
        }
        continue;
      }
      break;
    } finally {
      clearTimeout(timeoutTimer);
      options.signal?.removeEventListener('abort', onCallerAbort);
    }
  }

  logger.error(`Specialist request exhausted retries on ${endpointPath}`, {
    endpoint: fullUrl,
    endpointType: options.endpointType || 'generic',
    attempts: maxAttempts,
    statusCode: lastStatus,
    timedOut: lastTimedOut,
    errorCode: lastErrorCode,
    errorMessage: lastError,
    durationMs: Date.now() - overallStart,
  });

  return {
    ok: false,
    status: lastStatus,
    rawText: lastRawText,
    error: lastError,
    errorCode: lastErrorCode,
    timedOut: lastTimedOut,
    cancelled: false,
    attempts: maxAttempts,
    durationMs: Date.now() - overallStart,
  };
}
