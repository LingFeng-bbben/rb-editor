import { LINKS, type MNote } from "../mock";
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

const LINKED = new Set(LINKS.flatMap((l) => [l.from, l.to]));

function NoteGlyph({ n, judgeY }: { n: MNote; judgeY: number }) {
  const ox = sideX(n.side);
  const x = (n.top ? topLaneX(n.side, n.lane) : mainLaneX(n.side, n.lane)) - ox;
  const y = yFor(n.time, judgeY, 0);

  const cls = [
    "note",
    `note--${n.side}`,
    // 上排轨道只能用绿色音符
    n.top ? "note--top" : n.target ? "note--target" : "",
    n.vo ? "note--vo" : "",
    n.sim ? "note--sim" : "",
    n.random ? "note--random" : "",
    LINKED.has(n.id) ? "note--linked" : "",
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
        <span className="long__head" />
        <span className="long__cap" />
      </div>
    );
  }

  if (n.kind === "slide" && n.slideTo) {
    // 箭头按 lane 等分，落在轨道中心；第一个到最后一个 node 之间连黄线
    const laneDelta = n.slideTo.lane - n.lane;
    const laneSteps = Math.max(1, Math.abs(laneDelta));
    const count = Math.max(2, Math.min(9, laneSteps + 1));
    const nodes = Array.from({ length: count }, (_, i) => {
      const t = i / (count - 1);
      const lane = Math.round(n.lane + laneDelta * t);
      return {
        x: mainLaneX(n.side, lane) - ox,
        y: yFor(n.time + (n.slideTo!.time - n.time) * t, judgeY, 0),
      };
    });

    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const bx = last.x - first.x;
    const by = last.y - first.y;
    const blen = Math.hypot(bx, by) || 1;
    const bang = (Math.atan2(by, bx) * 180) / Math.PI;
    const bux = bx / blen;
    const buy = by / blen;
    const dir = bux >= 0 ? "right" : "left";
    const R = 15;

    return (
      <>
        {/* 光带两端圆头的圆心落在首尾 note 上 */}
        <span
          className="slide__beam"
          style={{
            left: first.x - bux * R,
            top: first.y - buy * R - R,
            width: blen + R * 2,
            transform: `rotate(${bang}deg)`,
          }}
        />
        {nodes.slice(0, -1).map((p, i) => (
          <span
            key={i}
            className={`slide__node slide__node--${n.side} slide__node--${dir}`}
            style={{ left: p.x, top: p.y }}
          />
        ))}
        <span
          className={`slide__cap slide__cap--${n.side}`}
          style={{
            left: last.x + bux * 9,
            top: last.y + buy * 9,
            transform: `translate(-50%, -50%) rotate(${bang + 90}deg)`,
          }}
        />
      </>
    );
  }

  return <span className={cls} data-id={n.id} style={{ left: x, top: y }} />;
}

export default function SideTrack({
  side,
  judgeY,
  height,
  notes,
  chains,
  range,
}: {
  side: Side;
  judgeY: number;
  height: number;
  notes: MNote[];
  chains: string[][];
  range: { from: number; to: number };
}) {
  const cells: { k: "top" | "lane" | "gap"; i?: number }[] =
    side === "red"
      ? [
          { k: "top", i: 2 },
          { k: "top", i: 1 },
          { k: "top", i: 0 },
          { k: "gap" },
          ...[6, 5, 4, 3, 2, 1, 0].map((i) => ({ k: "lane" as const, i })),
        ]
      : [
          ...[6, 5, 4, 3, 2, 1, 0].map((i) => ({ k: "lane" as const, i })),
          { k: "gap" },
          { k: "top", i: 2 },
          { k: "top", i: 1 },
          { k: "top", i: 0 },
        ];

  const mine = notes.filter(
    (n) =>
      n.side === side &&
      n.time >= range.from &&
      n.time <= range.to &&
      (n.kind !== "long" || n.time + (n.longTime ?? 0) >= range.from),
  );
  // 音符容器从表头下方开始，坐标要减去 HEADER_H
  const y0 = judgeY - HEADER_H;

  // 链只画两端都在可见窗口内的段（池化后端点可能被裁掉）
  const byId = new Map(mine.map((n) => [n.id, n]));
  const chainLinks = chains.flatMap((group) =>
    group.slice(0, -1).flatMap((id, idx) => {
      const na = byId.get(id);
      const nb = byId.get(group[idx + 1]);
      if (!na || !nb) return [];
      const x = (na.top ? topLaneX(side, na.lane) : mainLaneX(side, na.lane)) - sideX(side);
      const y1 = yFor(na.time, y0, 0);
      const y2 = yFor(nb.time, y0, 0);
      return [{ key: `${id}-${group[idx + 1]}`, x, top: Math.min(y1, y2), h: Math.abs(y1 - y2), isTop: !!na.top }];
    }),
  );

  return (
    <div className={`side side--${side}`} style={{ left: sideX(side), width: SIDE_W, height }}>
      <div className="side__head">
        <div className="side__title">
          <i /> {side === "red" ? "1P · 红" : "2P · 蓝"}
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
            style={{ left: l.x, top: l.top, height: l.h }}
          />
        ))}
          {mine.map((n) => (
            <NoteGlyph key={n.id} n={n} judgeY={y0} />
          ))}
        </div>
      </div>
    </div>
  );
}
