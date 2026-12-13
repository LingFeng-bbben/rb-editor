import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MenuBar, { type Command, type Difficulty } from "./components/MenuBar";
import Toolbar, { type Tool, type Placement } from "./components/Toolbar";
import Playfield, { type PlayfieldHandle } from "./components/Playfield";
import { CoverDialog, ExportDialog, PreviewDialog, SongInfoDialog } from "./components/Dialogs";
import { NOTES, CHAINS, type MNote } from "./mock";
import { NOW, pxPerMs, setZoom } from "./geometry";
import { loadRbPackage, type RbPackage } from "./rb/package";
import { buildWaveform, type Waveform } from "./waveform";
import type { BandAnalysis } from "./spectrum";
import type { RbChart } from "./rb/rbff";
import { exportPackage } from "./rb/exportRb";
import { hasError, validateChart, type Issue } from "./rb/validate";
import { saveProjectFile, loadProjectFile } from "./rb/projFile";
import { K1, K2 } from "./rb/keys";
import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";
import { assignRandomLanes } from "./rb/random";
import { nearestBpm, removeBpmAt, upsertBpm } from "./bpmEdit";
import { appendSlideNode, removeSlideNode } from "./slideEdit";
import { toggleSelection, withoutIds, withoutIdsInGroups } from "./selection";
import { copyNotes, pasteNotes, type Clip } from "./clipboard";
import {
  DIFFS,
  emptyChart,
  cloneChart,
  type ChartData,
  type ProjectMeta,
} from "./project";

type DialogKind = "song" | "cover" | "preview" | "export" | null;

const initialDialog = new URLSearchParams(location.search).get("dialog") as DialogKind;

/** 客户端（REFLEX BEAT plus 移植版）播放时固定把音频起点后移 1500ms */
const CLIENT_LEAD_MS = 1500;

const MOCK_BPM = [
  { time: 0, bpm: 175 },
  { time: NOW + 8.5 * (60000 / 175), bpm: 160 },
];

function downloadBytes(bytes: Uint8Array, name: string) {
  const blob = new Blob([bytes as unknown as BlobPart], { type: "application/octet-stream" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function fmt(ms: number) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = Math.floor(ms % 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(f).padStart(3, "0")}`;
}

export default function App() {
  const [dialog, setDialog] = useState<DialogKind>(initialDialog);
  const [quant, setQuant] = useState(16);
  const [difficulty, setDifficulty] = useState<Difficulty>("Hard");
  const [tool, setTool] = useState<Tool>("note");
  // 选中态（多选，Delete 批量删除）
  const [selected, setSelected] = useState<string[]>([]);
  const selectedRef = useRef<string[]>([]);
  selectedRef.current = selected;
  // 未保存标记
  const [dirty, setDirty] = useState(false);
  // 主题
  const [linkStyle, setLinkStyle] = useState<{ straight: boolean; arrow: boolean }>({
    straight: false,
    arrow: true,
  });
  const patchLinkStyle = useCallback((patch: Partial<{ straight: boolean; arrow: boolean }>) => {
    setLinkStyle((prev) => ({ ...prev, ...patch }));
  }, []);
  const [theme, setTheme] = useState<"dark" | "light">(() =>
    localStorage.getItem("rb-editor.theme") === "light" ? "light" : "dark",
  );
  const toggleTheme = useCallback(() => {
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("rb-editor.theme", next);
      } catch {
        /* 忽略 */
      }
      return next;
    });
  }, []);
  // 新音符的放置参数（飞行时间 / VO / 随机轨）
  const [place, setPlace] = useState<Placement>({ fly: 2400, vo: false, voDir: 3, random: true });
  const placeRef = useRef(place);
  placeRef.current = place;

  const [chains, setChains] = useState<string[][]>(() => CHAINS.map((g) => [...g]));
  const [notes, setNotes] = useState<MNote[]>(NOTES);
  const [randSeed, setRandSeed] = useState(1);
  const [pkg, setPkg] = useState<RbPackage | null>(null);
  const [chart, setChart] = useState<RbChart | null>(null);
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
  const [hitSound, setHitSound] = useState(true);
  // 播放倍速（0.5x / 1x）
  const [rate, setRate] = useState(1);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  // A-B 循环（毫秒，null = 未设置）
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);
  const loopRef = useRef<{ a: number | null; b: number | null }>({ a: null, b: null });
  loopRef.current = { a: loopA, b: loopB };

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    hitSoundRef.current = hitSound;
    const ctx = ctxRef.current;
    if (!hitSound) stopScheduler();
    else if (ctx && playingRef.current)
      startScheduler(ctx, smoothRef.current.pos, ctx.currentTime + 0.02);
  }, [hitSound]);
  const [bpmEvents, setBpmEvents] = useState<{ time: number; bpm: number }[]>(MOCK_BPM);
  const [links, setLinks] = useState<{ from: string; to: string }[]>([]);

  // ── 三难度独立谱面：当前编辑的四份数据 + 另外两个难度的存档 ──
  const chartsRef = useRef<Record<Difficulty, ChartData>>({
    Basic: emptyChart(),
    Medium: emptyChart(),
    Hard: emptyChart(),
  });
  const chartRef = useRef<ChartData>({ notes, chains, bpmEvents, links, version: 14, flyTime: 2400 });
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
      setPlace((prev) => ({ ...prev, ...patch }));
      // 改「直着下落」时同时作用到选中的音符，方便批量把现有音符改成箭头
      if (patch.vo !== undefined && selectedRef.current.length) {
        const ids = selectedRef.current;
        touch(`vo:${ids.join(",")}`);
        setNotes((prev) => prev.map((n) => (ids.includes(n.id) ? { ...n, vo: patch.vo } : n)));
      }
    },
    [touch],
  );

  const selectNote = useCallback((id: string, additive: boolean) => {
    setSelected((prev) => toggleSelection(prev, id, additive));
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
  const clickBufRef = useRef<AudioBuffer | null>(null);
  const hitSoundRef = useRef(true);
  // 用 performance.now 的高精度时钟做滚动，DSP 时间只用来校准
  const smoothRef = useRef({ perf: 0, pos: 0 });
  const lastSyncRef = useRef(0);

  // 工程元数据（info / 封面）与音频原始字节
  const [meta, setMeta] = useState<ProjectMeta>({ info: {}, cover: null, coverUrl: null });
  const metaRef = useRef(meta);
  metaRef.current = meta;
  const audioBytesRef = useRef<Uint8Array | null>(null);
  const audioNameRef = useRef<string>("bgm.m4a");
  const projRef = useRef<HTMLInputElement>(null);
  const pkgRef = useRef<RbPackage | null>(null);
  pkgRef.current = pkg;
  const durationRef = useRef(0);
  durationRef.current = duration;

  /** 把音频字节解码成播放 buffer + 波形 + 频谱着色 */
  const applyAudio = useCallback(async (bytes: Uint8Array | null) => {
    if (!bytes) {
      bufferRef.current = null;
      setWaveform(null);
      setDuration(0);
      return;
    }
    const ctx = (ctxRef.current ??= new AudioContext());
    const data = bytes.slice().buffer;
    const buf = await ctx.decodeAudioData(data);
    bufferRef.current = buf;
    setDuration(Math.max(0, buf.duration * 1000 - CLIENT_LEAD_MS));
    setWaveform(buildWaveform(buf));

    const samples = new Float32Array(buf.getChannelData(0));
    const worker = new Worker(new URL("./workers/spectrum.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.onmessage = (ev: MessageEvent<BandAnalysis>) => {
      setSpectrum(ev.data);
      worker.terminate();
    };
    worker.postMessage({ samples, sampleRate: buf.sampleRate }, [samples.buffer]);
  }, []);

  const stopTicking = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
  };

  const playfieldRef = useRef<PlayfieldHandle>(null);
  const nowRef = useRef(NOW);
  const playingRef = useRef(false);
  const uiStampRef = useRef(-1e9);

  const pushNow = useCallback((t: number) => {
    nowRef.current = t;
    playfieldRef.current?.setNow(t);
  }, []);

  const dspPos = () => {
    const ctx = ctxRef.current;
    if (!ctx) return offsetRef.current;
    return offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000 * rateRef.current;
  };

  /** 打击音 buffer 只建一次 */
  const ensureClick = (ctx: AudioContext) => {
    if (clickBufRef.current) return clickBufRef.current;
    const len = Math.floor(ctx.sampleRate * 0.035);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] =
        Math.sin((2 * Math.PI * 1200 * i) / ctx.sampleRate) *
        Math.exp(-i / (len * 0.22)) *
        0.6;
    }
    clickBufRef.current = buf;
    return buf;
  };

  // 正解音排程：照 MajdataNet 的 Transport.schedule，全部按 AudioContext 时钟定时
  const schedRef = useRef<{
    started: number;
    offset: number;
    next: number;
    timer: number;
    order: number[];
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
    // 正解音事件：每个音符一次，slide 的每个节点（含末端）各一次
    const times: number[] = [];
    for (const n of notesRef.current) {
      times.push(n.time);
      if (n.slidePath) {
        for (let k = 1; k < n.slidePath.length; k++) times.push(n.slidePath[k].time);
      }
    }
    times.sort((a, b) => a - b);
    const order = times;
    let i = order.findIndex((t) => t >= offsetMs);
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
      const buf = ensureClick(ctx);
      while (s.next < s.order.length) {
        const t = s.order[s.next];
        const when = s.started + (t - s.offset) / 1000 / rateRef.current;
        if (when > now + AHEAD) break;
        if (when >= now - LATE) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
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

    // A-B 循环：越过 B 就跳回 A
    const { a, b } = loopRef.current;
    if (a !== null && b !== null && b > a && pos >= b) {
      offsetRef.current = a;
      smoothRef.current = { perf: now, pos: a };
      lastSyncRef.current = now;
      void resync();
      pushNow(a);
      rafRef.current = requestAnimationFrame(tick);
      return;
    }

    pushNow(pos);
    rafRef.current = requestAnimationFrame(tick);
  }, [pushNow]);

  const play = useCallback(async () => {
    const ctx = (ctxRef.current ??= new AudioContext());
    await ctx.resume();
    const buf = bufferRef.current;
    if (!buf) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    // BGM 和正解音都按同一个 AudioContext 时间点排程，做到采样级对齐
    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current, started);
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
    src.connect(ctx.destination);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    const started = ctx.currentTime + 0.02;
    src.playbackRate.value = rateRef.current;
    src.start(started, offset);
    srcRef.current = src;
    startAtRef.current = started;
    smoothRef.current = { perf: performance.now(), pos: offsetRef.current };
    lastSyncRef.current = performance.now();
    if (hitSoundRef.current) startScheduler(ctx, offsetRef.current, started);
    tick();
  }, [tick]);

  const pause = useCallback(() => {
    stopScheduler();
    const ctx = ctxRef.current;
    if (ctx) offsetRef.current = smoothRef.current.pos;
    srcRef.current?.stop();
    srcRef.current = null;
    playingRef.current = false;
    setPlaying(false);
    stopTicking();
  }, []);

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" && bufferRef.current) {
        e.preventDefault();
        playing ? pause() : void play();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyO") {
        e.preventDefault();
        fileRef.current?.click();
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
        pushNow(nowRef.current + (e.code === "ArrowRight" ? step : -step));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, play, pushNow, deleteSelected, clearSelection, copySelection, pasteClipboard]);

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
    playingRef.current = false;
    setPlaying(false);
    stopTicking();
  }, []);

  /** 把某个难度从存档里读进编辑区 */
  const openDifficulty = useCallback(
    (d: Difficulty) => {
      const c = chartsRef.current[d];
      loadChart(c);
      setChart(pkg?.charts[d] ?? pkg?.charts.Hard ?? pkg?.charts.Medium ?? pkg?.charts.Basic ?? null);
      difficultyRef.current = d;
      setDifficulty(d);
    },
    [loadChart, pkg],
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
        chartsRef.current[diff] = {
          notes: chartToNotes(c, randSeed),
          chains: chartChains(c),
          bpmEvents: [{ time: 0, bpm: c.bpm }, ...c.bpms.filter((b) => b.time > 0 && b.bpm > 0)],
          links: chartLinks(c),
          version: c.version,
          flyTime: c.notes[0]?.flyTime || 2400,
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
  useEffect(() => {
    const url = new URLSearchParams(location.search).get('rb');
    if (!url) return;
    void fetch(url)
      .then((r) => r.arrayBuffer())
      .then((ab) => onImportFile(new File([ab], 'test.rb')));
  }, []);

  const onImportFile = async (file: File) => {
    try {
      stopPlayback();
      setWaveform(null);
      setSpectrum(null);
      setDuration(0);
      const p = await loadRbPackage(file);
      if (!p.charts.Basic && !p.charts.Medium && !p.charts.Hard) {
        alert("这个包里没有解析出谱面");
        return;
      }
      setPkg(p);
      setMeta({
        info: p.info,
        cover: p.cover ?? null,
        coverUrl: p.cover ? URL.createObjectURL(new Blob([p.cover as unknown as BlobPart])) : null,
      });
      audioBytesRef.current = p.bgm ?? null;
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
    const bytes = saveProjectFile(
      metaRef.current,
      collectCharts(),
      audioBytesRef.current,
      audioNameRef.current,
    );
    downloadBytes(bytes, `${songName()}.rbproj`);
    setDirty(false);
  }, [collectCharts]);

  const resetProject = useCallback(() => {
    stopPlayback();
    setPkg(null);
    setChart(null);
    setMeta({ info: {}, cover: null, coverUrl: null });
    audioBytesRef.current = null;
    for (const d of DIFFS) chartsRef.current[d] = emptyChart();
    historyRef.current = {
      Basic: { past: [], future: [] },
      Medium: { past: [], future: [] },
      Hard: { past: [], future: [] },
    };
    loadChart(chartsRef.current[difficultyRef.current]);
    setDirty(false);
    setSelected([]);
    setWaveform(null);
    setSpectrum(null);
    setDuration(0);
    bufferRef.current = null;
    pushNow(0);
  }, [loadChart, pushNow, stopPlayback]);

  const openProjectFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const proj = loadProjectFile(bytes);
      stopPlayback();
      setPkg(null);
      setChart(null);
      setMeta(proj.meta);
      audioBytesRef.current = proj.audio;
      audioNameRef.current = proj.audioName ?? "bgm.m4a";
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
    for (const d of DIFFS) {
      const c = charts[d];
      if (!c.notes.length) continue;
      for (const i of validateChart(c)) issues.push({ ...i, text: `${d}：${i.text}` });
    }
    return issues;
  }, [collectCharts]);

  const doExport = useCallback(() => {
    const p = pkgRef.current;
    if (!p) {
      alert("导出需要先导入一个官方 .rb 包（复用它的音频、封面和条目）");
      return;
    }
    if (hasError(exportIssues())) {
      alert("谱面还有错误，先修掉再导出（导出对话框里能看到清单）");
      return;
    }
    const key = p.keyName === "K1" ? K1 : K2;
    const bytes = exportPackage({
      pkg: p,
      meta: metaRef.current,
      charts: collectCharts(),
      key,
      durationMs: durationRef.current,
    });
    downloadBytes(bytes, `${songName()}.rb`);
  }, [collectCharts]);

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
        fileRef.current?.click();
        return;
      }
      if (c === "open") {
        projRef.current?.click();
        return;
      }
      if (c === "save") {
        saveProjectNow();
        return;
      }
      if (c === "new") {
        resetProject();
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
      if (c === "song" || c === "cover" || c === "preview" || c === "export") setDialog(c);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [undo, redo, copySelection, pasteClipboard],
  );

  const onAddChain = useCallback(
    (group: string[]) => {
      touch(`chain:${group.join(",")}`);
      setChains((prev) => [...prev, group]);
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
    (n: MNote) => {
      touch(`add:${n.id}`);
      setNotes((prev) => [...prev, n]);
    },
    [touch],
  );
  const updateNote = useCallback(
    (id: string, patch: Partial<MNote>) => {
      touch(`upd:${id}`, false); // 拖动时合并成一步
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n)));
    },
    [touch],
  );
  const removeNote = useCallback((id: string) => {
    touch(`rm:${id}`);
    setNotes((prev) => withoutIds(prev, [id]));
    setSelected((prev) => withoutIds(prev.map((x) => ({ id: x })), [id]).map((o) => o.id));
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
  /** 删除指定连线（键为 "from-to"） */
  const removeLinks = useCallback(
    (keys: string[]) => {
      if (!keys.length) return;
      touch(`rmlink:${keys.join(",")}`);
      setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
    },
    [touch],
  );

  const makeSlide = useCallback(
    (id: string, lane: number, time: number) =>
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, kind: "slide", slideTo: { lane, time } } : n)),
      ),
    [],
  );

  setZoom(zoom);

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
  const persistZoom = (v: number) => {
    try {
      localStorage.setItem("rb-editor.zoom", String(v));
    } catch {
      /* 忽略 */
    }
  };

  const zoomStep = useCallback((dir: number) => {
    setZoomState((z) => Math.min(4, Math.max(0.25, dir > 0 ? z * 1.25 : z / 1.25)));
  }, []);
  // 滚轮：方向与文档相反（向下 = 回到更早），并按当前缩放换算成时间
  const scrollBy = useCallback(
    (deltaY: number) => {
      const msPerPx = 1 / pxPerMs();
      const target = Math.max(0, nowRef.current - deltaY * 3 * msPerPx);
      pushNow(target);
      offsetRef.current = target;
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

  setZoom(zoom);

  // 同侧同时押（双压）→ 金色闪烁光环
  const viewNotes = useMemo(() => markSim(notes), [notes]);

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

  const selectedVo =
    selected.length === 1 ? notes.find((n) => n.id === selected[0])?.vo : undefined;
  const placeView = selectedVo === undefined ? place : { ...place, vo: selectedVo };

  shortcutsRef.current = {
    undo,
    redo,
    save: saveProjectNow,
    openExport: () => setDialog("export"),
    reset: resetProject,
  };

  return (
    <div className="app" data-theme={theme}>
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
          theme={theme}
          onTheme={toggleTheme}
          linkStyle={linkStyle}
          onLinkStyle={patchLinkStyle}
          zoom={zoom}
          onZoom={zoomStep}
          showGrid={showGrid}
          onShowGrid={setShowGrid}
          hitSound={hitSound}
          onHitSound={setHitSound}
        />
        <Playfield
          ref={playfieldRef}
          quant={quant}
          notes={viewNotes}
          selected={selected}
          onSelect={selectNote}
          onClearSelection={clearSelection}
          linkStyle={linkStyle}
          onLinkStyle={patchLinkStyle}
          chains={chains}
          tool={tool}
          bpmEvents={bpmEvents}
          links={links}
          waveform={waveform}
          spectrum={spectrum}
          playing={playing}
          onTogglePlay={togglePlay}
          delay={delay}
          onDelayChange={changeDelay}
          rate={rate}
          onRate={setRate}
          loopA={loopA}
          loopB={loopB}
          onLoopStart={() => setLoopA((v) => (v === null ? Math.round(nowRef.current) : null))}
          onLoopEnd={() => setLoopB((v) => (v === null ? Math.round(nowRef.current) : null))}
          onLoopClear={() => {
            setLoopA(null);
            setLoopB(null);
          }}
          onSeek={seek}
          onZoom={zoomStep}
          onScrollBy={scrollBy}
          showGrid={showGrid}
          zoom={zoom}
          duration={duration}
          lead={CLIENT_LEAD_MS}
          endTime={chart ? Math.max(chart.endTime, duration) : NOW + 20000}
          onAddChain={onAddChain}
          onRemoveChain={onRemoveChain}
          onAddNote={addNote}
          onUpdateNote={updateNote}
          onRemoveNote={removeNote}
          onAddBpm={addBpm}
          onAddLink={addLink}
          onRemoveLinks={removeLinks}
          onRemoveBpm={removeBpm}
          onSlideNode={addSlideNode}
          onRemoveSlideNode={dropSlideNode}
          nearestBpm={nearestBpm}
          place={placeView}
          onMakeSlide={makeSlide}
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

      {dialog === "song" && (
        <SongInfoDialog
          info={meta.info}
          duration={duration}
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
            setMeta((m) => ({
              ...m,
              cover: bytes,
              coverUrl: bytes ? URL.createObjectURL(new Blob([bytes as unknown as BlobPart])) : null,
            }));
            setDialog(null);
          }}
        />
      )}
      {dialog === "preview" && <PreviewDialog onClose={() => setDialog(null)} />}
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
    </div>
  );
}
