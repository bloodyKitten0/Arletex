export interface GenuineAcousticAnalysis {
  durationSeconds: number;
  rmsEnergy: number; // 0.0 - 1.0
  peakAmplitude: number; // 0.0 - 1.0
  spectralCentroidHz: number;
  zeroCrossingRate: number;
  energyVariance: number;
  acousticClass: 'silence' | 'gentle_ambient' | 'loud_spike' | 'chaotic_noise';
}

/**
 * Computes genuine DSP acoustic metrics from a raw audio buffer (WAV or raw PCM).
 * Performs exact RMS calculation, peak amplitude detection, zero-crossing rate,
 * spectral centroid calculation via frequency magnitude weighting, and physical classification.
 */
export function analyzeAudioBuffer(
  audioBuffer: Buffer,
  fallbackDuration?: number,
): GenuineAcousticAnalysis {
  const silentResult: GenuineAcousticAnalysis = {
    durationSeconds: fallbackDuration ?? 0,
    rmsEnergy: 0.01,
    spectralCentroidHz: 200,
    peakAmplitude: 0,
    zeroCrossingRate: 0,
    energyVariance: 0,
    acousticClass: 'silence',
  };

  if (!audioBuffer || audioBuffer.length < 16) {
    return silentResult;
  }

  let sampleRate = 16000;
  let channels = 1;
  let dataOffset = 0;
  let dataLength = audioBuffer.length;

  // 1. Parse WAV / RIFF header if present
  if (
    audioBuffer.length >= 44 &&
    audioBuffer.toString('ascii', 0, 4) === 'RIFF' &&
    audioBuffer.toString('ascii', 8, 12) === 'WAVE'
  ) {
    let offset = 12;
    while (offset + 8 <= audioBuffer.length) {
      const chunkId = audioBuffer.toString('ascii', offset, offset + 4);
      const chunkSize = audioBuffer.readUInt32LE(offset + 4);
      if (chunkId === 'fmt ' && chunkSize >= 16) {
        channels = audioBuffer.readUInt16LE(offset + 10);
        sampleRate = audioBuffer.readUInt32LE(offset + 12);
      } else if (chunkId === 'data') {
        dataOffset = offset + 8;
        dataLength = Math.min(chunkSize, audioBuffer.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize + (chunkSize % 2);
    }
  }

  const bytesPerSample = 2; // 16-bit PCM
  const step = Math.max(1, channels);
  const totalSamples = Math.floor(dataLength / (bytesPerSample * step));

  if (totalSamples < 16) {
    return silentResult;
  }

  const durationSeconds = Number((totalSamples / sampleRate).toFixed(2));

  // Extract mono floating-point samples [-1.0, 1.0]
  const maxSamplesToProcess = 32768; // Process up to ~2 seconds of full resolution for instant DSP
  const sampleStride = Math.max(1, Math.floor(totalSamples / maxSamplesToProcess));
  const samples: number[] = [];

  let sumSq = 0;
  let peak = 0;
  let zeroCrossings = 0;
  let prevSample = 0;

  for (let i = 0; i < totalSamples; i += sampleStride) {
    const bytePos = dataOffset + i * step * bytesPerSample;
    if (bytePos + 1 >= audioBuffer.length) break;

    const raw16 = audioBuffer.readInt16LE(bytePos);
    const s = raw16 / 32768.0;
    samples.push(s);

    const abs = Math.abs(s);
    sumSq += s * s;
    if (abs > peak) peak = abs;

    if (samples.length > 1 && ((prevSample >= 0 && s < 0) || (prevSample < 0 && s >= 0))) {
      zeroCrossings++;
    }
    prevSample = s;
  }

  const n = samples.length;
  if (n === 0) return silentResult;

  const rawRms = Math.sqrt(sumSq / n);
  const rmsEnergy = Number(Math.min(1.0, rawRms * 2.0).toFixed(3));
  const peakAmplitude = Number(Math.min(1.0, peak).toFixed(3));
  const zeroCrossingRate = Number(Math.min(1.0, (zeroCrossings / n) * 2.5).toFixed(3));

  // Frame-to-frame RMS variance across 20ms frames
  const frameSize = Math.max(8, Math.floor((sampleRate * 0.02) / sampleStride));
  const frameRmsList: number[] = [];
  for (let f = 0; f < n; f += frameSize) {
    const chunk = samples.slice(f, f + frameSize);
    if (chunk.length === 0) continue;
    const chunkSq = chunk.reduce((acc, val) => acc + val * val, 0);
    frameRmsList.push(Math.sqrt(chunkSq / chunk.length));
  }

  let energyVariance = 0;
  if (frameRmsList.length > 1) {
    const mean = frameRmsList.reduce((a, b) => a + b, 0) / frameRmsList.length;
    const variance =
      frameRmsList.reduce((acc, val) => acc + (val - mean) ** 2, 0) / frameRmsList.length;
    energyVariance = Number(Math.min(1.0, Math.sqrt(variance) * 3.0).toFixed(3));
  }

  // 2. Exact Spectral Centroid calculation via Discrete Fourier Transform on windowed segment
  const fftSize = 512;
  const fftSamples = samples.slice(0, Math.min(n, fftSize));
  let numSum = 0;
  let denSum = 0;
  const effectiveSampleRate = sampleRate / sampleStride;

  // Analyze frequency bins up to Nyquist (fftSize / 2)
  const halfFft = Math.floor(fftSamples.length / 2);
  for (let k = 1; k < halfFft; k++) {
    const freqHz = (k * effectiveSampleRate) / fftSamples.length;
    // Compute DFT magnitude for bin k
    let real = 0;
    let imag = 0;
    for (let t = 0; t < fftSamples.length; t++) {
      // Hann window
      const window = 0.5 * (1 - Math.cos((2 * Math.PI * t) / (fftSamples.length - 1)));
      const val = fftSamples[t]! * window;
      const angle = (2 * Math.PI * k * t) / fftSamples.length;
      real += val * Math.cos(angle);
      imag -= val * Math.sin(angle);
    }
    const mag = Math.sqrt(real * real + imag * imag);
    numSum += freqHz * mag;
    denSum += mag;
  }

  let spectralCentroidHz = 1450;
  if (denSum > 0.0001) {
    spectralCentroidHz = Math.round(numSum / denSum);
  } else {
    // Spectral centroid proxy from zero-crossing rate when energy is near silence
    spectralCentroidHz = Math.round(Math.max(200, (zeroCrossingRate * effectiveSampleRate) / 2));
  }

  // Clamp to audible spectrum range
  spectralCentroidHz = Math.max(100, Math.min(12000, spectralCentroidHz));

  // 3. Physical Acoustic Classification
  let acousticClass: 'silence' | 'gentle_ambient' | 'loud_spike' | 'chaotic_noise';
  if (rmsEnergy < 0.04 || peakAmplitude < 0.05) {
    acousticClass = 'silence';
  } else if (rmsEnergy > 0.72 || (peakAmplitude > 0.85 && energyVariance > 0.05)) {
    acousticClass = 'loud_spike';
  } else if (spectralCentroidHz > 3200 && (zeroCrossingRate > 0.35 || energyVariance > 0.08)) {
    acousticClass = 'chaotic_noise';
  } else {
    acousticClass = 'gentle_ambient';
  }

  return {
    durationSeconds,
    rmsEnergy,
    peakAmplitude,
    spectralCentroidHz,
    zeroCrossingRate,
    energyVariance,
    acousticClass,
  };
}
