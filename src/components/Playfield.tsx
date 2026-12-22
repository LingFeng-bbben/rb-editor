import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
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
  laneCellWidth,
  laneCells,
  mainLaneX,
  sideX,
  topLaneX,
  yFor,
  type LaneLayout,
  type Side,
} from "../geometry";
import type { MNote } from "../project";
import { fmt } from "../util";
import type { Tool } from "./Toolbar";
import type { Waveform } from "../waveform";
import type { BandAnalysis } from "../spectrum";
import { buildGrid, barAt } from "../grid";
import { bpmAt, snapStepMs, snapTime, wheelScrollMs } from "../snap";
import { slideNodes } from "../slideEdit";
import { chainCandidates } from "../chainSelect";
import { planChain } from "../chainPlan";
import { notesInRect } from "../boxSelect";
import {
  fractionToMs,
  mirrorNote,
  randomEnabled,
  speedDragSteps,
  speedNumAfterDrag,
  speedOfNote,
} from "../placement";
import SideTrack from "./SideTrack";

export interface PlayfieldHandle {
  setNow: (ms: number) => void;
}

const GUTTER_X = PAD + RULER_W + SIDE_W;

type Hit = { side: Side; kind: "main" | "top"; lane: number };

type DragBox = {
  mode: "chain" | "select";
  side: Side;
  kind: "main" | "top";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 按在音符上时记下 id（选择工具单击时用） */
  startId: string | null;
  /** Shift 追加选择 */
  additive: boolean;
};

function LaneBackground({ side, laneLayout }: { side: Side; laneLayout: LaneLayout }) {
  const groups =
    laneLayout === "split"
      ? [0, 1, 2].map((i) => ({
          left: topLaneX(side, i, laneLayout) - TOP_LANE_W / 2,
          width: TOP_LANE_W,
        }))
      : [
          {
            left:
              side === "red"
                ? sideX(side)
                : sideX(side) + MAIN_LANE_W * 7 + TOP_GAP,
            width: TOP_LANE_W * 3,
          },
        ];
  return (
    <>
      {groups.map((g, i) => (
        <div key={`g${i}`} className="topgroup" style={{ left: g.left, width: g.width }} />
      ))}
      {[0, 1, 2].map((i) => (
        <span
          key={`t${i}`}
          className="lb lb--top"
          style={{ left: topLaneX(side, i, laneLayout) - TOP_LANE_W / 2, width: TOP_LANE_W }}
        />
      ))}
      {[0, 1, 2, 3, 4, 5, 6].map((l) => (
        <span
          key={`m${l}`}
          className={`lb lb--main ${l % 2 ? "lb--alt" : ""}`}
          style={{ left: mainLaneX(side, l, laneLayout) - MAIN_LANE_W / 2, width: MAIN_LANE_W }}
        />
      ))}
    </>
  );
}

const Playfield = forwardRef<
  PlayfieldHandle,
  {
    quant: number;
    notes: MNote[];
    chains: string[][];
    tool: Tool;
    /** 轨道显示排列（仅影响显示和命中，不改谱面数据） */
    laneLayout: LaneLayout;
    bpmEvents: { time: number; bpm: number }[];
    links: { from: string; to: string }[];
    waveform: Waveform | null;
    spectrum: BandAnalysis | null;
    /** 无 fly 时的默认下落时间 */
    flyTime: number;
    duration: number;
    lead: number;
    endTime: number;
    onAddChain: (group: string[], relane?: Record<string, number>) => void;
    onRemoveChain: (index: number) => void;
    onAddNote: (n: MNote, mirror?: MNote) => void;
    onUpdateNote: (id: string, patch: Partial<MNote>, mirrorId?: string) => void;
    onRemoveNote: (id: string) => void;
    onAddBpm: (time: number, bpm: number) => void;
  onMoveBpm: (index: number, time: number) => void;
    onAddLink: (from: string, to: string) => void;
  onRemoveLinks: (keys: string[]) => void;
  onRemoveBpm: (time: number) => void;
  onSlideNode: (id: string, lane: number, time: number) => void;
  onRemoveSlideNode: (id: string, index: number) => void;
  nearestBpm: (events: { time: number; bpm: number }[], time: number, tol: number) => { time: number; bpm: number } | null;
  /** 新音符的放置参数 */
  place: { num: number; den: number; vo: boolean; random: boolean };
  /** 音符 / 长按工具同时在 1P / 2P 各放一颗 */
  bothSides: boolean;
  /** 「显示分音」：id → 球速标签（5/4） */
  speedLabels: Map<string, string> | null;
  /** 各侧判定线打击音开关（标题栏上的静音按钮） */
  hitSound: { red: boolean; blue: boolean };
  onToggleHitSound: (side: Side) => void;
  /** 用绿色虚线圆环表示随机音符 */
  showRandom: boolean;
  selected: string[];
  onSelect: (id: string, additive: boolean) => void;
  onSelectMany: (ids: string[], additive: boolean) => void;
  onClearSelection: () => void;
    playing: boolean;
    onTogglePlay: () => void;
  /** 谱面延迟（ms），正值 = 谱面相对音频推后 */
  delay: number;
  onDelayChange: (v: number) => void;
  rate: number;
  onRate: (v: number) => void;
    onSeek: (ms: number) => void;
    onZoom: (dir: number) => void;
    onScrollBy: (ms: number) => void;
    showGrid: boolean;
        zoom: number;
  }
>(function Playfield(
  {
    quant,
    notes,
    chains,
    tool,
    laneLayout,
    bpmEvents,
    links,
    waveform,
    spectrum,
    flyTime,
    duration,
    lead,
    endTime,
    onAddChain,
    onRemoveChain,
    onAddNote,
    onUpdateNote,
    onRemoveNote,
    onAddBpm,
  onMoveBpm,
    onAddLink,
  onRemoveLinks,
  onRemoveBpm,
  onSlideNode,
  onRemoveSlideNode,
  nearestBpm,
  place,
  bothSides,
  speedLabels,
  hitSound,
  onToggleHitSound,
  showRandom,
  selected,
  onSelect,
  onSelectMany,
  onClearSelection,
    playing,
    onTogglePlay,
  delay,
  onDelayChange,
  rate,
  onRate,
    onSeek,
    onZoom,
    onScrollBy,
    showGrid,
        zoom,
  },
  ref,
) {
  const fieldRef = useRef<HTMLDivElement>(null);
  const waveRef = useRef<HTMLCanvasElement>(null);
  const nowRef = useRef(0);
  const [h, setH] = useState(0);
  const [band, setBand] = useState<DragBox | null>(null);
  const [win, setWin] = useState({ from: -1e6, to: -1e6 });
  const winRef = useRef(win);
  const judgeRef = useRef<HTMLSpanElement>(null);
  const barTimeRef = useRef<HTMLSpanElement>(null);
  const barNumRef = useRef<HTMLSpanElement>(null);
  const seekRef = useRef<HTMLInputElement>(null);
  const durationRef = useRef(0);
  durationRef.current = duration;
  const judgeStamp = useRef(0);
  const dragRef = useRef<DragBox | null>(null);
  // setNow 是通过 ref 暴露给父组件的：BPM 事件放 ref 里，避免闭包捕获旧值
  const bpmRef = useRef(bpmEvents);
  bpmRef.current = bpmEvents;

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
    const bTop = ((now + lead + delay + base / px) / durMs) * buckets;
    const bBot = ((now + lead + delay + (base - H) / px) / durMs) * buckets;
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

  /** 把静态布局整体平移到当前时间 */
  const applyScroll = (ms: number) => {
    const el = fieldRef.current;
    if (!el) return;
    const ty = `translateY(${ms * pxPerMs()}px)`;
    const layers = el.getElementsByClassName("scroll-y");
    for (let i = 0; i < layers.length; i++) (layers[i] as HTMLElement).style.transform = ty;
  };

  /** 按当前缩放/高度重算可见窗口（缩放后必须重算，否则窗口外的音符会被裁掉） */
  const refreshWindow = () => {
    const spanMs = bodyH / pxPerMs();
    const top = nowRef.current + spanMs * 1.2;
    const bot = nowRef.current - spanMs * 0.4;
    const pad = spanMs * 0.5;
    const next = { from: bot - pad, to: top + pad };
    winRef.current = next;
    setWin(next);
    applyScroll(nowRef.current);
  };

  useImperativeHandle(
    ref,
    () => ({
      setNow(ms: number) {
        nowRef.current = ms;
        applyScroll(ms);
        drawWaveRef.current(ms);

        // 可见时间窗（上下各留半屏），只在滚出缓存范围时才更新 state
        const spanMs = bodyH / pxPerMs();
        const top = ms + spanMs * 1.2;
        const bot = ms - spanMs * 0.4;
        if (top > winRef.current.to || bot < winRef.current.from) refreshWindow();
        if (ms !== judgeStamp.current) {
          judgeStamp.current = ms;
          const txt = fmt(ms);
          if (judgeRef.current) judgeRef.current.textContent = txt;
          if (barTimeRef.current) barTimeRef.current.textContent = txt;
          if (barNumRef.current) barNumRef.current.textContent = `#${barAt(bpmRef.current, ms)}`;
          if (seekRef.current) {
            seekRef.current.value = String(Math.min(ms, Math.max(durationRef.current, 1)));
          }
        }
      },
    }),
    [waveform, spectrum, duration, lead, bodyH],
  );

  // 滚轮：默认滚动谱面，Ctrl+滚轮缩放（必须非 passive 才能 preventDefault）
  useEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        onZoom(e.deltaY > 0 ? -1 : 1);
        return;
      }
      onScrollBy(wheelScrollMs(bpmEvents, nowRef.current, quant, e.deltaY));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onZoom, onScrollBy, bpmEvents, quant]);

  // 连线层是按工具条件挂载的：重新挂载后要补上滚动位移，否则连线还在静态坐标（看不见）
  useEffect(() => {
    applyScroll(nowRef.current);
  }, [tool, links.length]);

  // 缩放 / 高度变化：重算可见窗口 + 重新应用滚动位移（否则 note 会被裁掉/错位）
  useEffect(() => {
    if (bodyH <= 0) return;
    refreshWindow();
    drawWaveRef.current(nowRef.current);
  }, [zoom, bodyH]);

  // 延迟变化：波形要立刻跟着挪（暂停时也要刷新，不能等播放）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
  }, [delay]);

  // 波形数据变化时立刻重画一次（不然要等播放才刷新）
  useEffect(() => {
    drawWaveRef.current(nowRef.current);
  }, [waveform, spectrum]);

  // ── 网格（按 BPM 分段，第一小节从第一个 BPM 标记开始）────────────────
  const { lines: grid, bars } = useMemo(() => {
    if (!ready) return { lines: [], bars: [] };
    const margin = Math.max(1000, (win.to - win.from) * 0.6);
    return buildGrid({
      events: bpmEvents,
      quant,
      zoom,
      from: win.from - margin,
      to: win.to + margin,
      judgeY: judgeY - HEADER_H,
      pxPerMs: pxPerMs(),
      endTime: Math.max(endTime, duration, 1000),
    });
  }, [ready, quant, bpmEvents, endTime, duration, judgeY, zoom, win]);

  const bpmLines = useMemo(
    () => bpmEvents.map((ev) => ({ ...ev, y: yFor(ev.time, judgeY, 0) })),
    [bpmEvents, judgeY, zoom],
  );

  const linkedIds = useMemo(() => {
    const set = new Set<string>();
    for (const l of links) {
      set.add(l.from);
      set.add(l.to);
    }
    return set;
  }, [links]);

  // 黄色标记给连线的起点（第一个、第二个…），终点（最后一个）不标
  const targetIds = useMemo(() => new Set(links.map((l) => l.from)), [links]);

  const noteById = useMemo(() => new Map(notes.map((n) => [n.id, n])), [notes]);

  const point = (id: string) => {
    const n = noteById.get(id);
    if (!n) return { x: 0, y: 0 };
    return {
      x: n.top
        ? topLaneX(n.side, n.lane, laneLayout)
        : mainLaneX(n.side, n.lane, laneLayout),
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
      if (x < x0 || x >= x0 + SIDE_W) continue;
      let cx = x0;
      for (const c of laneCells(side, laneLayout)) {
        const w = laneCellWidth(c);
        if (x >= cx && x < cx + w) {
          if (c.k === "gap") return null;
          return { side, kind: c.k === "top" ? "top" : "main", lane: c.i ?? 0, y };
        }
        cx += w;
      }
    }
    return null;
  };

  const yToTime = (y: number) => nowRef.current + (judgeY - y) / pxPerMs();

  // 当前 BPM（用于吸附）：按点击位置所在 BPM 段算
  const snapMs = snapStepMs(bpmEvents, nowRef.current, quant);
  const snap = (t: number) => snapTime(bpmEvents, t, quant);

  const idAt = (e: React.MouseEvent) => {
    const el = (e.target as HTMLElement).closest("[data-id]");
    return el?.getAttribute("data-id") ?? null;
  };

  // 悬停变实线：命中范围和右键删除一致（都用 idAt 取到音符元素），另外允许直接指向连线
  const [hoverLinks, setHoverLinks] = useState<string[]>([]);
  const [hoverTip, setHoverTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const hoverKey = hoverLinks.join("|");

  const linkKey = (l: { from: string; to: string }) => `${l.from}-${l.to}`;

  /** 点到线段的距离 */
  const segDist = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
  };

  const linkUnder = (clientX: number, clientY: number): string | null => {
    const el = fieldRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const mx = clientX - rect.left;
    // 连线画在 scroll-y 层里（已经被 now 平移过），这里换回静态坐标再比距离
    const my = clientY - rect.top - nowRef.current * pxPerMs();
    let best: string | null = null;
    let bestD = 8;
    const N = 28;
    for (const l of links) {
      const a = point(l.from);
      const b = point(l.to);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2 - Math.min(46, Math.abs(a.x - b.x) * 0.12 + 18);
      let prevX = a.x;
      let prevY = a.y;
      for (let i = 1; i <= N; i++) {
        const t = i / N;
        const it = 1 - t;
        const x = it * it * a.x + 2 * it * t * cx + t * t * b.x;
        const y = it * it * a.y + 2 * it * t * cy + t * t * b.y;
        const d = segDist(mx, my, prevX, prevY, x, y);
        if (d < bestD) {
          bestD = d;
          best = linkKey(l);
        }
        prevX = x;
        prevY = y;
      }
    }
    return best;
  };

  const syncTip = (e: React.MouseEvent) => {
    const n = noteById.get(idAt(e) ?? "");
    if (!n) {
      if (hoverTip) setHoverTip(null);
      return;
    }
    const el = fieldRef.current!;
    const rect = el.getBoundingClientRect();
    const text = `${n.side === "red" ? "1P" : "2P"} 轨道 ${n.lane + 1} · ${fmt(n.time)}${
      n.kind === "long" ? " · 长按 " + Math.round(n.longTime ?? 0) + "ms" : ""
    }${n.kind === "slide" ? " · slide" : ""}${n.top ? " · 上排" : ""}${n.random ? " · 随机" : ""}`;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (!hoverTip || hoverTip.text !== text || Math.abs(hoverTip.x - x) > 6 || Math.abs(hoverTip.y - y) > 6) {
      setHoverTip({ x, y, text });
    }
  };

  const syncHover = (e: React.MouseEvent) => {
    if (tool !== "reflect") {
      if (hoverLinks.length) setHoverLinks([]);
      return;
    }
    const id = idAt(e);
    const byNote = id
      ? links.filter((l) => l.from === id || l.to === id).map(linkKey)
      : [];
    const near = linkUnder(e.clientX, e.clientY);
    const next = byNote.length ? byNote : near ? [near] : [];
    const nextKey = next.join("|");
    if (nextKey !== hoverKey) setHoverLinks(next);
  };

  const [pendingSource, setPendingSource] = useState<string | null>(null);
  const [pendingPos, setPendingPos] = useState<{ x: number; y: number } | null>(null);
  const [slideStart, setSlideStart] = useState<{ id: string; lane: number; created: boolean } | null>(null);
  /** 创建 slide 时的鼠标端点（静态时间坐标，和 scroll-y 层一起滚动） */
  const [slidePos, setSlidePos] = useState<{ x: number; y: number } | null>(null);
  const holdRef = useRef<{ id: string; mirrorId?: string; startTime: number } | null>(null);
  /** BPM 工具：正在拖动的 BPM 线（index 是 bpmEvents 里的下标） */
  const bpmDragRef = useRef<{ index: number; startY: number; moved: boolean } | null>(null);
  /** 下落速度工具：当前拖动的音符与拖动起点 */
  const speedDragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    baseNum: number;
    den: number;
    bpm: number;
    lastSteps: number;
  } | null>(null);

  // 切走 slide / 下落速度工具时结束当前状态
  useEffect(() => {
    if (tool !== "slide") {
      setSlideStart(null);
      setSlidePos(null);
    }
    if (tool !== "speed") speedDragRef.current = null;
  }, [tool]);

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;

    if (tool === "chain" || tool === "select") {
      const hit = laneAt(e.clientX, e.clientY);
      if (tool === "chain" && !hit) return;
      const rect = fieldRef.current!.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const drag: DragBox = {
        mode: tool === "chain" ? "chain" : "select",
        side: hit?.side ?? "red",
        kind: hit?.kind ?? "main",
        x1: x,
        y1: y,
        x2: x,
        y2: y,
        startId: idAt(e),
        additive: e.shiftKey,
      };
      dragRef.current = drag;
      setBand(drag);
      e.preventDefault();
      return;
    }

    if (tool === "speed") {
      const id = idAt(e);
      const n = id ? noteById.get(id) : null;
      if (!id || !n) return;
      const speed = speedOfNote(n, bpmEvents, flyTime, place.den);
      onSelect(id, e.shiftKey);
      speedDragRef.current = {
        id,
        startX: e.clientX,
        startY: e.clientY,
        baseNum: speed.num,
        den: place.den,
        bpm: bpmAt(bpmEvents, n.time),
        lastSteps: 0,
      };
      e.preventDefault();
      return;
    }

    const hit = laneAt(e.clientX, e.clientY);
    if (!hit) return;
    const t = snap(yToTime(hit.y));
    const id = idAt(e);

    if (tool === "note") {
      if (id) {
        onSelect(id, e.shiftKey);
        return; // 点到已有音符：选中，不新建
      }
      onClearSelection();
      const newId = `e${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
      const isTop = hit.kind === "top";
      // 直着下落（voFlag 0）和上排音符必须是固定轨道，只有主轨的普通入场（voFlag 2）才能随机
      const isRandom = randomEnabled(place, isTop);
      // 随机音符也先落在鼠标点的轨道上，等「重新随机」才重新分配
      const lane = hit.lane;
      const primary: MNote = {
        id: newId,
        side: hit.side,
        lane,
        top: isTop,
        time: t,
        kind: "note",
        random: isRandom,
        // 上排音符不走普通入场（voFlag 0）
        vo: isTop ? false : place.vo,
        // 下落时间：n/d 个音符 → 拍数 × 该位置 BPM 的拍长
        fly: fractionToMs(place.num, place.den, bpmAt(bpmEvents, t)),
      };
      const mirror = bothSides ? mirrorNote(primary, `${newId}m`) : undefined;
      onAddNote(primary, mirror);
      holdRef.current = { id: newId, mirrorId: mirror?.id, startTime: t };
    } else if (tool === "bpm") {
      // 8px 内的 BPM 线算命中（比按拍长更符合点击手感）
      const tRaw = yToTime(hit.y);
      const hitEvent = nearestBpm(bpmEvents, tRaw, 8 / pxPerMs());
      if (hitEvent) {
        // 按住已有 BPM 线 → 拖动改时间；没拖动就当作单击，弹窗改数值/删除
        const index = bpmEvents.findIndex((e) => e.time === hitEvent.time);
        bpmDragRef.current = { index, startY: hit.y, moved: false };
        e.preventDefault();
        return;
      }
      const v = window.prompt("新的 BPM", String(bpmAt(bpmEvents, tRaw)));
      const num = Number(v);
      if (v && Number.isFinite(num) && num > 0) onAddBpm(t, num);
    } else if (tool === "reflect") {
      if (!id) return;
      if (!pendingSource) {
        setPendingSource(id);
        return;
      }
      if (pendingSource === id) return;
      // 反射只能跨侧：1P 连 2P，同侧不成立
      const a = noteById.get(pendingSource);
      const b = noteById.get(id);
      if (!a || !b) return;
      if (a.side === b.side) return;
      // 方向按时间定：更早的那颗当父级（起点），与点击顺序无关
      const fromId = a.time <= b.time ? pendingSource : id;
      const toId = a.time <= b.time ? id : pendingSource;
      onAddLink(fromId, toId);
      setPendingSource(null);
      setPendingPos(null);
    } else if (tool === "slide") {
      // slide 只创建在主轨上
      if (hit.kind !== "main") return;
      if (!slideStart) {
        const existing = id ? noteById.get(id) : null;
        if (existing) {
          // 点到已有音符：直接把它当 slide 头（并清掉它的随机轨道）
          if (existing.random) onUpdateNote(existing.id, { random: false });
          setSlideStart({ id: existing.id, lane: hit.lane, created: false });
          setSlidePos(null);
          return;
        }
        // 空白轨道：先生成 slide 头（固定轨道，不能随机）
        const newId = `e${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
        onAddNote({
          id: newId,
          side: hit.side,
          lane: hit.lane,
          time: t,
          kind: "note",
          random: false,
          vo: place.vo,
          fly: fractionToMs(place.num, place.den, bpmAt(bpmEvents, t)),
        });
        setSlideStart({ id: newId, lane: hit.lane, created: true });
        setSlidePos(null);
        return;
      }
      // 之后每次点击都往末尾追加一个拐点
      onSlideNode(slideStart.id, hit.lane, t);
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    const rect = fieldRef.current!.getBoundingClientRect();
    const y = e.clientY - rect.top;
    syncHover(e);
    syncTip(e);

    // 反射：选好源之后，连线跟着鼠标走
    if (tool === "reflect" && pendingSource) {
      setPendingPos({ x: e.clientX - rect.left, y: y - nowRef.current * pxPerMs() });
    }
    // slide 正在创建：黄色条子跟着鼠标
    if (tool === "slide" && slideStart) {
      setSlidePos({ x: e.clientX - rect.left, y: y - nowRef.current * pxPerMs() });
    }

    // BPM 工具：拖动已有 BPM 线，实时改时间（网格跟着走）
    const bd = bpmDragRef.current;
    if (bd && tool === "bpm") {
      if (Math.abs(y - bd.startY) > 2) bd.moved = true;
      if (bd.moved) onMoveBpm(bd.index, Math.round(yToTime(y)));
      return;
    }

    // 下落速度工具：上/右拖增加绿字，下/左拖减小
    const sd = speedDragRef.current;
    if (sd && tool === "speed") {
      const dx = e.clientX - sd.startX;
      const dy = e.clientY - sd.startY;
      const steps = speedDragSteps(dx, dy);
      if (steps !== sd.lastSteps) {
        const nextNum = speedNumAfterDrag(sd.baseNum, dx, dy);
        onUpdateNote(sd.id, { fly: fractionToMs(nextNum, sd.den, sd.bpm) });
        sd.lastSteps = steps;
      }
      return;
    }

    if (dragRef.current) {
      const d = dragRef.current;
      d.x2 = e.clientX - rect.left;
      d.y2 = y;
      setBand({ ...d });
      return;
    }

    // 按住拖动 → 长按（头在较早的一端，往哪边拖都成立）
    const hold = holdRef.current;
    if (hold && tool === "note") {
      const t = snap(yToTime(y));
      const len = Math.abs(t - hold.startTime);
      if (len > snapMs * 0.5) {
        onUpdateNote(
          hold.id,
          {
            kind: "long",
            time: Math.min(t, hold.startTime),
            longTime: Math.round(len),
          },
          hold.mirrorId,
        );
      }
    }
  };

  const finishDrag = () => {
    if (speedDragRef.current) {
      speedDragRef.current = null;
      return;
    }
    const bd = bpmDragRef.current;
    if (bd) {
      bpmDragRef.current = null;
      if (!bd.moved) {
        // 没拖动 = 单击 BPM 线：弹窗改数值（留空删除）
        const ev = bpmEvents[bd.index];
        if (ev) {
          const v = window.prompt("BPM（留空删除）", String(ev.bpm));
          if (v === null) return;
          if (v.trim() === "") {
            onRemoveBpm(ev.time);
            return;
          }
          const num = Number(v);
          if (Number.isFinite(num) && num > 0) onAddBpm(ev.time, num);
        }
      }
      return;
    }
    const d = dragRef.current;
    dragRef.current = null;
    setBand(null);
    holdRef.current = null;
    if (!d) return;

    if (d.mode === "select") {
      const moved = Math.abs(d.x2 - d.x1) > 3 || Math.abs(d.y2 - d.y1) > 3;
      if (!moved) {
        // 单击：点中音符就选它，点空白就清空
        if (d.startId) onSelect(d.startId, d.additive);
        else if (!d.additive) onClearSelection();
        return;
      }
      const picked = notesInRect(
        notes,
        {
          x1: d.x1,
          x2: d.x2,
          fromTime: yToTime(d.y1),
          toTime: yToTime(d.y2),
        },
        laneLayout,
      );
      if (picked.length || !d.additive) onSelectMany(picked.map((n) => n.id), d.additive);
      return;
    }

    // 框选：允许多条轨道（随机音符会被分到不同轨道）
    const picked = chainCandidates(
      notes,
      {
        side: d.side,
        top: d.kind === "top",
        x1: d.x1,
        x2: d.x2,
        fromTime: yToTime(d.y1),
        toTime: yToTime(d.y2),
      },
      laneLayout,
    );

    if (picked.length >= 2) {
      // chain 必须同轨：非随机跨轨不合法；随机成员会被收拢到同一条轨
      const plan = planChain(notes, picked.map((n) => n.id));
      if (!plan.ok) {
        window.alert(plan.error ?? "chain 不合法");
        return;
      }
      onAddChain(plan.group, plan.relane);
    }
  };

  const onContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    // 反射工具：正在连线时，右键优先取消
    if (tool === "reflect" && pendingSource) {
      setPendingSource(null);
      setPendingPos(null);
      return;
    }
    // 反射工具：只删当前亮起的连线，绝不删音符
    if (tool === "reflect") {
      const id = idAt(e);
      const lit = hoverLinks.length
        ? hoverLinks
        : id
          ? links
              .filter((l) => l.from === id || l.to === id)
              .map((l) => `${l.from}-${l.to}`)
          : [];
      if (lit.length) onRemoveLinks(lit);
      return;
    }
    // BPM 工具：右键只删 BPM 线，不碰音符
    if (tool === "bpm") {
      const rect = fieldRef.current!.getBoundingClientRect();
      const t = yToTime(e.clientY - rect.top);
      const ev = nearestBpm(bpmEvents, t, 8 / pxPerMs());
      if (ev) onRemoveBpm(ev.time);
      return;
    }
    const id = idAt(e);
    if (tool === "slide") {
      if (slideStart) {
        // 正在创建 slide：右键确认生成（只点了头还没拐点时视为取消）
        const n = noteById.get(slideStart.id);
        const path = n ? slideNodes(n) : [];
        if (slideStart.created && path.length < 2) onRemoveNote(slideStart.id);
        setSlideStart(null);
        setSlidePos(null);
        return;
      }
      // 不在创建状态：右键只删 slide 的节点（包括头）；普通音符照常走下面的删除逻辑
      const nodeEl = (e.target as Element).closest("[data-slide-id]");
      if (nodeEl) {
        const slideId = nodeEl.getAttribute("data-slide-id");
        const idx = Number(nodeEl.getAttribute("data-slide-index"));
        if (slideId && Number.isFinite(idx)) onRemoveSlideNode(slideId, idx);
        return;
      }
    }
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
    return {
      left: Math.min(band.x1, band.x2),
      width: Math.abs(band.x2 - band.x1),
      top: Math.min(band.y1, band.y2),
      height: Math.abs(band.y2 - band.y1),
    };
  })();

  return (
    <div className="stage">
      <div
        className={`field${tool === "chain" ? " is-chaining" : ""}${showGrid ? "" : " is-nogrid"}`}
        ref={fieldRef}
        style={{ width: FIELD_W }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={finishDrag}
        onMouseLeave={() => {
          if (dragRef.current || speedDragRef.current) finishDrag();
          setPendingPos(null);
          setSlidePos(null);
        }}
        onContextMenu={onContextMenu}
      >
        <div className="field__bg" style={{ top: HEADER_H }}>
          <LaneBackground side="red" laneLayout={laneLayout} />
          <LaneBackground side="blue" laneLayout={laneLayout} />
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

        <SideTrack side="red" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} linked={linkedIds} targets={targetIds} selected={selected} speeds={speedLabels} soundOn={hitSound.red} onToggleSound={() => onToggleHitSound("red")} showRandom={showRandom} laneLayout={laneLayout} />
        <SideTrack side="blue" judgeY={judgeY} height={h} notes={notes} chains={chains} range={win} linked={linkedIds} targets={targetIds} selected={selected} speeds={speedLabels} soundOn={hitSound.blue} onToggleSound={() => onToggleHitSound("blue")} showRandom={showRandom} laneLayout={laneLayout} />

        {tool === "slide" && slideStart && slidePos && (() => {
          const n = noteById.get(slideStart.id);
          if (!n) return null;
          const path = slideNodes(n);
          const last = path[path.length - 1];
          const x1 = mainLaneX(n.side, last.lane, laneLayout);
          const y1 = yFor(last.time, judgeY, 0);
          const dx = slidePos.x - x1;
          const dy = slidePos.y - y1;
          const len = Math.hypot(dx, dy);
          if (len < 1) return null;
          return (
            <div className="slide-preview scroll-y">
              <span
                className="slide__beam slide__beam--preview"
                style={{
                  left: x1,
                  top: y1 - 15,
                  width: len,
                  transform: `rotate(${(Math.atan2(dy, dx) * 180) / Math.PI}deg)`,
                }}
              />
            </div>
          );
        })()}

        <div className="bpm-layer scroll-y">
          {bpmLines.map((b) => (
            <div key={b.time} className="bpmline" style={{ top: b.y }}>
              <span className="bpmline__label">{b.bpm}</span>
            </div>
          ))}
        </div>

        {tool === "reflect" && (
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
            {pendingSource && pendingPos && (() => {
              const a = point(pendingSource);
              const mx = (a.x + pendingPos.x) / 2;
              const my =
                (a.y + pendingPos.y) / 2 -
                Math.min(46, Math.abs(a.x - pendingPos.x) * 0.12 + 18);
              return (
                <path
                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${pendingPos.x} ${pendingPos.y}`}
                  className="linkpath linkpath--preview"
                  markerEnd="url(#rb-arrow)"
                />
              );
            })()}
            {links.map((l) => {
              const a = point(l.from);
              const b = point(l.to);
              const mx = (a.x + b.x) / 2;
              const my = (a.y + b.y) / 2 - Math.min(46, Math.abs(a.x - b.x) * 0.12 + 18);
              return (
                <path
                  key={`${l.from}-${l.to}`}
                  d={`M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`}
                  className={`linkpath${hoverLinks.includes(linkKey(l)) ? " is-solid" : ""}`}
                  markerEnd="url(#rb-arrow)"
                />
              );
            })}
          </g>
        </svg>
        </div>
        )}

        {hoverTip && (
          <div className="note-tip" style={{ left: hoverTip.x + 14, top: hoverTip.y + 16 }}>
            {hoverTip.text}
          </div>
        )}

        {bandRect && (
          <div
            className={`chainband${band?.mode === "select" ? " chainband--select" : ""}`}
            style={{
              left: bandRect.left,
              width: bandRect.width,
              top: bandRect.top,
              height: bandRect.height,
            }}
          />
        )}

        <div className="judge" style={{ top: judgeY }}>
          <div
            className="judge__line"
            style={{ left: sideX("red"), width: sideX("blue") + SIDE_W - sideX("red") }}
          />
          <span className="judge__now" ref={judgeRef} style={{ left: GUTTER_X + GUTTER_W / 2 }}>
            00:00.000
          </span>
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
        <span className="transport__bar" ref={barNumRef} title="当前小节">
          #1
        </span>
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
        <button
          className="transport__btn transport__btn--small"
          title="切换播放倍速"
          onClick={() => onRate(rate === 1 ? 0.5 : 1)}
        >
          {rate === 1 ? "1x" : "0.5x"}
        </button>
        <label className="transport__delay" title="谱面相对音频的偏移，只是编辑器设置，不会写进谱面">
          延迟
          <input
            type="number"
            step={10}
            value={delay}
            onChange={(e) => onDelayChange(Number(e.target.value))}
          />
          ms
        </label>
      </div>
    </div>
  );
});

export default memo(Playfield);
