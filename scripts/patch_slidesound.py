import io

p = r"E:\RBDX_2.1.0\rb-editor\src\App.tsx"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    """    order: MNote[];
    voices: Set<AudioBufferSourceNode>;""",
    """    order: number[];
    voices: Set<AudioBufferSourceNode>;""",
)

old = """    stopScheduler();
    const order = [...notesRef.current].sort((a, b) => a.time - b.time);
    let i = order.findIndex((n) => n.time >= offsetMs);"""
new = """    stopScheduler();
    // 正解音事件：每个音符一次，slide 的每个节点（含末端）各一次
    const times: number[] = [];
    for (const n of notesRef.current) {
      times.push(n.time);
      if (n.slidePath) {
        for (let k = 1; k < n.slidePath.length; k++) times.push(n.slidePath[k].time);
      }
    }
    times.sort((a, b) => a - b);
    const order = times;
    let i = order.findIndex((t) => t >= offsetMs);"""
assert old in s
s = s.replace(old, new)

old2 = """        const n = s.order[s.next];
        const when = s.started + (n.time - s.offset) / 1000;"""
new2 = """        const t = s.order[s.next];
        const when = s.started + (t - s.offset) / 1000;"""
assert old2 in s
s = s.replace(old2, new2)

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("slide node sounds wired")
