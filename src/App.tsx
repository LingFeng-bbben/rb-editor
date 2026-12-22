import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MenuBar, { type Command, type Difficulty } from "./components/MenuBar";
import Toolbar, { type Tool } from "./components/Toolbar";
import {
  applyPlacementToNote,
  DEFAULT_DEN,
  DEFAULT_NUM,
  fractionToMs,
  patchPlacement,
  speedLabel,
  speedOfNote,
  type Placement,
} from "./placement";
import { bpmAt } from "./snap";
import Playfield, { type PlayfieldHandle } from "./components/Playfield";
import {
  BusyOverlay,
  CoverDialog,
  ExportDialog,
  PreviewDialog,
  SongInfoDialog,
} from "./components/Dialogs";
import { NewProjectWizard, type NewProjectResult } from "./components/NewProjectWizard";
import {
  decodeAudio,
  defaultPreviewRange,
  encodeAudioSet,
  encodePreview,
  type PreviewSegment,
} from "./audioEncode";
import { setZoom, type Side } from "./geometry";
import {
  hitSoundEvents,
  toggleSideSound,
  type SoundEvent,
  type SoundKind,
} from "./hitSound";
import { loadRbPackage, type RbPackage } from "./rb/package";
import { buildWaveform, type Waveform } from "./waveform";
import type { BandAnalysis } from "./spectrum";
import { exportPackage, CHART_ENTRY, COPY_ONLY_ENTRIES } from "./rb/exportRb";
import { hasError, validateChart, type Issue } from "./rb/validate";
import { saveProjectFile, loadProjectFile } from "./rb/projFile";
import { K1, K2 } from "./rb/keys";
import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";
import { assignRandomLanes } from "./rb/random";
import { autoReflect } from "./reflectAuto";
import { bpmEventsFromChart, bpmRangeFromCharts, moveBpmWithNotes, nearestBpm, removeBpmAt, upsertBpm } from "./bpmEdit";
import { appendSlideNode, removeSlideNode } from "./slideEdit";
import { addChain, toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";
import { copyNotes, pasteNotes, type Clip } from "./clipboard";
import { bytesToBlob, downloadBytes, isEditableTarget, isNonTextControl } from "./util";
import {
  DIFFS,
  emptyChart,
  cloneChart,
  commonFly,
  type ChartData,
  type MNote,
  type ProjectMeta,
} from "./project";

type DialogKind = "song" | "cover" | "export" | "new" | "preview" | null;

const DIALOG_KINDS: DialogKind[] = ["song", "cover", "export", "new"];

interface PreviewJob {
  target: "preview" | "import";
  buffer: AudioBuffer;
  bytes: Uint8Array;
  name: string;
  initial: PreviewSegment;
}

function initialDialog(): DialogKind {
  const v = new URLSearchParams(location.search).get("dialog");
  return DIALOG_KINDS.includes(v as DialogKind) ? (v as DialogKind) : null;
}

/** 音量存 localStorage：0–100 的整数，默认 100 */
function storedVolume(key: string): number {
  const v = Number(localStorage.getItem(key) ?? 100);
  return Number.isFinite(v) ? Math.max(0, Math.min(100, v)) / 100 : 1;
}

/** 客户端（REFLEX BEAT plus 移植版）播放时固定把音频起点后移 1500ms */
const CLIENT_LEAD_MS = 1500;

/** 工程里保存的原包条目：导出时原样复制，不用重新生成 */
const BASE_KEEP = COPY_ONLY_ENTRIES;

function pickBase(raw: Record<string, Uint8Array>): Record<string, Uint8Array> {
  const out: Record<string, Uint8Array> = {};
  for (const name of BASE_KEEP) {
    const bytes = raw[name];
    if (bytes) out[name] = bytes;
  }
  return out;
}

export default function App() {
  const [dialog, setDialog] = useState<DialogKind>(initialDialog);
  const [previewJob, setPreviewJob] = useState<PreviewJob | null>(null);
  const [previewRange, setPreviewRange] = useState<PreviewSegment | null>(null);
  const [busyText, setBusyText] = useState<string | null>(null);
  const [quant, setQuant] = useState(16);
  const [difficulty, setDifficulty] = useState<Difficulty>("Hard");
  const [tool, setTool] = useState<Tool>("note");
  // 选中态（多选，Delete 批量删除）
  const [selected, setSelected] = useState<string[]>([]);
  const selectedRef = useRef<string[]>([]);
  selectedRef.current = selected;
  // 未保存标记
  const [dirty, setDirty] = useState(false);
  // 新音符的放置参数（下落时间分数 / 入场 / 随机轨）：默认 5/4（5 拍）、普通入场（voFlag 2，VO 开关默认关）
  const [place, setPlace] = useState<Placement>({
    num: DEFAULT_NUM,
    den: DEFAULT_DEN,
    vo: true,
    random: false,
  });
  // 音符工具放置时同时在 1P / 2P 的同一位置各放一颗
  const [bothSides, setBothSides] = useState(false);
  // 用绿色虚线圆环表示随机音符
  const [showRandom, setShowRandom] = useState(
    () => localStorage.getItem("rb-editor.showRandom") !== "0",
  );
  // 显示选项：轨道排列改为 TOP 0123 TOP 456 TOP
  const [splitTop, setSplitTop] = useState(
    () => localStorage.getItem("rb-editor.splitTop") === "1",
  );

  const [chains, setChains] = useState<string[][]>([]);
  const [notes, setNotes] = useState<MNote[]>([]);
  const [randSeed, setRandSeed] = useState(1);
  const [pkg, setPkg] = useState<RbPackage | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<Waveform | null>(null);
  const [spectrum, setSpectrum] = useState<BandAnalysis | null>(null);
  const [zoom, setZoomState] = useState(() => {
    const v = Number(localStorage.getItem("rb-editor.zoom") ?? 1);
    return Number.isFinite(v) ? Math.max(0.25, Math.min(4, v)) : 1;
  });
  const [showGrid, setShowGrid] = useState(true);
  // 谱面延迟（编辑器设置，不写进谱面）：正值 = 谱面相对音频推后
  const [delay, setDelay] = useState(() => {
    const v = Number(localStorage.getItem("rb-editor.delay") ?? 0);
    return Number.isFinite(v) ? Math.max(-5000, Math.min(5000, Math.round(v))) : 0;
  });
  const delayRef = useRef(delay);
  delayRef.current = delay;
  // 各侧判定线打击音：1P / 2P 最多只开启一侧，也可以全关
  const [hitSound, setHitSound] = useState<Record<Side, boolean>>({ red: true, blue: false });
  // 音乐 / 打击音音量（0–1，编辑器设置，不写进谱面）
  const [musicVol, setMusicVol] = useState(() => storedVolume("rb-editor.musicVol"));
  const [hitVol, setHitVol] = useState(() => storedVolume("rb-editor.hitVol"));
  const musicVolRef = useRef(musicVol);
  musicVolRef.current = musicVol;
  const hitVolRef = useRef(hitVol);
  hitVolRef.current = hitVol;
  // 播放倍速（0.5x / 1x）
  const [rate, setRate] = useState(1);
  const rateRef = useRef(rate);
  rateRef.current = rate;

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    hitSoundRef.current = hitSound;
    const ctx = ctxRef.current;
    const anyOn = hitSound.red || hitSound.blue;
    if (!anyOn) stopScheduler();
    else if (ctx && playingRef.current)
      startScheduler(ctx, smoothRef.current.pos, ctx.currentTime + 0.02);
  }, [hitSound]);
  const toggleHitSound = useCallback((side: Side) => {
    setHitSound((prev) => toggleSideSound(prev, side));
  }, []);
  const [bpmEvents, setBpmEvents] = useState<{ time: number; bpm: number }[]>([
    { time: 0, bpm: 150 },
  ]);
  const [links, setLinks] = useState<{ from: string; to: string }[]>([]);

  // ── 三难度独立谱面：当前编辑的四份数据 + 另外两个难度的存档 ──
  const chartsRef = useRef<Record<Difficulty, ChartData>>({
    Basic: emptyChart(),
    Medium: emptyChart(),
    Hard: emptyChart(),
  });
  const chartRef = useRef<ChartData>({ notes, chains, bpmEvents, links, version: 13, flyTime: 2400 });
  chartRef.current = {
    notes,
    chains,
    bpmEvents,
    links,
    version: chartRef.current.version,
    flyTime: chartRef.current.flyTime,
  };
  const difficultyRef = useRef<Difficulty>(difficulty);
  difficultyRef.current = difficulty;

  // 撤销 / 重做：按难度各自一份快照栈
  const historyRef = useRef<Record<Difficulty, { past: ChartData[]; future: ChartData[] }>>({
    Basic: { past: [], future: [] },
    Medium: { past: [], future: [] },
    Hard: { past: [], future: [] },
  });
  const lastTouchRef = useRef({ key: "", at: 0 });

  const loadChart = useCallback((c: ChartData) => {
    setNotes(c.notes);
    setChains(c.chains);
    setBpmEvents(c.bpmEvents);
    setLinks(c.links);
    chartRef.current = { ...chartRef.current, ...c };
  }, []);

  /** 记录一次可撤销的修改；同一个 key 的连续修改（拖动）合并成一步 */
  const touch = useCallback((key: string, force = true) => {
    const now = performance.now();
    const h = historyRef.current[difficultyRef.current];
    if (!force && lastTouchRef.current.key === key && now - lastTouchRef.current.at < 700) {
      lastTouchRef.current.at = now;
      return;
    }
    lastTouchRef.current = { key, at: now };
    setDirty(true);
    h.past.push(cloneChart(chartRef.current));
    if (h.past.length > 200) h.past.shift();
    h.future.length = 0;
  }, []);

  const clipRef = useRef<Clip | null>(null);

  const copySelection = useCallback(() => {
    const clip = copyNotes(chartRef.current.notes, selectedRef.current, chartRef.current.links, chartRef.current.chains);
    if (!clip) return;
    clipRef.current = clip;
  }, []);

  const pasteClipboard = useCallback(() => {
    const clip = clipRef.current;
    if (!clip) return;
    const base = Math.round(nowRef.current);
    const stamp = Date.now().toString(36);
    const out = pasteNotes(clip, base, (i) => `v${stamp}${i}`);
    touch(`paste:${stamp}`);
    setNotes((prev) => [...prev, ...out.notes]);
    setLinks((prev) => [...prev, ...out.links]);
    setChains((prev) => [...prev, ...out.chains.filter((g) => g.length >= 2)]);
    setSelected(out.notes.map((n) => n.id));
  }, [touch]);

  const patchPlace = useCallback(
    (patch: Partial<Placement>) => {
      setPlace((prev) => patchPlacement(prev, patch));
      const ids = selectedRef.current;
      if (!ids.length) return;
      const touchesSpeed = patch.num !== undefined;
      const touchesNote = patch.vo !== undefined || patch.random !== undefined || touchesSpeed;
      if (!touchesNote) return;
      const set = new Set(ids);
      touch(`place:${ids.join(",")}`);
      setNotes((prev) =>
        prev.map((n) => {
          if (!set.has(n.id)) return n;
          let next = n;
          if (patch.vo !== undefined || patch.random !== undefined) {
            next = applyPlacementToNote(next, patch);
          }
          if (patch.num !== undefined) {
            // 按「该音符所在位置的 BPM」把 n/d 换成毫秒写进 fly
            next = {
              ...next,
              fly: fractionToMs(patch.num, patch.den ?? place.den, bpmAt(bpmEvents, n.time)),
            };
          }
          return next;
        }),
      );
    },
    [bpmEvents, place.den, touch],
  );

  const selectNote = useCallback((id: string, additive: boolean) => {
    setSelected((prev) => toggleSelection(prev, id, additive));
  }, []);
  const selectMany = useCallback((ids: string[], additive: boolean) => {
    setSelected((prev) => (additive ? [...new Set([...prev, ...ids])] : ids));
  }, []);
  const clearSelection = useCallback(() => setSelected((prev) => (prev.length ? [] : prev)), []);
  const deleteSelected = useCallback(() => {
    const ids = selectedRef.current;
    if (!ids.length) return;
    touch(`rmmany:${ids.join(",")}`);
    setNotes((prev) => withoutIds(prev, ids));
    setLinks((prev) => prev.filter((l) => !ids.includes(l.from) && !ids.includes(l.to)));
    setChains((prev) => withoutIdsInGroups(prev, ids));
    setSelected([]);
  }, [touch]);

  const undo = useCallback(() => {
    const h = historyRef.current[difficultyRef.current];
    const prev = h.past.pop();
    if (!prev) return;
    h.future.push(cloneChart(chartRef.current));
    loadChart(prev);
  }, [loadChart]);

  const redo = useCallback(() => {
    const h = historyRef.current[difficultyRef.current];
    const next = h.future.pop();
    if (!next) return;
    h.past.push(cloneChart(chartRef.current));
    loadChart(next);
  }, [loadChart]);

  const fileRef = useRef<HTMLInputElement>(null);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const shortcutsRef = useRef({
    undo: () => {},
    redo: () => {},
    save: () => {},
    openExport: () => {},
    reset: () => {},
  });
  const ctxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const startAtRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef(0);
  const resyncTimerRef = useRef(0);
  const notesRef = useRef<MNote[]>([]);
  const clickBufRef = useRef<Record<SoundKind, AudioBuffer | null>>({ own: null, supplement: null });
  const hitSoundRef = useRef<Record<Side, boolean>>({ red: true, blue: false });
  /** 音乐 / 打击音的音量增益节点（懒创建） */
  const gainRef = useRef<{ music: GainNode; hit: GainNode } | null>(null);
  // 用 performance.now 的高精度时钟做滚动，DSP 时间只用来校准
  const smoothRef = useRef({ perf: 0, pos: 0 });
  const lastSyncRef = useRef(0);

  // 工程元数据（info / 封面）与音频原始字节
  const [meta, setMeta] = useState<ProjectMeta>({ info: {}, cover: null, coverUrl: null });
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const coverUrlRef = useRef<string | null>(null);
  /** 换封面时释放旧的 object URL */
  const updateCover = useCallback((bytes: Uint8Array | null) => {
    if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    const url = bytes ? URL.createObjectURL(bytesToBlob(bytes)) : null;
    coverUrlRef.current = url;
    setMeta((m) => ({ ...m, cover: bytes, coverUrl: url }));
  }, []);
  useEffect(
    () => () => {
      if (coverUrlRef.current) URL.revokeObjectURL(coverUrlRef.current);
    },
    [],
  );
  const audioBytesRef = useRef<Uint8Array | null>(null);
  const audioNameRef = useRef<string>("bgm.m4a");
  /** 编辑器重新编码的预览音频；存在时导出覆盖原包 pre */
  const preRef = useRef<Uint8Array | null>(null);
  const previewRangeRef = useRef<PreviewSegment | null>(previewRange);
  previewRangeRef.current = previewRange;
  const projRef = useRef<HTMLInputElement>(null);
  const pkgRef = useRef<RbPackage | null>(null);
  pkgRef.current = pkg;
  const durationRef = useRef(0);
  durationRef.current = duration;
  // 从原包/工程里保留下来、导出时原样复制的加密条目
  const baseRef = useRef<Record<string, Uint8Array>>({});
  const keyNameRef = useRef<"K1" | "K2">("K1");
  const dirtyRef = useRef(false);
  dirtyRef.current = dirty;

  const ensureGains = (ctx: AudioContext) => {
    if (gainRef.current) return gainRef.current;
    const music = ctx.createGain();
    const hit = ctx.createGain();
    music.gain.value = musicVolRef.current;
    hit.gain.value = hitVolRef.current;
    music.connect(ctx.destination);
    hit.connect(ctx.destination);
    gainRef.current = { music, hit };
    return gainRef.current;
  };

  // 音量变化实时作用到已经创建好的增益节点
  useEffect(() => {
    const g = gainRef.current;
    if (!g) return;
    const now = g.music.context.currentTime;
    g.music.gain.setTargetAtTime(musicVol, now, 0.01);
    g.hit.gain.setTargetAtTime(hitVol, now, 0.01);
  }, [musicVol, hitVol]);

  /** 把音频字节解码成播放 buffer + 波形 + 频谱着色 */
  const spectrumWorkerRef = useRef<Worker | null>(null);
  const applyAudio = useCallback(async (bytes: Uint8Array | null) => {
    if (!bytes) {
      bufferRef.current = null;
      setWaveform(null);
      setSpectrum(null);
      setDuration(0);
      return;
    }
    const ctx = (ctxRef.current ??= new AudioContext());
    ensureGains(ctx);
    const data = bytes.slice().buffer;
    const buf = await ctx.decodeAudioData(data);
    bufferRef.current = buf;
    setDuration(Math.max(0, buf.duration * 1000 - CLIENT_LEAD_MS));
    setWaveform(buildWaveform(buf));

    // 连续导入时先把上一个 worker 收掉，别让旧结果覆盖新谱面
    spectrumWorkerRef.current?.terminate();
    const samples = new Float32Array(buf.getChannelData(0));
    const worker = new Worker(new URL("./workers/spectrum.worker.ts", import.meta.url), {
      type: "module",
    });
    spectrumWorkerRef.current = worker;
    worker.onmessage = (ev: MessageEvent<BandAnalysis>) => {
      if (spectrumWorkerRef.current === worker) {
        setSpectrum(ev.data);
        spectrumWorkerRef.current = null;
      }
      worker.terminate();
    };
    worker.postMessage({ samples, sampleRate: buf.sampleRate }, [samples.buffer]);
  }, []);

  const stopTicking = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
  };

  const playfieldRef = useRef<PlayfieldHandle>(null);
  const nowRef = useRef(0);
  const playingRef = useRef(false);
  /** 本次播放的起点：暂停时回到这里 */
  const playStartRef = useRef(0);

  const pushNow = useCallback((t: number) => {
    nowRef.current = t;
    playfieldRef.current?.setNow(t);
  }, []);

  const dspPos = () => {
    const ctx = ctxRef.current;
    if (!ctx) return offsetRef.current;
    return offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000 * rateRef.current;
  };

  /**
   * 打击音 buffer 每种类型只建一次：
   * own = 开启侧自己的谱面音（1200Hz）；supplement = 另一侧空位的补音（900Hz）。
   * 两种都按满振幅 1.0 合成，实际音量再由左侧「打击音」滑块控制。
   */
  const ensureClick = (ctx: AudioContext, kind: SoundKind) => {
    const cached = clickBufRef.current[kind];
    if (cached) return cached;
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    const freq = kind === "own" ? 1200 : 900;
    const amp = 1;
    for (let i = 0; i < len; i++) {
      d[i] =
        Math.sin((2 * Math.PI * freq * i) / ctx.sampleRate) *
        Math.exp(-i / (len * 0.22)) *
        amp;
    }
    clickBufRef.current[kind] = buf;
    return buf;
  };

  // 正解音排程：照 MajdataNet 的 Transport.schedule，全部按 AudioContext 时钟定时
  const schedRef = useRef<{
    started: number;
    offset: number;
    next: number;
    timer: number;
    order: SoundEvent[];
    voices: Set<AudioBufferSourceNode>;
  } | null>(null);

  const stopScheduler = () => {
    const s = schedRef.current;
    if (!s) return;
    clearInterval(s.timer);
    for (const v of s.voices) {
      try {
        v.stop();
      } catch {
        /* already ended */
      }
      v.disconnect();
    }
    s.voices.clear();
    schedRef.current = null;
  };

  const startScheduler = (ctx: AudioContext, offsetMs: number, startedAt: number) => {
    stopScheduler();
    const soundState = hitSoundRef.current;
    const enabled: Side | null = soundState.red ? "red" : soundState.blue ? "blue" : null;
    // 音效事件已经按时间合并：开启侧的音 + 另一侧空位的补音；同一时间只响一次
    const order = hitSoundEvents(notesRef.current, enabled);
    let i = order.findIndex((ev) => ev.time >= offsetMs);
    if (i < 0) i = order.length;
    const s = {
      started: startedAt,
      offset: offsetMs,
      next: i,
      timer: 0,
      order,
      voices: new Set<AudioBufferSourceNode>(),
    };
    schedRef.current = s;

    const AHEAD = 1.5; // 提前排 1.5 秒
    const LATE = 0.05; // 迟到超过 50ms 就不响了
    const pump = () => {
      if (schedRef.current !== s) return;
      const now = ctx.currentTime;
      while (s.next < s.order.length) {
        const ev = s.order[s.next];
        const t = ev.time;
        const when = s.started + (t - s.offset) / 1000 / rateRef.current;
        if (when > now + AHEAD) break;
        if (when >= now - LATE) {
          const src = ctx.createBufferSource();
          src.buffer = ensureClick(ctx, ev.kind);
          src.connect(ensureGains(ctx).hit);
          src.start(Math.max(when, now));
          s.voices.add(src);
          src.onended = () => {
            s.voices.delete(src);
            src.disconnect();
          };
        }
        s.next++;
      }
    };
    pump();
    s.timer = window.setInterval(pump, 250);
  };

  const tick = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const now = performance.now();
    const sm = smoothRef.current;
    // 平滑时钟：上一帧位置 + 真实经过时间（不受音频时钟粒度影响）
    let pos = sm.pos + (now - sm.perf) * rateRef.current;
    sm.perf = now;
    // 每秒用 DSP 时间校准一次，偏差小就慢慢追，偏差大就直接对齐
    if (now - lastSyncRef.current > 500) {
      lastSyncRef.current = now;
      const drift = dspPos() - pos;
      if (Math.abs(drift) > 120) pos += drift;
      else pos += drift * 0.25;
    }
    sm.pos = pos;

    pushNow(pos);
    rafRef.current = requestAnimationFrame(tick);
  }, [pushNow]);

  const play = useCallback(async () => {
    const ctx = (ctxRef.current ??= new AudioContext());
    await ctx.resume();
    const buf = bufferRef.current;
    if (!buf) return;
    playStartRef.current = offsetRef.current;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ensureGains(ctx).music);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    // BGM 和正解音都按同一个 AudioContext 时间点排程，做到采样级对齐
    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    if (hitSoundRef.current.red || hitSoundRef.current.blue)
      startScheduler(ctx, offsetRef.current, started);
    lastSyncRef.current = performance.now();
    playingRef.current = true;
    setPlaying(true);
    stopTicking();
    tick();
    src.onended = () => {
      if (srcRef.current === src) {
        playingRef.current = false;
    setPlaying(false);
        stopTicking();
      }
    };
  }, [tick]);

  /** 重新对音频时钟起播（滚动/微调后调用，不改变 offsetRef） */
  const resync = useCallback(async () => {
    const ctx = ctxRef.current;
    const buf = bufferRef.current;
    if (!ctx || !buf) return;
    try {
      srcRef.current?.stop();
    } catch {
      /* 已经停了 */
    }
    srcRef.current = null;
    stopTicking();

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ensureGains(ctx).music);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    lastSyncRef.current = performance.now();
    if (hitSoundRef.current.red || hitSoundRef.current.blue)
      startScheduler(ctx, offsetRef.current, started);
    tick();
  }, [tick]);

  const pause = useCallback(() => {
    stopScheduler();
    // 暂停时回到本次播放开始的位置
    offsetRef.current = playStartRef.current;
    pushNow(playStartRef.current);
    srcRef.current?.stop();
    srcRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    stopTicking();
  }, [pushNow]);

  const seek = useCallback(
    (ms: number) => {
      const wasPlaying = playing;
      if (wasPlaying) pause();
      offsetRef.current = ms;
      pushNow(ms);
      if (wasPlaying) setTimeout(() => void play(), 0);
    },
    [playing, pause, play],
  );

  /** 方向键微调：和滚轮一样要同时改 offsetRef 并重新对齐音频，否则下一帧就被拉回 */
  const nudge = useCallback(
    (delta: number) => {
      const max = durationRef.current > 0 ? durationRef.current : Number.POSITIVE_INFINITY;
      const target = Math.max(0, Math.min(max, nowRef.current + delta));
      offsetRef.current = target;
      pushNow(target);
      smoothRef.current = { perf: performance.now(), pos: target };
      if (playingRef.current) playStartRef.current = target;
      if (!playingRef.current) return;
      window.clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = window.setTimeout(() => {
        if (playingRef.current) void resync();
      }, 80);
    },
    [pushNow, resync],
  );

  // 长条 / 选择框 / 下拉框等不保留焦点：鼠标抬起后主动 blur，避免空格触发这些控件。
  useEffect(() => {
    let pointerDown = false;
    const blurNonText = (target: EventTarget | null) => {
      // select 的弹出列表需要焦点；选完触发 change 后再 blur，否则下拉会被立即关掉。
      if (target instanceof HTMLSelectElement) return;
      if (isNonTextControl(target) && target instanceof HTMLElement) target.blur();
    };
    const onPointerDown = () => {
      pointerDown = true;
    };
    const onPointerUp = () => {
      pointerDown = false;
      blurNonText(document.activeElement);
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!pointerDown) blurNonText(e.target);
    };
    const onChange = (e: Event) => {
      if (e.target instanceof HTMLSelectElement) e.target.blur();
    };
    const onWindowBlur = () => {
      pointerDown = false;
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("pointercancel", onPointerUp, true);
    window.addEventListener("blur", onWindowBlur);
    document.addEventListener("focusin", onFocusIn, true);
    document.addEventListener("change", onChange, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("pointercancel", onPointerUp, true);
      window.removeEventListener("blur", onWindowBlur);
      document.removeEventListener("focusin", onFocusIn, true);
      document.removeEventListener("change", onChange, true);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 输入框里打字时不要触发全局快捷键
      if (isEditableTarget(e.target)) return;
      if (e.code === "Space" && bufferRef.current) {
        e.preventDefault();
        playing ? pause() : void play();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyO") {
        e.preventDefault();
        if (e.shiftKey) projRef.current?.click();
        else fileRef.current?.click();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyS") {
        e.preventDefault();
        shortcutsRef.current.save();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyE") {
        e.preventDefault();
        shortcutsRef.current.openExport();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyN") {
        e.preventDefault();
        shortcutsRef.current.reset();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") {
        e.preventDefault();
        if (e.shiftKey) shortcutsRef.current.redo();
        else shortcutsRef.current.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyY") {
        e.preventDefault();
        shortcutsRef.current.redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyC") {
        copySelection();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyA") {
        if (tool !== "select") return;
        e.preventDefault();
        setSelected(notesRef.current.map((n) => n.id));
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyV") {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if (e.code === "Delete" || e.code === "Backspace") {
        if (selectedRef.current.length) {
          e.preventDefault();
          deleteSelected();
        }
        return;
      }
      if (e.code === "Escape") {
        clearSelection();
        return;
      }
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 1000 : 200;
        nudge(e.code === "ArrowRight" ? step : -step);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, play, deleteSelected, clearSelection, copySelection, pasteClipboard, nudge, tool]);

  /** 导入/换难度前先把播放停掉，否则旧的音频时钟会把 now 顶飞 */
  const stopPlayback = useCallback(() => {
    stopScheduler();
    try {
      srcRef.current?.stop();
    } catch {
      /* 已经停了 */
    }
    srcRef.current = null;
    offsetRef.current = 0;
    playStartRef.current = 0;
    playingRef.current = false;
    setPlaying(false);
    stopTicking();
  }, []);

  /** 把某个难度从存档里读进编辑区 */
  const openDifficulty = useCallback(
    (d: Difficulty) => {
      loadChart(chartsRef.current[d]);
      difficultyRef.current = d;
      setDifficulty(d);
    },
    [loadChart],
  );

  /** 切换难度：先存当前，再读目标 */
  const switchDifficulty = useCallback(
    (d: Difficulty) => {
      if (d === difficultyRef.current) return;
      chartsRef.current[difficultyRef.current] = cloneChart(chartRef.current);
      openDifficulty(d);
    },
    [openDifficulty],
  );

  /** 导入 / 新建：把整个包展开成三份独立谱面 */
  const loadPackage = useCallback(
    (p: RbPackage, d: Difficulty) => {
      stopPlayback();
      for (const diff of DIFFS) {
        const c = p.charts[diff];
        if (!c) {
          chartsRef.current[diff] = emptyChart();
          continue;
        }
        const notes = chartToNotes(c, randSeed);
        chartsRef.current[diff] = {
          notes,
          chains: chartChains(c),
          // 第一条事件和 header 同 BPM 时保留它的时间（拖动对齐网格后不丢原点）
          bpmEvents: bpmEventsFromChart(c.bpm, c.bpms),
          links: chartLinks(c),
          version: c.version,
          flyTime: commonFly(notes),
        };
      }
      historyRef.current = {
        Basic: { past: [], future: [] },
        Medium: { past: [], future: [] },
        Hard: { past: [], future: [] },
      };
      openDifficulty(d);
      pushNow(0);
    },
    [openDifficulty, pushNow, randSeed, stopPlayback],
  );

  // dev: ?rb=/samples/test.rb loads a chart directly from URL
  const devLoadRef = useRef(false);
  useEffect(() => {
    if (devLoadRef.current) return; // StrictMode 下 effect 会跑两次
    const url = new URLSearchParams(location.search).get("rb");
    if (!url) return;
    devLoadRef.current = true;
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((ab) => onImportFile(new File([ab], "test.rb")));
  }, []);

  const onImportFile = async (file: File) => {
    try {
      stopPlayback();
      setWaveform(null);
      setSpectrum(null);
      setDuration(0);
      const p = await loadRbPackage(file);
      if (!p.charts.Basic && !p.charts.Medium && !p.charts.Hard) {
        throw new Error("包里没有解析出谱面");
      }
      setPkg(p);
      setMeta((m) => ({ ...m, info: p.info }));
      updateCover(p.cover ?? null);
      baseRef.current = pickBase(p.raw);
      keyNameRef.current = p.keyName === "K2" ? "K2" : "K1";
      audioBytesRef.current = p.bgm ?? null;
      audioNameRef.current = "bgm.m4a";
      preRef.current = null;
      setPreviewRange(null);
      loadPackage(p, difficultyRef.current);
      setDirty(false);
      setSelected([]);
      await applyAudio(p.bgm ?? null);
    } catch (err) {
      console.error(err);
      alert(`导入失败：${(err as Error).message}`);
    }
  };

  /** 把三难度数据（含当前编辑区）收齐 */
  const collectCharts = useCallback(() => {
    const out = {} as Record<Difficulty, ChartData>;
    for (const d of DIFFS) {
      out[d] = d === difficultyRef.current ? cloneChart(chartRef.current) : chartsRef.current[d];
    }
    return out;
  }, []);

  const songName = () => {
    const title = metaRef.current.info.title || "未命名";
    const id = metaRef.current.info.id ?? 0;
    return `${id}_${title}`.replace(/[\\/:*?"<>|]/g, "_");
  };

  const saveProjectNow = useCallback(() => {
    const charts = collectCharts();
    const bpm = bpmRangeFromCharts(charts);
    const bytes = saveProjectFile(
      {
        ...metaRef.current,
        // BpmMin / BpmMax 始终由谱面推导
        info: { ...metaRef.current.info, bpmMin: bpm.min, bpmMax: bpm.max },
      },
      charts,
      audioBytesRef.current,
      audioNameRef.current,
      baseRef.current,
      keyNameRef.current,
      preRef.current,
      previewRangeRef.current,
    );
    downloadBytes(bytes, `${songName()}.rbproj`);
    setDirty(false);
  }, [collectCharts]);

  /** 有未保存修改时先问一句 */
  const confirmDiscard = useCallback(() => {
    if (!dirtyRef.current) return true;
    return window.confirm("当前工程有未保存的修改，继续会丢失。确定继续？");
  }, []);

  const startNewProject = useCallback(() => {
    if (!confirmDiscard()) return;
    stopPlayback();
    setPreviewJob(null);
    setDialog("new");
  }, [confirmDiscard, stopPlayback]);

  /** 向导完成后替换为全新的工程（音频/预览/封面/信息来自向导） */
  const finishNewProject = useCallback(
    (result: NewProjectResult) => {
      stopPlayback();
      setPkg(null);
      setMeta((m) => ({ ...m, info: result.info }));
      updateCover(result.cover);
      audioBytesRef.current = result.audioBytes;
      audioNameRef.current = result.audioName;
      preRef.current = result.preBytes;
      previewRangeRef.current = result.preview;
      setPreviewRange(result.preview);
      baseRef.current = {};
      keyNameRef.current = "K1";
      for (const d of DIFFS) chartsRef.current[d] = emptyChart();
      historyRef.current = {
        Basic: { past: [], future: [] },
        Medium: { past: [], future: [] },
        Hard: { past: [], future: [] },
      };
      loadChart(chartsRef.current[difficultyRef.current]);
      setDirty(true);
      setSelected([]);
      setPreviewJob(null);
      setDialog(null);
      pushNow(0);
      void applyAudio(result.audioBytes);
    },
    [applyAudio, loadChart, pushNow, stopPlayback, updateCover],
  );

  const openPreviewDialog = useCallback(() => {
    const buffer = bufferRef.current;
    const bytes = audioBytesRef.current;
    if (!buffer || !bytes) {
      alert("请先导入音乐");
      return;
    }
    const existing = previewRangeRef.current;
    const initial: PreviewSegment =
      existing && existing.start < existing.end && existing.end <= buffer.duration
        ? existing
        : defaultPreviewRange(buffer.duration);
    stopPlayback();
    setPreviewJob({
      target: "preview",
      buffer,
      bytes,
      name: audioNameRef.current,
      initial,
    });
    setDialog("preview");
  }, [stopPlayback]);

  const startAudioImport = useCallback(async (file: File) => {
    stopPlayback();
    setBusyText("正在读取音频…");
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const buffer = await decodeAudio(bytes);
      if (!(buffer.duration > 0)) throw new Error("音频长度为 0");
      const existing = previewRangeRef.current;
      const initial: PreviewSegment =
        existing && existing.start < existing.end && existing.end <= buffer.duration
          ? existing
          : defaultPreviewRange(buffer.duration);
      setPreviewJob({
        target: "import",
        buffer,
        bytes,
        name: file.name,
        initial,
      });
      setDialog("preview");
    } catch (err) {
      alert(`读取音频失败：${(err as Error).message}`);
    } finally {
      setBusyText(null);
    }
  }, [stopPlayback]);

  const applyPreviewJob = useCallback(
    async (range: PreviewSegment) => {
      const job = previewJob;
      if (!job) return;
      setDialog(null);
      setPreviewJob(null);
      stopPlayback();
      setBusyText(job.target === "import" ? "正在重新编码音乐…" : "正在重新编码预览片段…");
      try {
        if (job.target === "import") {
          const out = await encodeAudioSet(
            { buffer: job.buffer, bytes: job.bytes, name: job.name },
            range,
          );
          await applyAudio(out.bgm);
          audioBytesRef.current = out.bgm;
          audioNameRef.current = "bgm.m4a";
          preRef.current = out.pre;
        } else {
          const out = await encodePreview(
            { buffer: job.buffer, bytes: job.bytes, name: job.name },
            range,
          );
          preRef.current = out.pre;
        }
        previewRangeRef.current = range;
        setPreviewRange(range);
        setDirty(true);
      } catch (err) {
        alert(`${job.target === "import" ? "导入音乐" : "设置预览"}失败：${(err as Error).message}`);
      } finally {
        setBusyText(null);
      }
    },
    [applyAudio, previewJob, stopPlayback],
  );

  const openProjectFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const proj = loadProjectFile(bytes);
      stopPlayback();
      setPkg(null);
      setMeta({ info: proj.meta.info, cover: proj.meta.cover, coverUrl: null });
      updateCover(proj.meta.cover);
      audioBytesRef.current = proj.audio;
      audioNameRef.current = proj.audioName ?? "bgm.m4a";
      preRef.current = proj.pre;
      setPreviewRange(proj.preview);
      baseRef.current = proj.base;
      keyNameRef.current = proj.keyName === "K2" ? "K2" : "K1";
      for (const d of DIFFS) chartsRef.current[d] = proj.charts[d];
      historyRef.current = {
        Basic: { past: [], future: [] },
        Medium: { past: [], future: [] },
        Hard: { past: [], future: [] },
      };
      openDifficulty(difficultyRef.current);
      setDirty(false);
      setSelected([]);
      pushNow(0);
      await applyAudio(proj.audio);
    } catch (err) {
      console.error(err);
      alert(`打开工程失败：${(err as Error).message}`);
    }
  };

  const exportIssues = useCallback((): Issue[] => {
    const charts = collectCharts();
    const issues: Issue[] = [];
    const raw = pkgRef.current?.raw ?? baseRef.current;
    for (const d of DIFFS) {
      const c = charts[d];
      // 和 exportPackage 的口径一致：没有音符、源包也没有这个难度时不导出，就不用校验
      if (!c.notes.length && !raw[CHART_ENTRY[d]]) continue;
      for (const i of validateChart(c)) issues.push({ ...i, text: `${d}：${i.text}` });
    }
    // 复用原始包时检查一下副本条目是否齐全（缺了客户端可能不显示曲名/预览图）
    const have = new Set([
      ...Object.keys(pkgRef.current?.raw ?? {}),
      ...Object.keys(baseRef.current),
      ...(preRef.current ? ["pre"] : []),
    ]);
    if (!have.size && audioBytesRef.current) {
      issues.push({
        level: "warn",
        text: "没有原始包条目：将缺少 pre / title_* / artist_*，客户端可能不显示曲名与预览",
      });
    } else if (have.size) {
      for (const name of COPY_ONLY_ENTRIES) {
        if (!have.has(name)) {
          issues.push({ level: "warn", text: `缺少原始条目 ${name}` });
        }
      }
    }
    return issues;
  }, [collectCharts]);

  const doExport = useCallback(async () => {
    if (hasError(exportIssues())) {
      alert("谱面还有错误，先修掉再导出（导出对话框里能看到清单）");
      return;
    }
    const raw = pkgRef.current?.raw ?? baseRef.current;
    const audio = audioBytesRef.current;
    if (!Object.keys(raw).length && !audio) {
      alert("导出需要音频或一个原始 .rb 包");
      return;
    }
    const key = keyNameRef.current === "K2" ? K2 : K1;
    try {
      const bytes = await exportPackage({
        raw,
        audio,
        pre: preRef.current,
        meta: metaRef.current,
        charts: collectCharts(),
        key,
        durationMs: durationRef.current,
      });
      downloadBytes(bytes, `${songName()}.rb`);
    } catch (err) {
      console.error(err);
      alert(`导出失败：${(err as Error).message}`);
    }
  }, [collectCharts, exportIssues]);

  /** 重新随机轨道 */
  /** 重新随机：只重排「随机轨」音符的轨道（链会跟着链头一起走），其它编辑不动 */
  const reshuffle = useCallback(() => {
    const seed = randSeed + 1;
    setRandSeed(seed);
    touch(`reshuffle:${seed}`);
    setNotes((prev) => assignRandomLanes(prev, seed, chartRef.current.chains));
  }, [randSeed, touch]);

  const onCommand = useCallback(
    (c: Command) => {
      if (c === "import") {
        if (!confirmDiscard()) return;
        fileRef.current?.click();
        return;
      }
      if (c === "open") {
        if (!confirmDiscard()) return;
        projRef.current?.click();
        return;
      }
      if (c === "save") {
        saveProjectNow();
        return;
      }
      if (c === "new") {
        startNewProject();
        return;
      }
      if (c === "audio") {
        audioFileRef.current?.click();
        return;
      }
      if (c === "preview") {
        openPreviewDialog();
        return;
      }
      if (c === "copy") {
        copySelection();
        return;
      }
      if (c === "paste") {
        pasteClipboard();
        return;
      }
      if (c === "undo") {
        undo();
        return;
      }
      if (c === "redo") {
        redo();
        return;
      }
      if (c === "song" || c === "cover" || c === "export") setDialog(c);
    },
    [
      undo,
      redo,
      copySelection,
      pasteClipboard,
      confirmDiscard,
      startNewProject,
      openPreviewDialog,
      saveProjectNow,
    ],
  );

  const onAddChain = useCallback(
    (group: string[], relane?: Record<string, number>) => {
      touch(`chain:${group.join(",")}`);
      // 随机成员先收拢到同一轨（仍保持 random，导出还是 0xFFFF）
      if (relane && Object.keys(relane).length) {
        setNotes((prev) =>
          prev.map((n) => (relane[n.id] === undefined ? n : { ...n, lane: relane[n.id] })),
        );
      }
      setChains((prev) => addChain(prev, group));
    },
    [touch],
  );
  const onRemoveChain = useCallback(
    (index: number) => {
      touch(`rmchain:${index}`);
      setChains((prev) => prev.filter((_, i) => i !== index));
    },
    [touch],
  );

  // ── 编辑操作 ──────────────────────────────────────
  const addNote = useCallback(
    (n: MNote, mirror?: MNote) => {
      touch(`add:${n.id}`);
      setNotes((prev) => (mirror ? [...prev, n, mirror] : [...prev, n]));
    },
    [touch],
  );
  const updateNote = useCallback(
    (id: string, patch: Partial<MNote>, mirrorId?: string) => {
      touch(`upd:${id}`, false); // 拖动时合并成一步
      setNotes((prev) =>
        prev.map((n) => (n.id === id || (!!mirrorId && n.id === mirrorId) ? { ...n, ...patch } : n)),
      );
    },
    [touch],
  );
  const removeNote = useCallback((id: string) => {
    touch(`rm:${id}`);
    setNotes((prev) => withoutIds(prev, [id]));
    setSelected((prev) => prev.filter((x) => x !== id));
    setLinks((prev) => prev.filter((l) => l.from !== id && l.to !== id));
    setChains((prev) => prev.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2));
  }, [touch]);
  const addBpm = useCallback(
    (time: number, value: number) => {
      touch(`bpm:${time}`);
      setBpmEvents((prev) => upsertBpm(prev, time, value));
    },
    [touch],
  );
  const removeBpm = useCallback(
    (time: number) => {
      touch(`bpmrm:${time}`);
      setBpmEvents((prev) => removeBpmAt(prev, time));
    },
    [touch],
  );
  /** 拖动 BPM 线：同一 BPM 段内的 note（含 slide 路径）一起平移，保持量化关系 */
  const moveBpm = useCallback(
    (index: number, time: number) => {
      const cur = chartRef.current;
      const moved = moveBpmWithNotes(cur.notes, cur.bpmEvents, index, time);
      const oldTime = cur.bpmEvents[index]?.time;
      const newTime = moved.bpmEvents[index]?.time;
      if (oldTime === undefined || newTime === undefined || oldTime === newTime) return;
      touch(`bpmmove:${index}`, false); // 拖动过程合并成一步
      setBpmEvents(moved.bpmEvents);
      setNotes(moved.notes);
      // 同一帧内连续 mousemove 时，让下一次拖动计算读到最新数据。
      chartRef.current = { ...cur, bpmEvents: moved.bpmEvents, notes: moved.notes };
    },
    [touch],
  );
  const addSlideNode = useCallback(
    (id: string, lane: number, time: number) => {
      touch(`slide:${id}:${Math.round(time)}`);
      setNotes((prev) => prev.map((n) => (n.id === id ? appendSlideNode(n, lane, time) : n)));
    },
    [touch],
  );
  const dropSlideNode = useCallback(
    (id: string, index: number) => {
      touch(`slidecut:${id}:${index}`);
      setNotes((prev) => prev.map((n) => (n.id === id ? removeSlideNode(n, index) : n)));
    },
    [touch],
  );
  const addLink = useCallback(
    (from: string, to: string) => {
      touch(`link:${from}:${to}`);
      setLinks((prev) =>
        prev.some((l) => l.from === from && l.to === to) ? prev : [...prev, { from, to }],
      );
    },
    [touch],
  );
  /** 按 Converter 的 DetectSource 逻辑自动重配当前难度反射目标 */
  const autoPairReflections = useCallback(() => {
    const cur = chartRef.current;
    if (!cur.notes.length) return;
    const res = autoReflect({
      notes: cur.notes,
      links: cur.links,
      chains: cur.chains,
      bpmEvents: cur.bpmEvents,
      fallbackFly: cur.flyTime,
    });
    if (!res.changed) return;
    touch("reflect:auto");
    setNotes(res.notes);
    setLinks(res.links);
  }, [touch]);
  /** 删除指定连线（键为 "from-to"） */
  const removeLinks = useCallback(
    (keys: string[]) => {
      if (!keys.length) return;
      touch(`rmlink:${keys.join(",")}`);
      setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
    },
    [touch],
  );

  setZoom(zoom);

  // 缩放持久化：刷新后保持上次的比例
  useEffect(() => {
    try {
      localStorage.setItem("rb-editor.zoom", String(zoom));
    } catch {
      /* 隐私模式忽略 */
    }
  }, [zoom]);

  // 「用绿色虚线表示随机音符」开关持久化
  useEffect(() => {
    try {
      localStorage.setItem("rb-editor.showRandom", showRandom ? "1" : "0");
    } catch {
      /* 隐私模式忽略 */
    }
  }, [showRandom]);

  // 「TOP 0123 TOP 456 TOP」排列持久化
  useEffect(() => {
    try {
      localStorage.setItem("rb-editor.splitTop", splitTop ? "1" : "0");
    } catch {
      /* 隐私模式忽略 */
    }
  }, [splitTop]);

  // 音乐 / 打击音音量持久化
  useEffect(() => {
    try {
      localStorage.setItem("rb-editor.musicVol", String(Math.round(musicVol * 100)));
      localStorage.setItem("rb-editor.hitVol", String(Math.round(hitVol * 100)));
    } catch {
      /* 隐私模式忽略 */
    }
  }, [musicVol, hitVol]);

  // 倍速变化：播放中重新起播，让 playbackRate 生效
  useEffect(() => {
    if (!playingRef.current) return;
    window.clearTimeout(resyncTimerRef.current);
    resyncTimerRef.current = window.setTimeout(() => {
      if (playingRef.current) void resync();
    }, 60);
  }, [rate, resync]);

  // 谱面延迟：只是编辑器设置，不写进谱面；播放中改动会重新对齐音频
  const changeDelay = useCallback(
    (v: number) => {
      const next = Math.max(-5000, Math.min(5000, Math.round(Number.isFinite(v) ? v : 0)));
      setDelay(next);
      try {
        localStorage.setItem("rb-editor.delay", String(next));
      } catch {
        /* 隐私模式忽略 */
      }
      if (!playingRef.current) return;
      window.clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = window.setTimeout(() => {
        if (playingRef.current) void resync();
      }, 160);
    },
    [resync],
  );

  const togglePlay = useCallback(() => {
    if (playingRef.current) pause();
    else void play();
  }, [pause, play]);

  const zoomStep = useCallback((dir: number) => {
    setZoomState((z) => Math.min(4, Math.max(0.25, dir > 0 ? z * 1.25 : z / 1.25)));
  }, []);
  // 滚轮：方向与文档相反（向下 = 回到更早），并按当前缩放换算成时间
  const scrollBy = useCallback(
    (deltaMs: number) => {
      const target = Math.max(0, nowRef.current + deltaMs);
      pushNow(target);
      offsetRef.current = target;
      if (playingRef.current) playStartRef.current = target;
      if (!playingRef.current) return;
      // 播放中：先把平滑时钟的锚点挪过去，否则下一帧就会被 tick 拉回原位
      smoothRef.current = { perf: performance.now(), pos: target };
      // 播放中滚动：稍等一下再对齐音频，避免每个滚轮事件都重启一次 buffer
      window.clearTimeout(resyncTimerRef.current);
      resyncTimerRef.current = window.setTimeout(() => {
        if (playingRef.current) void resync();
      }, 140);
    },
    [pushNow, resync],
  );

  // 同侧同时押（双压）→ 金色闪烁光环
  const viewNotes = useMemo(() => markSim(notes), [notes]);

  // 选中音符的下落时间（按各自 BPM 折算）；分子用当前分音（place.den）换算，多个值标 mixed
  const selectedSpeed = useMemo(() => {
    if (!selected.length) return null;
    const speeds = selected
      .map((id) => notes.find((n) => n.id === id))
      .filter((n): n is MNote => !!n)
      .map((n) => speedOfNote(n, bpmEvents, chartRef.current.flyTime, place.den));
    if (!speeds.length) return null;
    const first = speeds[0];
    const mixed = speeds.some((s) => Math.abs(s.beats - first.beats) > 0.0005);
    return { ...first, mixed, count: speeds.length };
  }, [selected, notes, bpmEvents, place.den]);

  // 「下落速度」工具激活时，每颗音符中间的球速标签（只显示当前分音下的分子）
  const speedLabels = useMemo(() => {
    if (tool !== "speed") return null;
    const map = new Map<string, string>();
    for (const n of viewNotes) {
      map.set(
        n.id,
        speedLabel(speedOfNote(n, bpmEvents, chartRef.current.flyTime, place.den)),
      );
    }
    return map;
  }, [tool, viewNotes, bpmEvents, place.den]);

  // 有未保存修改时关页面提示
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // 全局禁用浏览器右键菜单（右键完全由编辑器自己处理）
  useEffect(() => {
    const block = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("contextmenu", block);
    return () => window.removeEventListener("contextmenu", block);
  }, []);

  const selectedNote = selected.length === 1 ? notes.find((n) => n.id === selected[0]) : undefined;
  // 随机音符只会是普通入场（voFlag 2），所以选中随机音符时「直着下落」显示为未勾选
  const placeView: Placement = selectedNote
    ? {
        ...place,
        vo: !!selectedNote.vo || !!selectedNote.random,
        random: !!selectedNote.random,
      }
    : place;
  // 工具栏里「约 X ms」用的当前 BPM（播放头位置）
  const placeBpm = bpmAt(bpmEvents, nowRef.current);

  // 谱面结束时间（给滚动范围兜底）
  const chartEnd = useMemo(() => {
    let end = 0;
    for (const n of notes) {
      end = Math.max(end, n.time + (n.longTime ?? 0));
      const path = n.slidePath;
      if (path && path.length) end = Math.max(end, path[path.length - 1].time);
    }
    return end;
  }, [notes]);

  shortcutsRef.current = {
    undo,
    redo,
    save: saveProjectNow,
    openExport: () => setDialog("export"),
    reset: startNewProject,
  };

  // 歌曲信息里显示的最低 / 最高 BPM 由当前三难度谱面推导
  const songBpm =
    dialog === "song" ? bpmRangeFromCharts(collectCharts()) : { min: 150, max: 150 };

  return (
    <div className="app">
      <MenuBar
        onCommand={onCommand}
        difficulty={difficulty}
        onDifficulty={switchDifficulty}
        songTitle={meta.info.title}
        dirty={dirty}
      />

      <div className="work">
        <Toolbar
          quant={quant}
          onQuant={setQuant}
          tool={tool}
          onTool={setTool}
          onReshuffle={reshuffle}
          place={placeView}
          onPlace={patchPlace}
          bothSides={bothSides}
          onBothSides={setBothSides}
          onAutoReflect={autoPairReflections}
          bpm={placeBpm}
          selectedSpeed={selectedSpeed}
          showRandom={showRandom}
          onShowRandom={setShowRandom}
          splitTop={splitTop}
          onSplitTop={setSplitTop}
          zoom={zoom}
          onZoom={zoomStep}
          showGrid={showGrid}
          onShowGrid={setShowGrid}
          musicVol={musicVol}
          onMusicVol={setMusicVol}
          hitVol={hitVol}
          onHitVol={setHitVol}
        />
        <Playfield
          ref={playfieldRef}
          quant={quant}
          notes={viewNotes}
          selected={selected}
          onSelect={selectNote}
          onSelectMany={selectMany}
          onClearSelection={clearSelection}
          chains={chains}
          tool={tool}
          laneLayout={splitTop ? "split" : "classic"}
          bpmEvents={bpmEvents}
          links={links}
          waveform={waveform}
          spectrum={spectrum}
          flyTime={chartRef.current.flyTime}
          playing={playing}
          onTogglePlay={togglePlay}
          delay={delay}
          onDelayChange={changeDelay}
          rate={rate}
          onRate={setRate}
          onSeek={seek}
          onZoom={zoomStep}
          onScrollBy={scrollBy}
          showGrid={showGrid}
          zoom={zoom}
          duration={duration}
          lead={CLIENT_LEAD_MS}
          endTime={Math.max(chartEnd, duration)}
          onAddChain={onAddChain}
          onRemoveChain={onRemoveChain}
          onAddNote={addNote}
          onUpdateNote={updateNote}
          onRemoveNote={removeNote}
          onAddBpm={addBpm}
          onAddLink={addLink}
          onRemoveLinks={removeLinks}
          onRemoveBpm={removeBpm}
          onMoveBpm={moveBpm}
          onSlideNode={addSlideNode}
          onRemoveSlideNode={dropSlideNode}
          nearestBpm={nearestBpm}
          place={placeView}
          bothSides={bothSides}
          speedLabels={speedLabels}
          hitSound={hitSound}
          onToggleHitSound={toggleHitSound}
          showRandom={showRandom}
        />
      </div>


      <input
        ref={fileRef}
        type="file"
        accept=".rb,application/zip"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImportFile(f);
          e.target.value = "";
        }}
      />

      <input
        ref={projRef}
        type="file"
        accept=".rbproj,application/zip"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void openProjectFile(f);
          e.target.value = "";
        }}
      />

      <input
        ref={audioFileRef}
        type="file"
        accept="audio/*,.m4a,.aac,.mp3,.wav,.flac,.ogg,.opus"
        style={{ display: "none" }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void startAudioImport(f);
        }}
      />

      {dialog === "new" && (
        <NewProjectWizard onCancel={() => setDialog(null)} onFinish={finishNewProject} />
      )}
      {dialog === "preview" && previewJob && (
        <PreviewDialog
          buffer={previewJob.buffer}
          start={previewJob.initial.start}
          end={previewJob.initial.end}
          title={previewJob.target === "import" ? "导入音乐 · 设置预览时段" : "设置预览时段"}
          onClose={() => {
            setDialog(null);
            setPreviewJob(null);
          }}
          onConfirm={(range) => void applyPreviewJob(range)}
        />
      )}
      {dialog === "song" && (
        <SongInfoDialog
          info={meta.info}
          bpmMin={Math.round(songBpm.min)}
          bpmMax={Math.round(songBpm.max)}
          onClose={() => setDialog(null)}
          onSave={(info) => {
            setMeta((m) => ({ ...m, info }));
            setDialog(null);
          }}
        />
      )}
      {dialog === "cover" && (
        <CoverDialog
          current={meta.coverUrl}
          onClose={() => setDialog(null)}
          onPick={(bytes) => {
            updateCover(bytes);
            setDialog(null);
          }}
        />
      )}
      {dialog === "export" && (
        <ExportDialog
          issues={exportIssues()}
          songName={songName()}
          onClose={() => setDialog(null)}
          onExport={() => {
            doExport();
            setDialog(null);
          }}
        />
      )}
      {busyText && <BusyOverlay text={busyText} />}
    </div>
  );
}
