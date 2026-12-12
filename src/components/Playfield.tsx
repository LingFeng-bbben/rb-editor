import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BEAT_MS,
  FIELD_W,
  GUTTER_W,
  HEADER_H,
  JUDGE_GAP,
  MAIN_LANE_W,
  PAD,
  pxPerMs,
  RULER_W,
  SIDE_W,
  TOP_GAP,
  TOP_LANE_W,
  mainLaneX,
  sideX,
  topLaneX,
  yFor,
  type Side,
} from "../geometry";
import type { MNote } from "../mock";
import type { Tool } from "./Toolbar";
import type { Waveform } from "../waveform";
import type { BandAnalysis } from "../spectrum";
import SideTrack from "./SideTrack";

export interface PlayfieldHandle {
  setNow: (ms: number) => void;
}

const TOP_GROUP_X: Record<Side, number> = {
  red: sideX("red"),
  blue: sideX("blue") + MAIN_LANE_W * 7 + TOP_GAP,
};

const GUTTER_X = PAD + RULER_W + SIDE_W;

type Hit = { side: Side; kind: "main" | "top"; lane: number };

function LaneBackground({ side }: { side: Side }) {
  return (
    <>
      <div className="topgroup" style={{ left: TOP_GROUP_X[side], width: TOP_LANE_W * 3 }} />
      {[0, 1, 2].map((i) => (
        <span
          key={`t${i}`}
          className="lb lb--top"
          style={{ left: topLaneX(side, i) - TOP_LANE_W / 2, width: TOP_LANE_W }}
        />
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((l) => (
        <span
          key={`m${l}`}
          className={`lb lb--main ${l % 2 ? "lb--alt" : ""}`}
          style={{ left: mainLaneX(side, l) - MAIN_LANE_W / 2, width: MAIN_LANE_W }}
        />
      ))}
    </>
  );
}

function fmt(ms: number) {
  const m = Math.floor(ms / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const f = Math.floor(ms % 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(f).padStart(3, "0")}`;
}

const Playfield = forwardRef<
  PlayfieldHandle,
  {
    quant: number;
    notes: MNote[];
    chains: string[][];
    tool: Tool;
    bpmEvents: { time: number; bpm: number }[];
    links: { from: string; to: string }[];
    waveform: Waveform | null;
    spectrum: BandAnalysis | null;
    duration: number;
    lead: number;
    endTime: number;
    onAddChain: (group: string[]) => void;
    onRemoveChain: (index: number) => void;
    onAddNote: (n: MNote) => void;
    onUpdateNote: (id: string, patch: Partial<MNote>) => void;
    onRemoveNote: (id: string) => void;
    onAddBpm: (time: number, bpm: number) => void;
    onAddLink: (from: string, to: string) => void;
    onMakeSlide: (id: string, lane: number, time: number) => void;
    playing: boolean;
    onTogglePlay: () => void;
    onSeek: (ms: number) => void;
    onZoom: (dir: number) => void;
    onScrollBy: (ms: number) => void;
    showGrid: boolean;
    showLinks: boolean;
    showJudge: boolean;
    zoom: number;
  }
>(function Playfield(
  {
    quant,
    notes,
    chains,
    tool,
    bpmEvents,
    links,
    waveform,
    spectrum,
    duration,
    lead,
    endTime,
    onAddChain,
    onRemoveChain,
    onAddNote,
    onUpdateNote,
    onRemoveNote,
    onAddBpm,
    onAddLink,
    onMakeSlide,
    playing,
    onTogglePlay,
    onSeek,
    onZoom,
    onScrollBy,
    showGrid,
    showLinks,
    showJudge,
    zoom,
  },
  ref,
) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const nowRef = useRef(0);
  const [h, setH] = useState(0);
  const [band, setBand] = useState<(Hit & { y1: number; y2: number }) | null>(null);
  const [win, setWin] = useState({ from: -1e6, to: -1e6 });
  const winRef = useRef(win);
  const judgeRef = useRef<HTMLSpanElement>(null);
  const barTimeRef = useRef<HTMLSpanElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
  const durationRef = useRef(0);
  durationRef.current = duration;
  const judgeStamp = useRef(0);
  const dragRef = useRef<(Hit & { startY: number; endY: number }) | null>(null);

  useLayoutEffect(() => {
    const el = fieldRef.current!;
    const measure = () => setH(el.clientHeight);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  const judgeY = h ? h - JUDGE_GAP : 0;
  const ready = h > 200;
  const bodyH = Math.max(0, h - HEADER_H);

  // 波形一次性预渲染：一桶一行，行序按时间倒序（画布上方 = 后面的时间）
  const waveCache = useRef<HTMLCanvasElement | null>(null);

  const renderWave = useCallback(() => {
    const wf = waveform;
    if (!wf || wf.data.length < 2 || !(wf.duration > 0)) {
      waveCache.current = null;
      return;
    }
    const buckets = wf.data.length / 2;
    const cv = document.createElement("canvas");
    cv.width = GUTTER_W;
    cv.height = buckets;
    const c = cv.getContext("2d");
    if (!c) return;

    const center = GUTTER_W / 2;
    const amplitude = GUTTER_W / 2;
    const analysis = spectrum;
    const hop = analysis?.hopSeconds ?? 0;
    c.globalAlpha = analysis ? 0.5 : 1;
    c.fillStyle = "rgba(0, 100, 0, .59)";

    for (let i = 0; i < buckets; i++) {
      const min = wf.data[i * 2];
      const max = wf.data[i * 2 + 1];
      if (min === 0 && max === 0) continue;
      if (analysis && hop > 0 && analysis.frames > 0) {
        const t = (i / buckets) * wf.duration; // 秒
        const frame = Math.min(analysis.frames - 1, Math.max(0, Math.round(t / hop)));
        const k = frame * 3;
        c.fillStyle = `rgb(${analysis.color[k]},${analysis.color[k + 1]},${analysis.color[k + 2]})`;
      }
      const x0 = center - max * amplitude;
      const w = Math.max(1, (max - min) * amplitude);
      c.fillRect(x0, buckets - 1 - i, w, 1);
    }
    waveCache.current = cv;
  }, [waveform, spectrum]);

  useEffect(() => {
    renderWave();
    drawWaveRef.current(nowRef.current);
  }, [renderWave]);

  const drawWave = (now: number) => {
    const cv = waveRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const H = bodyH;
    if (cv.width !== GUTTER_W || cv.height !== H) {
      cv.width = GUTTER_W;
      cv.height = H;
    }
    ctx.clearRect(0, 0, GUTTER_W, H);

    const center = GUTTER_W / 2;
    // MajdataNet：amplitude = height/2，中心线两侧对称
    const amplitude = GUTTER_W / 2;

    // 中线
    ctx.fillStyle = "rgba(120, 150, 180, 0.25)";
    ctx.fillRect(center - 0.5, 0, 1, H);

    const wf = waveform;
    const off = waveCache.current;
    if (!wf || !off || !(wf.duration > 0)) return;
    const buckets = wf.data.length / 2;
    const durMs = wf.duration * 1000;
    const px = pxPerMs();
    const base = H - JUDGE_GAP;

    // 画布上下边界对应的桶（上方时间更大）
    const bTop = ((now + lead + base / px) / durMs) * buckets;
    const bBot = ((now + lead + (base - H) / px) / durMs) * buckets;
    const span = bTop - bBot;
    if (!(span > 0)) return;

    const visTop = Math.min(bTop, buckets);
    const visBot = Math.max(bBot, 0);
    if (visTop <= visBot) return;

    const srcY = buckets - visTop;
    const srcH = visTop - visBot;
    const dy = ((bTop - visTop) / span) * H;
    const dh = ((visTop - visBot) / span) * H;
    ctx.drawImage(off, 0, srcY, GUTTER_W, srcH, 0, dy, GUTTER_W, dh);
  };

  // 供 setNow / 预渲染后调用（避免闭包过期）
  const drawWaveRef = useRef(drawWave);
  drawWaveRef.current = drawWave;

  useImperativeHandle(
    ref,
    () => ({
      setNow(ms: number) {
        nowRef.current = ms;
        const el = fieldRef.current;
        if (el) {
          const ty = `translateY(${ms * pxPerMs()}px)`;
          const layers = el.getElementsByClassName("scroll-y");
          for (let i = 0; i < layers.length; i++) (layers[i] as HTMLElement).style.transform = ty;
        }
        drawWaveRef.current(ms);

        // 可见时间窗（上下各留半屏），只在滚出缓存范围时才更新 state
        const spanMs = bodyH / pxPerMs();
        const top = ms + spanMs * 1.2;
        const bot = ms - spanMs * 0.4;
        if (top > winRef.current.to || bot < winRef.current.from) {
          const pad = spanMs * 0.5;
          const next = { from: bot - pad, to: top + pad };
          winRef.current = next;
          setWin(next);
        }
        if (Math.abs(ms - judgeStamp.current) > 90) {
          judgeStamp.current = ms;
          const txt = fmt(ms);
          if (judgeRef.current) judgeRef.current.textContent = txt;
          if (barTimeRef.current) barTimeRef.current.textContent = txt;
          if (seekRef.current) {
            seekRef.current.value = String(Math.min(ms, Math.max(durationRef.current, 1)));
          }
        }
      },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [waveform, spectrum, duration, lead, bodyH],
  );

  // 滚轮：默认滚动谱面，Ctrl+滚轮缩放（必须非 passive 才能 preventDefault）
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) onZoom(e.deltaY > 0 ? -1 : 1);
      else onScrollBy(e.deltaY * 6);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onZoom, onScrollBy]);

  // 波形数据或高度变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waveform, spectrum, bodyH]);

  // ── 网格（按 BPM 分段，第一小节从第一个 BPM 标记开始）────────────────
  const { grid, bars } = useMemo(() => {
    const g: { y: number; kind: "bar" | "beat" | "sub"; key: string }[] = [];
    const b: { y: number; num: number }[] = [];
    if (!ready) return { grid: g, bars: b };

    const stepBeats = 4 / quant;
    const pxStep = stepBeats * 76 * zoom;
    const stride = Math.max(1, Math.ceil(5 / Math.max(pxStep, 0.001)));
    const step = stepBeats * stride;

    const events = (bpmEvents.length ? [...bpmEvents] : [{ time: 0, bpm: 175 }]).sort(
      (x, z) => x.time - z.time,
    );
    const origin = events[0].time;
    const end = Math.max(endTime, duration, 1000);
    // 只生成可见窗口内的线（外面留半屏余量）
    const margin = Math.max(1000, (win.to - win.from) * 0.6);
    const from = Math.max(origin - 1, win.from - margin);
    const to = Math.min(end, win.to + margin);

    let beatAt = 0; // 段起点对应的全局拍号
    let lastBar = -1e9;

    for (let i = 0; i < events.length; i++) {
      const segStart = i === 0 ? origin : events[i].time;
      const segEnd = i + 1 < events.length ? events[i + 1].time : Number.POSITIVE_INFINITY;
      const beatMs = 60000 / (events[i].bpm > 0 ? events[i].bpm : 120);

      if (segStart < to && segEnd > from) {
        // 全局拍号对齐：k 取 step 的整数倍，只在本段范围内出现
        const k0 = Math.max(beatAt, Math.ceil((beatAt - 1e-9) / step) * step);
        for (let k = k0; ; k += step) {
          const t = segStart + (k - beatAt) * beatMs;
          if (t > segEnd || t > to) break;
          if (t < from) continue;
          const y = yFor(t, judgeY - HEADER_H, 0);
          const isBar = Math.abs(k / 4 - Math.round(k / 4)) < 1e-6;
          const isBeat = Math.abs(k - Math.round(k)) < 1e-6;
          g.push({ y, kind: isBar ? "bar" : isBeat ? "beat" : "sub", key: `s${i}-${Math.round(k * 1000)}` });
          if (isBar && k / 4 > lastBar + 0.5) {
            lastBar = k / 4;
            b.push({ y, num: Math.round(k / 4) + 1 });
          }
        }
      }

      if (segEnd === Number.POSITIVE_INFINITY) break;
      beatAt += (segEnd - segStart) / beatMs;
    }
    return { grid: g, bars: b };
  }, [ready, quant, bpmEvents, endTime, duration, judgeY, zoom, win]);

  const bpmLines = useMemo(
    () => bpmEvents.map((ev) => ({ ...ev, y: yFor(ev.time, judgeY, 0) })),
    [bpmEvents, judgeY, zoom],
  );

  const noteById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);

  const point = (id: string) => {
    const n = noteById.get(id);
    if (!n) return { x: 0, y: 0 };
    return {
      x: n.top ? topLaneX(n.side, n.lane) : mainLaneX(n.side, n.lane),
      y: yFor(n.time, judgeY, 0),
    };
  };

  // ── chain 框选 ────────────────────────────────────────
  const laneAt = (clientX: number, clientY: number): (Hit & { y: number }) | null => {
    const el = fieldRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const side of ["red", "blue"] as Side[]) {
      const x0 = sideX(side);
      if (x < x0 || x > x0 + SIDE_W) continue;
      const topBase = side === "red" ? x0 : x0 + MAIN_LANE_W * 7 + TOP_GAP;
      const mainBase = side === "red" ? x0 + TOP_LANE_W * 3 + TOP_GAP : x0;
      if (x >= topBase && x < topBase + TOP_LANE_W * 3) {
        return { side, kind: "top", lane: 2 - Math.floor((x - topBase) / TOP_LANE_W), y };
      }
      if (x >= mainBase && x < mainBase + MAIN_LANE_W * 7) {
        return { side, kind: "main", lane: 6 - Math.floor((x - mainBase) / MAIN_LANE_W), y };
      }
    }
    return null;
  };

  const yToTime = (y: number) => nowRef.current + (judgeY - y) / pxPerMs();

  // 当前 BPM（用于吸附）
  const currentBpm = bpmEvents[0]?.bpm || 150;
  const snapMs = (60000 / currentBpm) * (4 / quant);
  const snap = (t: number) => Math.round(t / snapMs) * snapMs;

  const idAt = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest("[data-id]");
    return el?.getAttribute("data-id") ?? null;
  };

  const [pendingSource, setPendingSource] = useState<string | null>(null);
  const [slideStart, setSlideStart] = useState<{ id: string; lane: number } | null>(null);
  const holdRef = useRef<{ id: string; startTime: number } | null>(null);

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;

    if (tool === "chain") {
      const hit = laneAt(e.clientX, e.clientY);
      if (!hit) return;
      dragRef.current = { side: hit.side, kind: hit.kind, lane: hit.lane, startY: hit.y, endY: hit.y };
      setBand({ side: hit.side, kind: hit.kind, lane: hit.lane, y1: hit.y, y2: hit.y });
      e.preventDefault();
      return;
    }

    const hit = laneAt(e.clientX, e.clientY);
    if (!hit) return;
    const t = snap(yToTime(hit.y));
    const id = idAt(e);

    if (tool === "note") {
      if (id) return; // 点到已有音符就不新建
      const newId = `e${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
      onAddNote({
        id: newId,
        side: hit.side,
        lane: hit.lane,
        top: hit.kind === "top",
        time: t,
        kind: "note",
      });
      holdRef.current = { id: newId, startTime: t };
    } else if (tool === "bpm") {
      const v = window.prompt("新的 BPM", String(currentBpm));
      const num = Number(v);
      if (v && Number.isFinite(num) && num > 0) onAddBpm(t, num);
    } else if (tool === "reflect") {
      if (!id) return;
      if (!pendingSource) setPendingSource(id);
      else if (pendingSource !== id) {
        onAddLink(pendingSource, id);
        setPendingSource(null);
      }
    } else if (tool === "slide") {
      if (!slideStart) {
        if (!id) return; // 第一次必须点在某颗音符上
        setSlideStart({ id, lane: hit.lane });
      } else {
        // 第二次点终点，可以点在空白处
        onMakeSlide(slideStart.id, hit.lane, t);
        setSlideStart(null);
      }
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    const y = e.clientY - fieldRef.current!.getBoundingClientRect().top;

    if (dragRef.current) {
      const d = dragRef.current;
      d.endY = y;
      setBand({ side: d.side, kind: d.kind, lane: d.lane, y1: d.startY, y2: y });
      return;
    }

    // 按住拖动 → 长按（头在较早的一端，往哪边拖都成立）
    const hold = holdRef.current;
    if (hold && tool === "note") {
      const t = snap(yToTime(y));
      const len = Math.abs(t - hold.startTime);
      if (len > snapMs * 0.5) {
        onUpdateNote(hold.id, {
          kind: "long",
          time: Math.min(t, hold.startTime),
          longTime: Math.round(len),
        });
      }
    }
  };

  const finishDrag = () => {
    const d = dragRef.current;
    dragRef.current = null;
    setBand(null);
    holdRef.current = null;
    if (!d) return;

    const t1 = yToTime(Math.min(d.startY, d.endY));
    const t2 = yToTime(Math.max(d.startY, d.endY));
    const tA = Math.min(t1, t2);
    const tB = Math.max(t1, t2);
    const picked = notes
      .filter((n) => n.side === d.side && (d.kind === "top" ? !!n.top : !n.top) && n.lane === d.lane)
      .filter((n) => n.time >= tA && n.time <= tB)
      .sort((a, z) => a.time - z.time);

    if (picked.length >= 2) onAddChain(picked.map((n) => n.id));
  };

  const onContextMenu = (e: React.MouseEvent) => {
    const id = idAt(e);
    if (!id) return;
    if (tool === "chain") {
      const idx = chains.findIndex((g) => g.includes(id));
      if (idx >= 0) {
        e.preventDefault();
        onRemoveChain(idx);
      }
      return;
    }
    // 其它工具：右键删音符
    e.preventDefault();
    onRemoveNote(id);
  };

  const bandRect = (() => {
    if (!band) return null;
    const cx = band.kind === "top" ? topLaneX(band.side, band.lane) : mainLaneX(band.side, band.lane);
    const w = band.kind === "top" ? TOP_LANE_W : MAIN_LANE_W;
    const top = Math.min(band.y1, band.y2);
    return { left: cx - w / 2, width: w, top, height: Math.abs(band.y2 - band.y1) };
  })();

  return (
    <div className="stage">
      <div
        className={`field${tool === "chain" ? " is-chaining" : ""}${showGrid ? "" : " is-nogrid"}${showLinks ? "" : " is-nolinks"}${showJudge ? "" : " is-nojudge"}`}
        ref={fieldRef}
        style={{ width: FIELD_W }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={finishDrag}
        onMouseLeave={() => dragRef.current && finishDrag()}
        onContextMenu={onContextMenu}
      >
        <div className="field__bg" style={{ top: HEADER_H }}>
          <LaneBackground side="red" />
          <LaneBackground side="blue" />
        </div>

        <div className="field__grid" style={{ top: HEADER_H }}>
          <div className="grid-inner scroll-y">
            {grid.map((g) => (
              <div key={g.key} className={`gline gline--${g.kind}`} style={{ top: g.y }} />
            ))}
          </div>
        </div>

        <div className="ruler" style={{ width: RULER_W, top: HEADER_H, height: bodyH }}>
          <div className="ruler-inner scroll-y">
            {bars.map((b) => (
              <span key={b.num} className="ruler__num" style={{ top: b.y }}>
                {b.num}
              </span>
            ))}
          </div>
        </div>

        <div className="wavecol" style={{ left: GUTTER_X, width: GUTTER_W, top: HEADER_H, height: bodyH }}>
          <canvas ref={waveRef} className="wavecol__canvas" />
          <span className="wavecol__label">AUDIO</span>
        </div>

        <SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />
        <SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} />

        <div className="bpm-layer scroll-y">
          {bpmLines.map((b) => (
            <div key={b.time} className="bpmline" style={{ top: b.y }}>
              <span className="bpmline__label">{b.bpm}</span>
            </div>
          ))}
        </div>

        <div className="links-wrap scroll-y">
        <svg className="links" width={FIELD_W} height={h} aria-hidden>
          <defs>
            <marker
              id="rb-arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M0 0 L10 5 L0 10 z" fill="#ffc451" />
            </marker>
          </defs>
          <g>
            {links.map((l) => {
              const a = point(l.from);
              const b = point(l.to);
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2 - Math.min(46, Math.abs(a.x - b.x) * 0.12 + 18);
              return (
                <path
                  key={`${l.from}-${l.to}`}
                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                  className="linkpath"
                  markerEnd="url(#rb-arrow)"
                />
              );
            })}
          </g>
        </svg>
        </div>

        {bandRect && (
          <div
            className="chainband"
            style={{
              left: bandRect.left,
              width: bandRect.width,
              top: bandRect.top,
              height: bandRect.height,
            }}
          />
        )}

        <div className="past" style={{ top: judgeY + 1 }} />
        <div className="judge" style={{ top: judgeY }}>
          <span className="judge__label">判定线</span>
          <div className="judge__line" />
          <span className="judge__now" ref={judgeRef} style={{ left: GUTTER_X + GUTTER_W / 2 }}>
            00:00.000
          </span>
          <span className="judge__hint">音符到达这里发声</span>
        </div>
      </div>

      <div className="stage__legend">
        <span className="lg lg--note">普通音符</span>
        <span className="lg lg--target">反射目标</span>
        <span className="lg lg--sim">同时押</span>
        <span className="lg lg--top">上排</span>
        <span className="lg lg--long">长按</span>
        <span className="lg lg--slide">slide</span>
        <span className="lg lg--chain">chain</span>
        <span className="lg lg--bpm">BPM 变化</span>
        <span className="lg lg--link">反射连线</span>
      </div>

      <div className="transport transport--bar">
        <button className="transport__btn" onClick={onTogglePlay}>
          {playing ? "❚❚" : "▶"}
        </button>
        <span className="transport__time" ref={barTimeRef}>
          {fmt(nowRef.current)}
        </span>
        <input
          ref={seekRef}
          className="transport__seek"
          type="range"
          min={0}
          max={Math.max(duration, 1)}
          defaultValue={0}
          onChange={(e) => onSeek(Number(e.target.value))}
        />
        <span className="transport__time">{fmt(duration)}</span>
      </div>
    </div>
  );
});

export default memo(Playfield);
