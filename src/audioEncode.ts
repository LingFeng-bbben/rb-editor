import { ArrayBufferTarget, Muxer } from "mp4-muxer";

/** 目标音频格式与官方包一致：AAC-LC / 44.1kHz / 双声道 / 128kbps。 */
export const TARGET_SAMPLE_RATE = 44100;
export const TARGET_CHANNELS = 2;
export const TARGET_BITRATE = 128000;

const FFMPEG_CORE_BASE = "https://unpkg.com/@ffmpeg/core@0.12.10/dist/esm";

/** 把封装器的 isom 品牌改回官方包的 mp42/mp41/isom，便于客户端识别。 */
export function normalizeM4aBrand(data: Uint8Array): Uint8Array {
  if (data.length < 24) return data;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const ftypSize = view.getUint32(0, false);
  if (view.getUint32(4, false) !== 0x66747970 || ftypSize < 24) return data;
  const brand = new TextEncoder();
  data.set(brand.encode("mp42"), 8);
  data.set([0, 0, 0, 0], 12);
  data.set(brand.encode("mp41isom"), 16);
  return data;
}

export interface EncodedAudioSet {
  bgm: Uint8Array;
  pre: Uint8Array;
  engine: "webcodecs" | "ffmpeg";
}

export interface PreviewSegment {
  start: number;
  end: number;
}

/** 尚未设置预览时的默认范围：从开头取 10 秒。 */
export function defaultPreviewRange(duration: number): PreviewSegment {
  return { start: 0, end: Math.min(10, duration) };
}

/** 用浏览器解码音频，供预览和编码使用。 */
export async function decodeAudio(bytes: Uint8Array): Promise<AudioBuffer> {
  const ctx = new AudioContext();
  try {
    return await ctx.decodeAudioData(bytes.slice().buffer);
  } finally {
    await ctx.close();
  }
}

function clampSegment(segment: PreviewSegment, duration: number): PreviewSegment {
  const start = Math.max(0, Math.min(duration, segment.start));
  const end = Math.max(0, Math.min(duration, segment.end));
  if (!(end > start)) throw new Error("预览时段无效");
  return { start, end };
}

async function resampleToTarget(buffer: AudioBuffer): Promise<AudioBuffer> {
  if (buffer.sampleRate === TARGET_SAMPLE_RATE && buffer.numberOfChannels === TARGET_CHANNELS) {
    return buffer;
  }
  const ctx = new OfflineAudioContext(
    TARGET_CHANNELS,
    Math.max(1, Math.ceil(buffer.duration * TARGET_SAMPLE_RATE)),
    TARGET_SAMPLE_RATE,
  );
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
  return ctx.startRendering();
}

/** 用 WebCodecs 的 AudioEncoder 编码，再由 mp4-muxer 封装为 M4A。 */
async function encodeWithWebCodecs(buffer: AudioBuffer, segment: PreviewSegment): Promise<Uint8Array> {
  if (typeof AudioEncoder === "undefined" || typeof AudioData === "undefined") {
    throw new Error("浏览器不支持 WebCodecs AudioEncoder");
  }
  const config: AudioEncoderConfig = {
    codec: "mp4a.40.2",
    sampleRate: TARGET_SAMPLE_RATE,
    numberOfChannels: TARGET_CHANNELS,
    bitrate: TARGET_BITRATE,
  };
  const support = await AudioEncoder.isConfigSupported(config);
  if (!support.supported) throw new Error("浏览器不支持 AAC-LC 编码");

  const full = await resampleToTarget(buffer);
  const duration = full.duration;
  const range = clampSegment(segment, duration);
  const from = Math.max(0, Math.floor(range.start * TARGET_SAMPLE_RATE));
  const to = Math.min(full.length, Math.ceil(range.end * TARGET_SAMPLE_RATE));
  const frames = to - from;
  if (frames <= 0) throw new Error("预览时段为空");

  const channels = [full.getChannelData(0), full.getChannelData(1)];
  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    audio: { codec: "aac", numberOfChannels: TARGET_CHANNELS, sampleRate: TARGET_SAMPLE_RATE },
    fastStart: "in-memory",
  });

  let encoderError: Error | null = null;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
    error: (e) => {
      encoderError = e instanceof Error ? e : new Error(String(e));
    },
  });
  encoder.configure(config);

  const chunkFrames = 4096;
  for (let offset = 0; offset < frames; offset += chunkFrames) {
    if (encoderError) throw encoderError;
    const count = Math.min(chunkFrames, frames - offset);
    const planar = new Float32Array(count * TARGET_CHANNELS);
    planar.set(channels[0].subarray(from + offset, from + offset + count), 0);
    planar.set(channels[1].subarray(from + offset, from + offset + count), count);
    const data = new AudioData({
      format: "f32-planar",
      sampleRate: TARGET_SAMPLE_RATE,
      numberOfFrames: count,
      numberOfChannels: TARGET_CHANNELS,
      timestamp: Math.round((offset / TARGET_SAMPLE_RATE) * 1_000_000),
      data: planar,
    });
    try {
      encoder.encode(data);
    } finally {
      data.close();
    }
    // 让主线程有机会刷新进度，避免长音频一次性阻塞。
    if (encoder.encodeQueueSize > 16) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }

  await encoder.flush();
  encoder.close();
  if (encoderError) throw encoderError;
  muxer.finalize();
  return normalizeM4aBrand(new Uint8Array(target.buffer));
}

type Ffmpeg = import("@ffmpeg/ffmpeg").FFmpeg;
let ffmpegPromise: Promise<Ffmpeg> | null = null;

async function loadFfmpeg(): Promise<Ffmpeg> {
  if (!ffmpegPromise) {
    ffmpegPromise = (async () => {
      const [{ FFmpeg }, { toBlobURL }] = await Promise.all([
        import("@ffmpeg/ffmpeg"),
        import("@ffmpeg/util"),
      ]);
      const ffmpeg = new FFmpeg();
      await ffmpeg.load({
        coreURL: await toBlobURL(`${FFMPEG_CORE_BASE}/ffmpeg-core.js`, "text/javascript"),
        wasmURL: await toBlobURL(`${FFMPEG_CORE_BASE}/ffmpeg-core.wasm`, "application/wasm"),
      });
      return ffmpeg;
    })();
    ffmpegPromise.catch(() => {
      ffmpegPromise = null;
    });
  }
  return ffmpegPromise;
}

function extensionOf(name: string): string {
  const match = name.match(/\.[A-Za-z0-9]+$/);
  return match?.[0] ?? ".bin";
}

/** 用 ffmpeg.wasm 兜底；不同浏览器没有 WebCodecs AAC 时使用。 */
async function encodeWithFfmpeg(
  sourceBytes: Uint8Array,
  sourceName: string,
  specs: { key: string; start?: number; end?: number }[],
): Promise<Record<string, Uint8Array>> {
  const ffmpeg = await loadFfmpeg();
  const tag = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const input = `input_${tag}${extensionOf(sourceName)}`;
  await ffmpeg.writeFile(input, sourceBytes);
  const out: Record<string, Uint8Array> = {};
  try {
    for (const spec of specs) {
      const output = `out_${spec.key}_${tag}.m4a`;
      const args = ["-y"];
      if (spec.start !== undefined && spec.start > 0) args.push("-ss", spec.start.toFixed(3));
      args.push("-i", input);
      if (spec.start !== undefined && spec.end !== undefined) {
        args.push("-t", Math.max(0.001, spec.end - spec.start).toFixed(3));
      }
      args.push(
        "-vn",
        "-map_metadata",
        "-1",
        "-ac",
        String(TARGET_CHANNELS),
        "-ar",
        String(TARGET_SAMPLE_RATE),
        "-c:a",
        "aac",
        "-profile:a",
        "aac_low",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        "-f",
        "mp4",
        output,
      );
      await ffmpeg.exec(args);
      const data = await ffmpeg.readFile(output);
      if (!(data instanceof Uint8Array)) throw new Error("ffmpeg 没有生成音频文件");
      out[spec.key] = normalizeM4aBrand(new Uint8Array(data));
      await ffmpeg.deleteFile(output).catch(() => {});
    }
  } finally {
    await ffmpeg.deleteFile(input).catch(() => {});
  }
  return out;
}

export interface AudioEncodeSource {
  buffer: AudioBuffer;
  /** 原始文件字节（向导）或当前已编码的 bgm 字节（单独重设预览）。 */
  bytes: Uint8Array;
  name: string;
}

/** 同时重新编码完整 BGM 和 AB 预览段。 */
export async function encodeAudioSet(
  source: AudioEncodeSource,
  preview: PreviewSegment,
): Promise<EncodedAudioSet> {
  const range = clampSegment(preview, source.buffer.duration);
  try {
    const bgm = await encodeWithWebCodecs(source.buffer, {
      start: 0,
      end: source.buffer.duration,
    });
    const pre = await encodeWithWebCodecs(source.buffer, range);
    return { bgm, pre, engine: "webcodecs" };
  } catch (error) {
    console.warn("WebCodecs AAC 编码失败，改用 ffmpeg.wasm", error);
    const out = await encodeWithFfmpeg(source.bytes, source.name, [
      { key: "bgm" },
      { key: "pre", start: range.start, end: range.end },
    ]);
    return { bgm: out.bgm, pre: out.pre, engine: "ffmpeg" };
  }
}

/** 只重新编码预览段；BGM 保持不变。 */
export async function encodePreview(
  source: AudioEncodeSource,
  preview: PreviewSegment,
): Promise<{ pre: Uint8Array; engine: "webcodecs" | "ffmpeg" }> {
  const range = clampSegment(preview, source.buffer.duration);
  try {
    const pre = await encodeWithWebCodecs(source.buffer, range);
    return { pre, engine: "webcodecs" };
  } catch (error) {
    console.warn("WebCodecs AAC 编码失败，改用 ffmpeg.wasm", error);
    const out = await encodeWithFfmpeg(source.bytes, source.name, [
      { key: "pre", start: range.start, end: range.end },
    ]);
    return { pre: out.pre, engine: "ffmpeg" };
  }
}
