import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MenuBar, { type Command, type Difficulty } from "./components/MenuBar";
import Toolbar, { type Tool } from "./components/Toolbar";
import Playfield, { type PlayfieldHandle } from "./components/Playfield";
import { CoverDialog, ExportDialog, PreviewDialog, SongInfoDialog } from "./components/Dialogs";
import { NOTES, CHAINS, type MNote } from "./mock";
import { NOW, pxPerMs, setZoom } from "./geometry";
import { loadRbPackage, type RbPackage } from "./rb/package";
import { buildWaveform, type Waveform } from "./waveform";
import type { BandAnalysis } from "./spectrum";
import type { RbChart } from "./rb/rbff";
import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";

type DialogKind = "song" | "cover" | "preview" | "export" | null;

const initialDialog = new URLSearchParams(location.search).get("dialog") as DialogKind;

/** 客户端（REFLEX BEAT plus 移植版）播放时固定把音频起点后移 1500ms */
const CLIENT_LEAD_MS = 1500;

const MOCK_BPM = [
  { time: 0, bpm: 175 },
  { time: NOW + 8.5 * (60000 / 175), bpm: 160 },
];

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

  const [chains, setChains] = useState<string[][]>(() => CHAINS.map((g) => [...g]));
  const [notes, setNotes] = useState<MNote[]>(NOTES);
  const [randSeed, setRandSeed] = useState(1);
  const [pkg, setPkg] = useState<RbPackage | null>(null);
  const [chart, setChart] = useState<RbChart | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [waveform, setWaveform] = useState<Waveform | null>(null);
  const [spectrum, setSpectrum] = useState<BandAnalysis | null>(null);
  const [zoom, setZoomState] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  // 谱面延迟（编辑器设置，不写进谱面）：正值 = 谱面相对音频推后
  const [delay, setDelay] = useState(() => {
    const v = Number(localStorage.getItem("rb-editor.delay") ?? 0);
    return Number.isFinite(v) ? Math.max(-5000, Math.min(5000, Math.round(v))) : 0;
  });
  const delayRef = useRef(delay);
  delayRef.current = delay;
  const [hitSound, setHitSound] = useState(true);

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

  const fileRef = useRef<HTMLInputElement>(null);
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
    return offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000;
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
        const when = s.started + (t - s.offset) / 1000;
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
    let pos = sm.pos + (now - sm.perf);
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
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const offset = Math.min((offsetRef.current + CLIENT_LEAD_MS + delayRef.current) / 1000, buf.duration);
    // BGM 和正解音都按同一个 AudioContext 时间点排程，做到采样级对齐
    const started = ctx.currentTime + 0.02;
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
      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
        const step = e.shiftKey ? 1000 : 200;
        pushNow(nowRef.current + (e.code === "ArrowRight" ? step : -step));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, play, pushNow]);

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

  const applyChart = useCallback((p: RbPackage, diff: Difficulty) => {
    const c = p.charts[diff] ?? p.charts.Hard ?? p.charts.Medium ?? p.charts.Basic;
    if (!c) return;
    stopPlayback();
    setChart(c);
    setNotes(chartToNotes(c, randSeed));
    setChains(chartChains(c));
    setBpmEvents([
      { time: 0, bpm: c.bpm },
      ...c.bpms.filter((b) => b.time > 0 && b.bpm > 0),
    ]);
    setLinks(chartLinks(c));
    pushNow(0);
  }, [stopPlayback, randSeed]);

  useEffect(() => {
    if (pkg) applyChart(pkg, difficulty);
  }, [difficulty, pkg, applyChart]);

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
      applyChart(p, difficulty);

      if (p.bgm) {
        const ctx = (ctxRef.current ??= new AudioContext());
        const data = p.bgm.slice().buffer;
        const buf = await ctx.decodeAudioData(data);
        bufferRef.current = buf;
        setDuration(Math.max(0, buf.duration * 1000 - CLIENT_LEAD_MS));
        setWaveform(buildWaveform(buf));

        // 三频段取色放到 Worker 里算，别卡住界面
        const samples = new Float32Array(buf.getChannelData(0));
        const worker = new Worker(new URL("./workers/spectrum.worker.ts", import.meta.url), {
          type: "module",
        });
        worker.onmessage = (ev: MessageEvent<BandAnalysis>) => {
          setSpectrum(ev.data);
          worker.terminate();
        };
        worker.postMessage({ samples, sampleRate: buf.sampleRate }, [samples.buffer]);

      }
    } catch (err) {
      console.error(err);
      alert(`导入失败：${(err as Error).message}`);
    }
  };

  /** 重新随机轨道 */
  const reshuffle = useCallback(() => {
    const next = randSeed + 1;
    setRandSeed(next);
    if (chart) setNotes(chartToNotes(chart, next));
  }, [chart, randSeed]);

  const onCommand = useCallback((c: Command) => {
    if (c === "import") {
      fileRef.current?.click();
      return;
    }
    if (c === "song" || c === "cover" || c === "preview" || c === "export") setDialog(c);
  }, []);

  const onAddChain = useCallback((group: string[]) => setChains((prev) => [...prev, group]), []);
  const onRemoveChain = useCallback(
    (index: number) => setChains((prev) => prev.filter((_, i) => i !== index)),
    [],
  );

  // ── 编辑操作 ──────────────────────────────────────
  const addNote = useCallback((n: MNote) => setNotes((prev) => [...prev, n]), []);
  const updateNote = useCallback(
    (id: string, patch: Partial<MNote>) =>
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, ...patch } : n))),
    [],
  );
  const removeNote = useCallback((id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    setLinks((prev) => prev.filter((l) => l.from !== id && l.to !== id));
    setChains((prev) => prev.map((g) => g.filter((x) => x !== id)).filter((g) => g.length >= 2));
  }, []);
  const addBpm = useCallback(
    (time: number, value: number) =>
      setBpmEvents((prev) =>
        [...prev.filter((b) => Math.abs(b.time - time) > 1), { time, bpm: value }].sort(
          (a, b) => a.time - b.time,
        ),
      ),
    [],
  );
  const addLink = useCallback(
    (from: string, to: string) =>
      setLinks((prev) =>
        prev.some((l) => l.from === from && l.to === to) ? prev : [...prev, { from, to }],
      ),
    [],
  );
  /** 删除指定连线（键为 "from-to"） */
  const removeLinks = useCallback((keys: string[]) => {
    if (!keys.length) return;
    setLinks((prev) => prev.filter((l) => !keys.includes(`${l.from}-${l.to}`)));
  }, []);

  const makeSlide = useCallback(
    (id: string, lane: number, time: number) =>
      setNotes((prev) =>
        prev.map((n) => (n.id === id ? { ...n, kind: "slide", slideTo: { lane, time } } : n)),
      ),
    [],
  );

  setZoom(zoom);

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

  // 全局禁用浏览器右键菜单（右键完全由编辑器自己处理）
  useEffect(() => {
    const block = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("contextmenu", block);
    return () => window.removeEventListener("contextmenu", block);
  }, []);

  return (
    <div className="app">
      <MenuBar
        onCommand={onCommand}
        difficulty={difficulty}
        onDifficulty={setDifficulty}
        songTitle={pkg?.info.title}
      />

      <div className="work">
        <Toolbar
          quant={quant}
          onQuant={setQuant}
          tool={tool}
          onTool={setTool}
          onReshuffle={reshuffle}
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

      {dialog === "song" && <SongInfoDialog onClose={() => setDialog(null)} />}
      {dialog === "cover" && <CoverDialog onClose={() => setDialog(null)} />}
      {dialog === "preview" && <PreviewDialog onClose={() => setDialog(null)} />}
      {dialog === "export" && <ExportDialog onClose={() => setDialog(null)} />}
    </div>
  );
}
