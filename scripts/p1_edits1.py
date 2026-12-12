import io

# ================= App：新回调 =================
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";',
    'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";\n'
    'import { nearestBpm, removeBpmAt, upsertBpm } from "./bpmEdit";\n'
    'import { appendSlideNode, removeSlideNode } from "./slideEdit";',
)

# addBpm 走 upsertBpm
old_add = """  const addBpm = useCallback(
    (time: number, value: number) => {
      touch(`bpm:${time}`);
      setBpmEvents((prev) =>
        [...prev.filter((b) => Math.abs(b.time - time) > 1), { time, bpm: value }].sort(
          (a, b) => a.time - b.time,
        ),
      );
    },
    [touch],
  );"""
new_add = """  const addBpm = useCallback(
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
  );"""
assert old_add in s
s = s.replace(old_add, new_add)

# 传参
s = s.replace(
    "          onRemoveLinks={removeLinks}",
    "          onRemoveLinks={removeLinks}\n          onRemoveBpm={removeBpm}\n          onSlideNode={addSlideNode}\n          onRemoveSlideNode={dropSlideNode}\n          nearestBpm={nearestBpm}",
)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("app bpm/slide callbacks ok")
