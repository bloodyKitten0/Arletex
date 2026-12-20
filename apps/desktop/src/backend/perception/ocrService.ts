import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  ILogger,
  rootLogger,
  fetchSpecialistWithRetry,
  resolveSpecialistsConfig,
} from '@arletex/core';
import { OcrInspectionResult, OcrTaskType, PerformOcrInput } from '@arletex/contracts';

export class OcrService {
  private logger: ILogger;
  private specialistsUrl: string;

  constructor(specialistsUrl?: string, logger: ILogger = rootLogger) {
    this.specialistsUrl = specialistsUrl || resolveSpecialistsConfig().url;
    this.logger = logger.child('OcrService');
  }

  /**
   * Health and readiness check for OCR specialist model
   */
  public async getStatus(): Promise<{
    status: 'connected' | 'unavailable';
    model: string;
    installed: boolean;
    loaded: boolean;
  }> {
    const res = await fetchSpecialistWithRetry<any>({
      baseUrl: this.specialistsUrl,
      endpointPath: '/health',
      method: 'GET',
      endpointType: 'health',
      retries: 1,
      logger: this.logger,
    });
    if (!res.ok || !res.data) {
      return { status: 'unavailable', model: 'glm-ocr-0.9b', installed: false, loaded: false };
    }
    const data = res.data;
    return {
      status: data.glmOcr ? 'connected' : 'unavailable',
      model: 'glm-ocr-0.9b',
      installed: Boolean(data.modelsInstalled?.glmOcr ?? data.glmOcr),
      loaded: Boolean(data.modelsLoaded?.glmOcr),
    };
  }

  /**
   * Performs optical character recognition and visual structure parsing across:
   * - ordinary text
   * - formulas & mathematical notation
   * - tables & spreadsheets
   * - forms & scanned documents
   *
   * Strict ground-truth:
   * - If image is missing or invalid, fails explicitly with status: 'failed'
   * - If specialist server is offline or fails, returns status: 'unavailable' or 'failed'
   * - Never fabricates fake OCR text
   * - Retains full provenance (mediaId, timestamps, frame offset, image dimensions, prompt)
   */
  public async performOcr(
    input: PerformOcrInput,
    signal?: AbortSignal,
  ): Promise<OcrInspectionResult> {
    const id = crypto.randomUUID();
    const timestamp = new Date().toISOString();
    const task: OcrTaskType = input.task || 'text';

    let imageBase64 = input.imageBase64;
    const sourcePath = input.imagePath;

    // Resolve image from file path if base64 not directly supplied (with strict path containment)
    if (!imageBase64 && sourcePath) {
      try {
        const home = process.env['HOME'] || '';
        const allowedRoots = [
          process.env['ARLETEX_DATA_DIR'] || path.join(home, '.arletex'),
          '/tmp',
          path.join(home, 'Pictures'),
          path.join(home, 'Downloads'),
          path.join(home, 'Videos'),
        ]
          .filter(Boolean)
          .map((r) => path.resolve(r));
        const realSource = fs.existsSync(sourcePath)
          ? fs.realpathSync(sourcePath)
          : path.resolve(sourcePath);
        const isAllowed = allowedRoots.some(
          (root) => realSource === root || realSource.startsWith(root + path.sep),
        );
        if (!isAllowed) {
          return {
            id,
            timestamp,
            mediaId: input.mediaId,
            task,
            status: 'failed',
            text: '',
            model: 'glm-ocr-0.9b',
            confidence: 0,
            provenance: { prompt: input.prompt || task, sourcePath, offsetMs: input.offsetMs },
            error: 'Image path is outside allowed media directories.',
          };
        }
        if (!fs.existsSync(realSource)) {
          return {
            id,
            timestamp,
            mediaId: input.mediaId,
            task,
            status: 'failed',
            text: '',
            model: 'glm-ocr-0.9b',
            confidence: 0,
            provenance: {
              prompt: input.prompt || task,
              sourcePath,
              offsetMs: input.offsetMs,
            },
            error: `Image file does not exist: ${sourcePath}`,
          };
        }
        const fileBuf = await fs.promises.readFile(realSource);
        imageBase64 = fileBuf.toString('base64');
      } catch (readErr: any) {
        return {
          id,
          timestamp,
          mediaId: input.mediaId,
          task,
          status: 'failed',
          text: '',
          model: 'glm-ocr-0.9b',
          confidence: 0,
          provenance: {
            prompt: input.prompt || task,
            sourcePath,
            offsetMs: input.offsetMs,
          },
          error: `Failed to read image file: ${readErr.message}`,
        };
      }
    }

    if (!imageBase64 || imageBase64.trim().length === 0) {
      return {
        id,
        timestamp,
        mediaId: input.mediaId,
        task,
        status: 'failed',
        text: '',
        model: 'glm-ocr-0.9b',
        confidence: 0,
        provenance: {
          prompt: input.prompt || task,
          sourcePath,
          offsetMs: input.offsetMs,
        },
        error: 'Missing image data: neither valid imageBase64 nor readable imagePath provided',
      };
    }

    const res = await fetchSpecialistWithRetry<{
      text?: string;
      task?: string;
      model?: string;
      provenance?: {
        prompt?: string;
        imageDimensions?: { width?: number; height?: number };
      };
    }>({
      baseUrl: this.specialistsUrl,
      endpointPath: '/ocr',
      method: 'POST',
      endpointType: 'ocr',
      body: {
        imageBase64,
        task,
        prompt: input.prompt,
        maxTokens: input.maxTokens || 512,
      },
      signal,
      logger: this.logger,
    });

    if (!res.ok || !res.data) {
      if (res.cancelled) {
        return {
          id,
          timestamp,
          mediaId: input.mediaId,
          task,
          status: 'failed',
          text: '',
          model: 'glm-ocr-0.9b',
          confidence: 0,
          provenance: {
            prompt: input.prompt || task,
            sourcePath,
            offsetMs: input.offsetMs,
          },
          error: 'OCR request was cancelled or aborted.',
        };
      }
      return {
        id,
        timestamp,
        mediaId: input.mediaId,
        task,
        status: res.status === 503 || res.errorCode === 'NETWORK_ERROR' ? 'unavailable' : 'failed',
        text: '',
        model: 'glm-ocr-0.9b',
        confidence: 0,
        provenance: {
          prompt: input.prompt || task,
          sourcePath,
          offsetMs: input.offsetMs,
        },
        error: res.error || 'OCR specialist connection failure',
      };
    }

    const data = res.data;
    return {
      id,
      timestamp,
      mediaId: input.mediaId,
      task,
      status: 'completed',
      text: (data.text || '').trim(),
      model: data.model || 'glm-ocr-0.9b',
      confidence: 0.95,
      provenance: {
        prompt: data.provenance?.prompt || input.prompt || task,
        imageDimensions: data.provenance?.imageDimensions,
        offsetMs: input.offsetMs,
        sourcePath,
      },
    };
  }
}

export const defaultOcrService = new OcrService();
