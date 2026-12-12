import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\SideTrack.tsx"
s = io.open(p, encoding="utf-8").read()

start = s.index('  if (n.kind === "slide" && n.slideTo) {')
end = s.index('  return <span className={cls} data-id={n.id} style={{ left: x, top: y }} />;')
new = '''  if (n.kind === "slide") {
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

      const arrows = nodes.slice(0, -1).map((p, i) => {
        const b = nodes[i + 1];
        const dir = b.x >= p.x ? "right" : "left";
        return (
          <span
            key={`n${i}`}
            className={`slide__node slide__node--${n.side} slide__node--${dir}`}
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
          <span
            className={`slide__cap slide__cap--${n.side}`}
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

'''
s = s[:start] + new + s[end:]
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide render rewritten")
