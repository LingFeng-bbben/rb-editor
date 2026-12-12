import { analyzeBands, downsample } from "../spectrum";

self.onmessage = (e: MessageEvent<{ samples: Float32Array; sampleRate: number }>) => {
  const { samples, sampleRate } = e.data;
  const factor = Math.max(1, Math.round(sampleRate / 12000));
  const mono = downsample(samples, factor);
  const analysis = analyzeBands(mono, sampleRate / factor);
  (self as unknown as Worker).postMessage(analysis, [
    analysis.color.buffer,
    analysis.energy.buffer,
  ]);
};
