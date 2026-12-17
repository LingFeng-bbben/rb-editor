import type { MNote } from "../project";
import { noteVisible } from "../notes";
import {
  HEADER_H,
  MAIN_LANE_W,
  SIDE_W,
  TOP_GAP,
  TOP_LANE_W,
  mainLaneX,
  sideX,
  topLaneX,
  yFor,
  type Side,
} from "../geometry";


function SpeakerIcon({ muted }: { muted: boolean }) {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" stroke="none" />
      {muted ? (
        <path d="M16.5 9.5l5 5M21.5 9.5l-5 5" />
      ) : (
        <>
          <path d="M16.5 9a4.5 4.5 0 0 1 0 6" />
          <path d="M19 6.5a8 8 0 0 1 0 11" />
        </>
      )}
    </svg>
  );
}

function NoteGlyph({
  n,
  judgeY,
  linked,
  targets,
  selected,
  speed,
  showRandom,
}: {
  n: MNote;
  judgeY: number;
  linked: Set<string>;
  targets: Set<string>;
  selected: string[];
  /** 「显示分音」时的球速标签，如 5/4 */
  speed?: string;
  /** 用绿色虚线圆环表示随机音符 */
  showRandom: boolean;
}) {
  const ox = sideX(n.side);
  const x = (n.top ? topLaneX(n.side, n.lane) : mainLaneX(n.side, n.lane)) - ox;
  const y = yFor(n.time, judgeY, 0);

  const cls = [
    "note",
    `note--${n.side}`,
    // 上排轨道只能用绿色音符
    n.top ? "note--top" : targets.has(n.id) ? "note--target" : "",
    n.vo ? "note--vo" : "",
    n.sim ? "note--sim" : "",
    n.random ? "note--random" : "",
    n.plain ? "note--plain" : "",
    linked.has(n.id) ? "note--linked" : "",
    selected.includes(n.id) ? "note--selected" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (n.kind === "long") {
    const yTail = yFor(n.time + (n.longTime ?? 0), judgeY, 0);
    return (
      <div
        className={`long long--${n.side}${n.top ? " long--top" : ""}${n.random ? " note--random" : ""}${n.sim ? " note--sim" : ""}`}
        data-id={n.id}
        style={{ left: x, top: yTail, height: Math.max(14, y - yTail) }}
      >
        <span className="long__body" />
        <span className="long__head">
          {showRandom && n.random && <span className="random-ring" />}
        </span>
        <span className="long__cap" />
        {speed && <span className="long__speed">{speed}</span>}
      </div>
    );
  }

  if (n.kind === "slide") {
    // 节点：优先用谱面里的路径（多段）；旧的手画 slide 只有起点 + slideTo
    const path =
      n.slidePath && n.slidePath.length >= 2
        ? n.slidePath
        : n.slideTo
          ? [
              { lane: n.lane, time: n.time },
              { lane: n.slideTo.lane, time: n.slideTo.time },
            ]
          : [];
    if (path.length >= 2) {
      const nodes = path.map((p) => ({
        x: mainLaneX(n.side, p.lane) - ox,
        y: yFor(p.time, judgeY, 0),
      }));
      const R = 15;

      const segs = nodes.slice(0, -1).map((a, i) => {
        const b = nodes[i + 1];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <span
            key={`b${i}`}
            className="slide__beam"
            style={{
              left: a.x - (dx / len) * R,
              top: a.y - (dy / len) * R - R,
              width: len + R * 2,
              transform: `rotate(${ang}deg)`,
            }}
          />
        );
      });

      // 箭头朝向：取最近一个「有横向位移」的相邻段，纯竖直段沿用前一段的方向
      const dirOf = (i: number): "left" | "right" => {
        for (let k = i; k < nodes.length - 1; k++) {
          const dx = nodes[k + 1].x - nodes[k].x;
          if (Math.abs(dx) > 0.5) return dx > 0 ? "right" : "left";
        }
        for (let k = i - 1; k >= 0; k--) {
          const dx = nodes[k + 1].x - nodes[k].x;
          if (Math.abs(dx) > 0.5) return dx > 0 ? "right" : "left";
        }
        return "right";
      };

      const arrows = nodes.slice(0, -1).map((p, i) => {
        const dir = dirOf(i);
        return (
          <span
            key={`n${i}`}
            className={`slide__node slide__node--${n.side} slide__node--${dir}`}
            data-slide-id={n.id}
            data-slide-index={i}
            style={{ left: p.x, top: p.y }}
          />
        );
      });

      const aLast = nodes[nodes.length - 2];
      const bLast = nodes[nodes.length - 1];
      const dx = bLast.x - aLast.x;
      const dy = bLast.y - aLast.y;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const bang = (Math.atan2(dy, dx) * 180) / Math.PI;

      return (
        <>
          {segs}
          {arrows}
          {/* slide 的头：和普通音符一样挂在 hit 时间上 */}
          <span
            className={cls}
            data-id={n.id}
            data-slide-id={n.id}
            data-slide-index={0}
            style={{ left: x, top: y }}
          >
            {showRandom && n.random && <span className="random-ring" />}
            {speed && <span className="note__speed">{speed}</span>}
          </span>
          <span
            className={`slide__cap slide__cap--${n.side}`}
            data-slide-id={n.id}
            data-slide-index={path.length - 1}
            style={{
              left: bLast.x + ux * 9,
              top: bLast.y + uy * 9,
              transform: `translate(-50%, -50%) rotate(${bang + 90}deg)`,
            }}
          />
        </>
      );
    }
  }

  return (
    <span className={cls} data-id={n.id} style={{ left: x, top: y }}>
      {showRandom && n.random && <span className="random-ring" />}
      {speed && <span className="note__speed">{speed}</span>}
    </span>
  );
}

export default function SideTrack({
  side,
  judgeY,
  height,
  notes,
  chains,
  range,
  linked,
  targets,
  selected,
  speeds,
  soundOn,
  onToggleSound,
  showRandom,
}: {
  side: Side;
  judgeY: number;
  height: number;
  notes: MNote[];
  chains: string[][];
  range: { from: number; to: number };
  linked: Set<string>;
  targets: Set<string>;
  selected: string[];
  /** 「显示分音」：id → 球速标签 */
  speeds: Map<string, string> | null;
  /** 本侧判定线打击音是否开启 */
  soundOn: boolean;
  onToggleSound: () => void;
  /** 用绿色虚线圆环表示随机音符 */
  showRandom: boolean;
}) {
  const cells: { k: "top" | "lane" | "gap"; i?: number }[] =
    side === "red"
      ? [
          { k: "top", i: 0 },
          { k: "top", i: 1 },
          { k: "top", i: 2 },
          { k: "gap" },
          ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ k: "lane" as const, i })),
        ]
      : [
          ...[0, 1, 2, 3, 4, 5, 6].map((i) => ({ k: "lane" as const, i })),
          { k: "gap" },
          { k: "top", i: 0 },
          { k: "top", i: 1 },
          { k: "top", i: 2 },
        ];

  // 池化：按整段区间判断可见，超长 hold 不会因为头在窗口外被裁掉
  const mine = notes.filter((n) => n.side === side && noteVisible(n, range));

  // 音符容器从表头下方开始，坐标要减去 HEADER_H
  const y0 = judgeY - HEADER_H;

  // 链只画两端都在可见窗口内的段（池化后端点可能被裁掉）；允许跨轨道，所以画斜线
  const byId = new Map(mine.map((n) => [n.id, n]));
  const chainLinks = chains.flatMap((group) =>
    group.slice(0, -1).flatMap((id, idx) => {
      const na = byId.get(id);
      const nb = byId.get(group[idx + 1]);
      if (!na || !nb) return [];
      const x1 = (na.top ? topLaneX(na.side, na.lane) : mainLaneX(na.side, na.lane)) - sideX(side);
      const x2 = (nb.top ? topLaneX(nb.side, nb.lane) : mainLaneX(nb.side, nb.lane)) - sideX(side);
      const y1 = yFor(na.time, y0, 0);
      const y2 = yFor(nb.time, y0, 0);
      const dx = x2 - x1;
      const dy = y2 - y1;
      return [
        {
          key: `${id}-${group[idx + 1]}`,
          x: (x1 + x2) / 2,
          y: (y1 + y2) / 2,
          len: Math.max(1, Math.hypot(dx, dy)),
          angle: (Math.atan2(dy, dx) * 180) / Math.PI,
          isTop: !!na.top,
        },
      ];
    }),
  );

  return (
    <div className={`side side--${side}`} style={{ left: sideX(side), width: SIDE_W, height }}>
      <div className="side__head">
        <div className="side__title">
          <i /> {side === "red" ? "1P · 红" : "2P · 蓝"}
          <button
            className={`side__mute ${soundOn ? "" : "is-muted"}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSound();
            }}
            title={soundOn ? "静音本侧判定线打击音" : "恢复本侧判定线打击音"}
            aria-label={soundOn ? "静音本侧判定线打击音" : "恢复本侧判定线打击音"}
            aria-pressed={!soundOn}
          >
            <SpeakerIcon muted={!soundOn} />
          </button>
        </div>
        <div className="side__lanes">
          {cells.map((c, idx) =>
            c.k === "gap" ? (
              <span key={idx} className="hcell hcell--gap" style={{ width: TOP_GAP }} />
            ) : c.k === "top" ? (
              <span key={idx} className="hcell hcell--top" style={{ width: TOP_LANE_W }}>
                <img className="sloticon" src="/assets/topslot.png" alt="" />
                {c.i}
              </span>
            ) : (
              <span key={idx} className="hcell hcell--lane" style={{ width: MAIN_LANE_W }}>
                {c.i}
              </span>
            ),
          )}
        </div>
      </div>

      <div className="side__lanes-body" style={{ top: HEADER_H }}>
        <div className="lanes-inner scroll-y">
          {chainLinks.map((l) => (
            <span
              key={l.key}
              className={`chainlink chainlink--${side}${l.isTop ? " chainlink--top" : ""}`}
              style={{
                left: l.x,
                top: l.y,
                width: l.len,
                transform: `translate(-50%, -50%) rotate(${l.angle}deg)`,
              }}
            />
          ))}
          {mine.map((n) => (
            <NoteGlyph
              key={n.id}
              n={n}
              judgeY={y0}
              linked={linked}
              targets={targets}
              selected={selected}
              speed={speeds?.get(n.id)}
              showRandom={showRandom}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
