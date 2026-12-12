import io

# ---------- App：placement state + 传参 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import Toolbar, { type Tool } from "./components/Toolbar";',
    'import Toolbar, { type Tool, type Placement } from "./components/Toolbar";',
)

s = s.replace(
    "  const [tool, setTool] = useState<Tool>(\"note\");",
    """  const [tool, setTool] = useState<Tool>("note");
  // 新音符的放置参数（飞行时间 / VO / 随机轨）
  const [place, setPlace] = useState<Placement>({ fly: 2400, vo: false, random: true });
  const placeRef = useRef(place);
  placeRef.current = place;
  const patchPlace = useCallback((patch: Partial<Placement>) => {
    setPlace((prev) => ({ ...prev, ...patch }));
  }, []);""",
)

s = s.replace(
    "          onReshuffle={reshuffle}",
    "          onReshuffle={reshuffle}\n          place={place}\n          onPlace={patchPlace}",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- Playfield：新建音符带参数 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
t = io.open(p2, encoding="utf-8").read()

t = t.replace(
    "  onRemoveLinks: (keys: string[]) => void;",
    "  onRemoveLinks: (keys: string[]) => void;\n  /** 新音符的放置参数 */\n  place: { fly: number; vo: boolean; random: boolean };",
)
t = t.replace("  onRemoveLinks,", "  onRemoveLinks,\n  place,", 1)

old = """      onAddNote({
        id: newId,
        side: hit.side,
        lane: hit.lane,
        top: hit.kind === "top",
        time: t,
        kind: "note",
      });"""
new = """      onAddNote({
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
assert old in t
t = t.replace(old, new)

io.open(p2, "w", encoding="utf-8", newline="\n").write(t)

# App 传 place 给 Playfield
p3 = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
a = io.open(p3, encoding="utf-8").read()
a = a.replace("          onRemoveLinks={removeLinks}", "          onRemoveLinks={removeLinks}\n          place={place}")
io.open(p3, "w", encoding="utf-8", newline="\n").write(a)
print("place wired end-to-end")
