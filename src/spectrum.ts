/**
 * 三频段取色，移植自 MajdataNet 的 src/majview/spectrum.js（Aurora RGBMeter）。
 * 低频 <250Hz 给红、中频 <2kHz 给绿、高频给蓝；低频 -3dB、高频 +4.5dB 补偿后按最亮通道拉满。
 */

export const AURORA_DEFAULTS = {
  lowCrossover: 250,
  highCrossover: 2000,
  lowGainDb: -3,
  highGainDb: 4.5,
  weights: [1, 1, 1] as [number, number, number],
  fftSize: 1024,
  hop: 512,
};

export interface BandAnalysis {
  hopSeconds: number;
  frames: number;
  color: Uint8Array; // 每帧 3 字节
  energy: Float32Array;
  reference: number;
}

function makeFft(size: number) {
  const levels = Math.round(Math.log2(size));
  const reverse = new Uint32Array(size);
  for (let i = 0; i < size; i++) {
    let value = i;
    let result = 0;
    for (let bit = 0; bit < levels; bit++) {
      result = (result << 1) | (value & 1);
      value >>= 1;
    }
    reverse[i] = result;
  }
  const cos = new Float32Array(size / 2);
  const sin = new Float32Array(size / 2);
  for (let i = 0; i < size / 2; i++) {
    const angle = (2 * Math.PI * i) / size;
    cos[i] = Math.cos(angle);
    sin[i] = Math.sin(angle);
  }
  return (real: Float32Array, imag: Float32Array) => {
    for (let i = 0; i < size; i++) {
      const j = reverse[i];
      if (j > i) {
        let v = real[i];
        real[i] = real[j];
        real[j] = v;
        v = imag[i];
        imag[i] = imag[j];
        imag[j] = v;
      }
    }
    for (let span = 2; span <= size; span <<= 1) {
      const half = span >> 1;
      const step = size / span;
      for (let start = 0; start < size; start += span) {
        for (let k = 0; k < half; k++) {
          const angle = k * step;
          const wr = cos[angle];
          const wi = -sin[angle];
          const a = start + k;
          const b = a + half;
          const xr = real[b] * wr - imag[b] * wi;
          const xi = real[b] * wi + imag[b] * wr;
          real[b] = real[a] - xr;
          imag[b] = imag[a] - xi;
          real[a] += xr;
          imag[a] += xi;
        }
      }
    }
  };
}

function hannWindow(size: number) {
  const w = new Float32Array(size);
  for (let i = 0; i < size; i++) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size);
  return w;
}

/** 盒式平均降采样 */
export function downsample(samples: Float32Array, factor: number) {
  if (!(factor > 1)) return samples;
  const length = Math.floor(samples.length / factor);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    const from = i * factor;
    for (let k = 0; k < factor; k++) sum += samples[from + k] ?? 0;
    out[i] = sum / factor;
  }
  return out;
}

function percentile95(values: Float32Array) {
  const sorted = Float32Array.from(values).sort();
  if (!sorted.length) return 1;
  return sorted[Math.round((sorted.length - 1) * 0.95)] || 1;
}

/** 整曲逐帧分析：每帧一个饱和色 + 一个能量值 */
export function analyzeBands(
  samples: Float32Array,
  rate: number,
  options: Partial<typeof AURORA_DEFAULTS> = {},
): BandAnalysis {
  const {
    fftSize = AURORA_DEFAULTS.fftSize,
    hop = AURORA_DEFAULTS.hop,
    lowCrossover = AURORA_DEFAULTS.lowCrossover,
    highCrossover = AURORA_DEFAULTS.highCrossover,
    lowGainDb = AURORA_DEFAULTS.lowGainDb,
    highGainDb = AURORA_DEFAULTS.highGainDb,
    weights = AURORA_DEFAULTS.weights,
  } = options;

  const frames = samples.length >= fftSize ? Math.floor((samples.length - fftSize) / hop) + 1 : 0;
  const result: BandAnalysis = {
    hopSeconds: hop / rate,
    frames,
    color: new Uint8Array(Math.max(0, frames * 3)),
    energy: new Float32Array(Math.max(0, frames)),
    reference: 1,
  };
  if (frames === 0) return result;

  const transform = makeFft(fftSize);
  const real = new Float32Array(fftSize);
  const imag = new Float32Array(fftSize);
  const window = hannWindow(fftSize);
  const bins = fftSize / 2;
  const bandOfBin = new Uint8Array(bins);
  for (let bin = 1; bin < bins; bin++) {
    const f = (bin * rate) / fftSize;
    bandOfBin[bin] = f < lowCrossover ? 0 : f < highCrossover ? 1 : 2;
  }

  const lowFactor = 10 ** (lowGainDb / 20) * weights[0];
  const midFactor = weights[1];
  const highFactor = 10 ** (highGainDb / 20) * weights[2];

  for (let frame = 0; frame < frames; frame++) {
    const start = frame * hop;
    for (let i = 0; i < fftSize; i++) {
      real[i] = (samples[start + i] ?? 0) * window[i];
      imag[i] = 0;
    }
    transform(real, imag);

    let lowPower = 0;
    let midPower = 0;
    let highPower = 0;
    for (let bin = 1; bin < bins; bin++) {
      const power = real[bin] * real[bin] + imag[bin] * imag[bin];
      const band = bandOfBin[bin];
      if (band === 0) lowPower += power;
      else if (band === 1) midPower += power;
      else highPower += power;
    }

    const low = Math.sqrt(lowPower);
    const mid = Math.sqrt(midPower);
    const high = Math.sqrt(highPower);
    result.energy[frame] = Math.sqrt(low * low + mid * mid + high * high);

    let r = low * lowFactor;
    let g = mid * midFactor;
    let b = high * highFactor;
    const total = r + g + b;
    if (total > 0) {
      r /= total;
      g /= total;
      b /= total;
      const peak = Math.max(r, g, b);
      if (peak > 0) {
        result.color[frame * 3] = Math.floor((r / peak) * 255);
        result.color[frame * 3 + 1] = Math.floor((g / peak) * 255);
        result.color[frame * 3 + 2] = Math.floor((b / peak) * 255);
      }
    }
  }

  result.reference = percentile95(result.energy);
  return result;
}
