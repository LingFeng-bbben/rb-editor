import io

# ---------- App：重新随机改为对当前编辑区重算随机轨 ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

old = """  const reshuffle = useCallback(() => {
    const next = randSeed + 1;
    setRandSeed(next);
    if (chart) setNotes(chartToNotes(chart, next));
  }, [chart, randSeed]);"""
new = """  /** 重新随机：只重排「随机轨」音符的轨道（链会跟着链头一起走），其它编辑不动 */
  const reshuffle = useCallback(() => {
    const seed = randSeed + 1;
    setRandSeed(seed);
    touch(`reshuffle:${seed}`);
    setNotes((prev) => assignRandomLanes(prev, seed, chartRef.current.chains));
  }, [randSeed, touch]);"""
assert old in s
s = s.replace(old, new)

if "assignRandomLanes" not in s.split("\nimport")[0] and "assignRandomLanes } from" not in s:
    s = s.replace(
        'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";',
        'import { chartToNotes, chartLinks, chartChains, markSim } from "./rb/toEditor";\nimport { assignRandomLanes } from "./rb/random";',
    )

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("reshuffle fixed")
