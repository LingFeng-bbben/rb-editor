import io

# ================= random.ts：导出选空旷轨道 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\rb\random.ts"
s = io.open(p, encoding="utf-8").read()

anchor = "export function assignRandomLanes("
add = '''/** 给一颗新音符挑一条没被占用的轨道（长按/音符都算占用） */
export function pickFreeLane(
  notes: MNote[],
  side: "red" | "blue",
  time: number,
  rnd: () => number = Math.random,
): number {
  const busy: Busy[] = [];
  for (const n of notes) {
    if (n.side !== side) continue;
    const start = n.time - EDGE;
    const end = n.time + spanOf(n);
    if (end < time - EDGE * 2 || start > time + EDGE * 2) continue; // 只考虑附近
    busy.push({ lane: n.lane, start, end });
  }
  return pickLane(busy, time - EDGE, time + EDGE, rnd);
}

''' + anchor
assert anchor in s
s = s.replace(anchor, add, 1)
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ================= Playfield：新建随机音符用挑空轨 =================
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()

t = t.replace(
    'import { findSlideNode } from "../slideEdit";',
    'import { findSlideNode } from "../slideEdit";\nimport { pickFreeLane } from "../rb/random";',
)

old = """      onAddNote({
        id: newId,
        side: hit.side,
        lane: place.random ? Math.floor(Math.random() * 7) : hit.lane,
        top: hit.kind === "top",
        time: t,
        kind: "note",
        random: place.random,
        vo: place.vo,
        fly: place.fly,
      });"""
new = """      // 随机轨：挑一条没被长按/音符占用的轨道；VO 音符的 position 存的是方向
      const lane = place.vo
        ? place.voDir
        : place.random
          ? pickFreeLane(notes, hit.side, t)
          : hit.lane;
      onAddNote({
        id: newId,
        side: hit.side,
        lane,
        top: hit.kind === "top",
        time: t,
        kind: "note",
        random: place.vo ? false : place.random,
        vo: place.vo,
        voDir: place.vo ? place.voDir : undefined,
        fly: place.fly,
      });"""
assert old in t
t = t.replace(old, new)
io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# ================= mock.ts：voDir =================
p3 = r"E:\RBDX_2.1.0\rb-editor\src\mock.ts"
c = io.open(p3, encoding="utf-8").read()
if "voDir?: number" not in c:
    c = c.replace(
        "  fly?: number;",
        "  fly?: number;\n  /** VO 入场方向 0–6（导出时写进 position） */\n  voDir?: number;",
    )
io.open(p3, "w", encoding="utf-8", newline="\n").write(c)
print("lane pick + voDir ok")
