import { useCallback, useEffect, useRef, useState } from "react";
import MenuBar, { type Command, type Difficulty } from "./components/MenuBar";
import Toolbar, { type Tool } from "./components/Toolbar";
import Playfield, { type PlayfieldHandle } from "./components/Playfield";
import { CoverDialog, ExportDialog, PreviewDialog, SongInfoDialog } from "./components/Dialogs";
import { NOTES, CHAINS, type MNote } from "./mock";
import { NOW } from "./geometry";
import { loadRbPackage, type RbPackage } from "./rb/package";
import type { RbChart } from "./rb/rbff";
import { chartToNotes, chartLinks } from "./rb/toEditor";

type DialogKind = "song" | "cover" | "preview" | "export" | null;

const initialDialog = new URLSearchParams(location.search).get("dialog") as DialogKind;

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
  const [now, setNow] = useState(NOW);
  const [randSeed, setRandSeed] = useState(1);
  const [pkg, setPkg] = useState<RbPackage | null>(null);
  const [chart, setChart] = useState<RbChart | null>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [peaks, setPeaks] = useState<number[]>([]);

  const fileRef = useRef<HTMLInputElement>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const bufferRef = useRef<AudioBuffer | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const startAtRef = useRef(0);
  const offsetRef = useRef(0);
  const rafRef = useRef(0);
  const leadRef = useRef(0);

  const stopTicking = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = 0;
  };

  const playfieldRef = useRef<PlayfieldHandle>(null);
  const nowRef = useRef(NOW);
  const uiStampRef = useRef(0);

  const pushNow = useCallback((t: number) => {
    nowRef.current = t;
    playfieldRef.current?.setNow(t);
    if (Math.abs(t - uiStampRef.current) > 90) {
      uiStampRef.current = t;
      setNow(t);
    }
  }, []);

  const tick = useCallback(() => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    pushNow(offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000);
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
    const offset = Math.min((offsetRef.current + leadRef.current) / 1000, buf.duration);
    src.start(0, offset);
    srcRef.current = src;
    startAtRef.current = ctx.currentTime;
    setPlaying(true);
    stopTicking();
    tick();
    src.onended = () => {
      if (srcRef.current === src) {
        setPlaying(false);
        stopTicking();
      }
    };
  }, [tick]);

  const pause = useCallback(() => {
    const ctx = ctxRef.current;
    if (ctx) offsetRef.current = offsetRef.current + (ctx.currentTime - startAtRef.current) * 1000;
    srcRef.current?.stop();
    srcRef.current = null;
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
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [playing, pause, play]);

  /** 导入/换难度前先把播放停掉，否则旧的音频时钟会把 now 顶飞 */
  const stopPlayback = useCallback(() => {
    try {
      srcRef.current?.stop();
    } catch {
      /* 已经停了 */
    }
    srcRef.current = null;
    offsetRef.current = 0;
    setPlaying(false);
    stopTicking();
  }, []);

  const applyChart = useCallback((p: RbPackage, diff: Difficulty) => {
    const c = p.charts[diff] ?? p.charts.Hard ?? p.charts.Medium ?? p.charts.Basic;
    if (!c) return;
    stopPlayback();
    setChart(c);
    setNotes(chartToNotes(c, randSeed));
    setChains([]);
    pushNow(0);
  }, [stopPlayback]);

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
      setPeaks([]);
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

        // 这些 .rb 的 bgm 前面常带 2~3 秒静音，谱面的 0 秒是对着“音乐起点”的
        const chAll = buf.getChannelData(0);
        const sr = buf.sampleRate;
        const win = Math.max(1, Math.floor(sr * 0.01));
        let firstSound = 0;
        for (let i = 0; i + win < chAll.length; i += win) {
          let peak = 0;
          for (let j = 0; j < win; j += 4) peak = Math.max(peak, Math.abs(chAll[i + j]));
          if (peak > 0.02) {
            firstSound = i / sr;
            break;
          }
        }
        const lead = firstSound > 0.3 ? firstSound : 0;
        leadRef.current = lead * 1000;
        setDuration(Math.max(0, buf.duration * 1000 - lead * 1000));
        const ch = buf.getChannelData(0);
        const bins = 900;
        const step = Math.floor(ch.length / bins) || 1;
        const out: number[] = [];
        for (let i = 0; i < bins; i++) {
          let m = 0;
          for (let j = 0; j < step; j += 8) m = Math.max(m, Math.abs(ch[i * step + j] ?? 0));
          out.push(m);
        }
        const mx = Math.max(...out, 1e-6);
        setPeaks(out.map((v) => Math.min(1, v / mx)));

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
        />
        <Playfield
          ref={playfieldRef}
          quant={quant}
          notes={notes}
          chains={chains}
          tool={tool}
          bpmEvents={
            chart
              ? [
                  { time: 0, bpm: chart.bpm },
                  ...chart.bpms.filter((b) => b.time > 0 && b.bpm > 0),
                ]
              : MOCK_BPM
          }
          links={chart ? chartLinks(chart) : []}
          peaks={peaks}
          duration={duration}
          lead={leadRef.current}
          endTime={chart ? Math.max(chart.endTime, duration) : NOW + 20000}
          onAddChain={onAddChain}
          onRemoveChain={onRemoveChain}
        />
      </div>

      <div className="transport">
        <button className="transport__btn" onClick={() => (playing ? pause() : void play())}>
          {playing ? "❚❚" : "▶"}
        </button>
        <span className="transport__time">{fmt(now)}</span>
        <input
          className="transport__seek"
          type="range"
          min={0}
          max={Math.max(duration, 1)}
          value={Math.min(now, duration || now)}
          onChange={(e) => seek(Number(e.target.value))}
        />
        <span className="transport__time">{fmt(duration)}</span>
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
