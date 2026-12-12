/**
 * 波形包络：把解码后的 AudioBuffer 压成 [min, max] 桶序列。
 * 思路参考 MajdataNet 的 buildWaveform：每 10ms 一个桶，画的时候按像素列取覆盖桶的极值。
 */

// 和 MajdataNet 完全一致：每 10ms 一桶，2048~16384 桶，每桶最多读 4096 个采样
const BUCKETS_PER_SECOND = 100;
const MIN_BUCKETS = 2048;
const MAX_BUCKETS = 16384;
const SAMPLES_PER_BUCKET = 4096;

export interface Waveform {
  /** 每桶两个数：[min, max]，范围 -1..1 */
  data: Float32Array;
  duration: number;
}

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function buildWaveform(buffer: AudioBuffer | null, buckets = 0): Waveform | null {
  if (!buffer || !(buffer.length > 0) || !(buffer.duration > 0)) return null;
  const ch = buffer.getChannelData(0);
  if (!ch || ch.length === 0) return null;

  const target =
    buckets > 0
      ? buckets
      : clamp(Math.round(buffer.duration * BUCKETS_PER_SECOND), MIN_BUCKETS, MAX_BUCKETS);
  const count = Math.min(target, ch.length);
  const data = new Float32Array(count * 2);
  const size = ch.length / count;
  const stride = Math.max(1, Math.floor(size / SAMPLES_PER_BUCKET));

  for (let i = 0; i < count; i++) {
    const from = Math.floor(i * size);
    const to = Math.min(ch.length, Math.floor((i + 1) * size));
    let min = 0;
    let max = 0;
    for (let s = from; s < to; s += stride) {
      const v = ch[s];
      if (v < min) min = v;
      else if (v > max) max = v;
    }
    data[i * 2] = min;
    data[i * 2 + 1] = max;
  }

  return { data, duration: buffer.duration };
}
