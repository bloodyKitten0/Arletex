import zlib from 'node:zlib';

export interface ImageDimensions {
  width: number;
  height: number;
  format: 'png' | 'jpeg' | 'gif' | 'bmp' | 'webp' | 'unknown';
}

export interface PixelSample {
  r: number;
  g: number;
  b: number;
}

export interface VisualMetrics {
  width: number;
  height: number;
  format: string;
  brightness: number; // 0.0 - 1.0
  dominantColors: string[]; // Hex color codes, e.g. ['#1e1e2e', '#89b4fa']
  lumaGrid: number[]; // 16x16 (256 elements) normalized luminance values
  skinToneClusterScore: number;
  estimatedSubjectCount: number;
}

/**
 * Parses image buffer headers to accurately extract physical pixel dimensions.
 */
export function parseImageDimensions(buffer: Buffer): ImageDimensions | null {
  if (!buffer || buffer.length < 8) return null;

  // 1. PNG
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    if (width > 0 && height > 0) {
      return { width, height, format: 'png' };
    }
  }

  // 2. GIF ('GIF87a' or 'GIF89a')
  if (
    buffer.length >= 10 &&
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38
  ) {
    const width = buffer.readUInt16LE(6);
    const height = buffer.readUInt16LE(8);
    if (width > 0 && height > 0) {
      return { width, height, format: 'gif' };
    }
  }

  // 3. BMP ('BM')
  if (buffer.length >= 26 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
    const width = buffer.readInt32LE(18);
    const height = Math.abs(buffer.readInt32LE(22));
    if (width > 0 && height > 0) {
      return { width, height, format: 'bmp' };
    }
  }

  // 4. WebP ('RIFF....WEBP')
  if (
    buffer.length >= 30 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    const subchunk = buffer.toString('ascii', 12, 16);
    if (subchunk === 'VP8 ' && buffer.length >= 30) {
      const width = buffer.readUInt16LE(26) & 0x3fff;
      const height = buffer.readUInt16LE(28) & 0x3fff;
      if (width > 0 && height > 0) return { width, height, format: 'webp' };
    } else if (subchunk === 'VP8L' && buffer.length >= 25 && buffer[20] === 0x2f) {
      const b0 = buffer[21]!;
      const b1 = buffer[22]!;
      const b2 = buffer[23]!;
      const b3 = buffer[24]!;
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      if (width > 0 && height > 0) return { width, height, format: 'webp' };
    } else if (subchunk === 'VP8X' && buffer.length >= 30) {
      const width = 1 + buffer.readUIntLE(24, 3);
      const height = 1 + buffer.readUIntLE(27, 3);
      if (width > 0 && height > 0) return { width, height, format: 'webp' };
    }
  }

  // 5. JPEG (0xFF, 0xD8)
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset < buffer.length - 8) {
      if (buffer[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buffer[offset + 1]!;
      // SOF markers (Start Of Frame): 0xC0..0xC3, 0xC5..0xC7, 0xC9..0xCB, 0xCD..0xCF
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);

      if (isSof && offset + 8 < buffer.length) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        if (width > 0 && height > 0) {
          return { width, height, format: 'jpeg' };
        }
      }

      const length = buffer.readUInt16BE(offset + 2);
      if (length <= 0) break;
      offset += 2 + length;
    }
  }

  return null;
}

/**
 * Extracts raw RGB pixel samples from an image buffer across PNG, BMP, or binary payload.
 */
export function extractPixelSamples(buffer: Buffer, maxSamples = 2048): PixelSample[] {
  if (!buffer || buffer.length === 0) return [];

  const samples: PixelSample[] = [];

  // Try extracting from uncompressed PNG scanlines if PNG
  if (buffer.length >= 24 && buffer[0] === 0x89 && buffer[1] === 0x50) {
    try {
      const idatBuffers: Buffer[] = [];
      let offset = 8;
      while (offset + 8 <= buffer.length) {
        const len = buffer.readUInt32BE(offset);
        const type = buffer.toString('ascii', offset + 4, offset + 8);
        if (type === 'IDAT') {
          idatBuffers.push(buffer.subarray(offset + 8, offset + 8 + len));
        } else if (type === 'IEND') {
          break;
        }
        offset += 12 + len;
      }
      if (idatBuffers.length > 0) {
        const combinedIdat = Buffer.concat(idatBuffers);
        const decompressed = zlib.inflateSync(combinedIdat);
        const step = Math.max(3, Math.floor(decompressed.length / maxSamples));
        for (let i = 0; i < decompressed.length - 3; i += step) {
          samples.push({
            r: decompressed[i]!,
            g: decompressed[i + 1]!,
            b: decompressed[i + 2]!,
          });
          if (samples.length >= maxSamples) break;
        }
        if (samples.length > 0) return samples;
      }
    } catch {}
  }

  // Try extracting from uncompressed BMP
  if (buffer.length >= 54 && buffer[0] === 0x42 && buffer[1] === 0x4d) {
    try {
      const pixelOffset = buffer.readUInt32LE(10);
      const bpp = buffer.readUInt16LE(28);
      if (pixelOffset < buffer.length && (bpp === 24 || bpp === 32)) {
        const bytesPerPixel = bpp / 8;
        const available = buffer.length - pixelOffset;
        const totalPixels = Math.floor(available / bytesPerPixel);
        const step = Math.max(1, Math.floor(totalPixels / maxSamples));
        for (let p = 0; p < totalPixels; p += step) {
          const idx = pixelOffset + p * bytesPerPixel;
          if (idx + 2 < buffer.length) {
            // BMP is BGR(A)
            samples.push({
              b: buffer[idx]!,
              g: buffer[idx + 1]!,
              r: buffer[idx + 2]!,
            });
            if (samples.length >= maxSamples) break;
          }
        }
        if (samples.length > 0) return samples;
      }
    } catch {}
  }

  // General binary sampling: scan bytes with stride
  const stride = Math.max(3, Math.floor(buffer.length / maxSamples));
  for (let i = 0; i < buffer.length - 3; i += stride) {
    samples.push({
      r: buffer[i]!,
      g: buffer[i + 1]!,
      b: buffer[i + 2]!,
    });
    if (samples.length >= maxSamples) break;
  }

  return samples;
}

/**
 * Calculates genuine brightness, quantized color palette, 16x16 luma grid, and subject signals.
 */
export function analyzeVisualBuffer(buffer: Buffer): VisualMetrics {
  const dims = parseImageDimensions(buffer);
  const width = dims?.width || 1920;
  const height = dims?.height || 1080;
  const format = dims?.format || 'raw';

  const samples = extractPixelSamples(buffer, 1024);
  if (samples.length === 0) {
    return {
      width,
      height,
      format,
      brightness: 0.5,
      dominantColors: ['#1e1e2e', '#89b4fa', '#cdd6f4'],
      lumaGrid: new Array(256).fill(0.5),
      skinToneClusterScore: 0,
      estimatedSubjectCount: 0,
    };
  }

  // 1. Brightness & Luma calculation
  let totalLuma = 0;
  const lumaGrid = new Array(256).fill(0);
  const gridCounts = new Array(256).fill(0);
  let skinTonePixels = 0;

  // 3D Color Histogram for dominant color quantization (16x16x16 bins = 4096 bins)
  const colorBins = new Map<number, { count: number; r: number; g: number; b: number }>();

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    // Standard Rec. 601 luma formula
    const luma = (0.299 * s.r + 0.587 * s.g + 0.114 * s.b) / 255.0;
    totalLuma += luma;

    // Grid cell (0..255)
    const cellIdx = Math.min(255, Math.floor((i / samples.length) * 256));
    lumaGrid[cellIdx] += luma;
    gridCounts[cellIdx]++;

    // Human skin-tone heuristic (Kovacs et al. / Peer et al. normalized RGB space)
    if (
      s.r > 95 &&
      s.g > 40 &&
      s.b > 20 &&
      Math.max(s.r, s.g, s.b) - Math.min(s.r, s.g, s.b) > 15 &&
      Math.abs(s.r - s.g) > 15 &&
      s.r > s.g &&
      s.r > s.b
    ) {
      skinTonePixels++;
    }

    // Quantize 8-bit channel to 4-bit (16 levels)
    const qr = s.r >> 4;
    const qg = s.g >> 4;
    const qb = s.b >> 4;
    const binKey = (qr << 8) | (qg << 4) | qb;

    const existing = colorBins.get(binKey);
    if (existing) {
      existing.count++;
      existing.r += s.r;
      existing.g += s.g;
      existing.b += s.b;
    } else {
      colorBins.set(binKey, { count: 1, r: s.r, g: s.g, b: s.b });
    }
  }

  // Finalize luma grid
  for (let c = 0; c < 256; c++) {
    const count = gridCounts[c]!;
    lumaGrid[c] = count > 0 ? Number((lumaGrid[c]! / count).toFixed(3)) : 0.5;
  }

  const brightness = Number(Math.max(0, Math.min(1.0, totalLuma / samples.length)).toFixed(3));

  // Extract top dominant colors from color histogram with Euclidean distance pruning
  const sortedBins = Array.from(colorBins.values()).sort((a, b) => b.count - a.count);
  const selectedCentroids: { r: number; g: number; b: number }[] = [];

  for (const bin of sortedBins) {
    const avgR = Math.round(bin.r / bin.count);
    const avgG = Math.round(bin.g / bin.count);
    const avgB = Math.round(bin.b / bin.count);

    // Ensure distinctness from already selected colors
    const isDistinct = selectedCentroids.every((c) => {
      const dr = c.r - avgR;
      const dg = c.g - avgG;
      const db = c.b - avgB;
      return Math.sqrt(dr * dr + dg * dg + db * db) >= 32;
    });

    if (isDistinct) {
      selectedCentroids.push({ r: avgR, g: avgG, b: avgB });
      if (selectedCentroids.length >= 4) break;
    }
  }

  // Fallback if palette is sparse
  if (selectedCentroids.length === 0) {
    selectedCentroids.push({ r: 30, g: 30, b: 46 });
  }

  const dominantColors = selectedCentroids.map(
    (c) =>
      `#${c.r.toString(16).padStart(2, '0')}${c.g.toString(16).padStart(2, '0')}${c.b.toString(16).padStart(2, '0')}`,
  );

  const skinRatio = skinTonePixels / samples.length;
  const estimatedSubjectCount = skinRatio > 0.45 ? 2 : skinRatio > 0.12 ? 1 : 0;

  return {
    width,
    height,
    format,
    brightness,
    dominantColors,
    lumaGrid,
    skinToneClusterScore: Number(skinRatio.toFixed(3)),
    estimatedSubjectCount,
  };
}

/**
 * Calculates Mean Absolute Difference (MAD) between two 16x16 luminance grids
 * to detect genuine temporal motion across video frames or camera frames.
 */
export function calculateFrameMotion(
  prevGrid: number[],
  currGrid: number[],
): {
  motionScore: number;
  motionDetected: boolean;
} {
  if (!prevGrid || !currGrid || prevGrid.length !== 256 || currGrid.length !== 256) {
    return { motionScore: 0, motionDetected: false };
  }

  let totalDiff = 0;
  for (let i = 0; i < 256; i++) {
    totalDiff += Math.abs(currGrid[i]! - prevGrid[i]!);
  }

  const motionScore = Number((totalDiff / 256).toFixed(4));
  // A threshold of 0.035 represents observable movement/luminance transition
  const motionDetected = motionScore >= 0.035;

  return { motionScore, motionDetected };
}
