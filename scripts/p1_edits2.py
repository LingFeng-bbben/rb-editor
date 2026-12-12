import io

p = r"E:\RBDX_2.1.0\rb-editor\src\components\Playfield.tsx"
s = io.open(p, encoding="utf-8").read()

# 1) props
s = s.replace(
    "  onRemoveLinks: (keys: string[]) => void;",
    """  onRemoveLinks: (keys: string[]) => void;
  onRemoveBpm: (time: number) => void;
  onSlideNode: (id: string, lane: number, time: number) => void;
  onRemoveSlideNode: (id: string, index: number) => void;
  nearestBpm: (events: { time: number; bpm: number }[], time: number, tol: number) => { time: number; bpm: number } | null;""",
)
s = s.replace(
    "  onRemoveLinks,",
    "  onRemoveLinks,\n  onRemoveBpm,\n  onSlideNode,\n  onRemoveSlideNode,\n  nearestBpm,",
    1,
)

# 2) BPM 工具：点已有事件 → 改/删
old_bpm = """    } else if (tool === "bpm") {
      const v = window.prompt("新的 BPM", String(currentBpm));
      const num = Number(v);
      if (v && Number.isFinite(num) && num > 0) onAddBpm(t, num);
    }"""
new_bpm = """    } else if (tool === "bpm") {
      // 点到已有 BPM 线上：改数值或留空删除
      const hitEvent = nearestBpm(bpmEvents, t, stepMs * 0.5);
      if (hitEvent && hitEvent.time > 0) {
        const v = window.prompt("BPM（留空删除）", String(hitEvent.bpm));
        if (v === null) return;
        if (v.trim() === "") {
          onRemoveBpm(hitEvent.time);
          return;
        }
        const num = Number(v);
        if (Number.isFinite(num) && num > 0) onAddBpm(hitEvent.time, num);
        return;
      }
      const v = window.prompt("新的 BPM", String(currentBpm));
      const num = Number(v);
      if (v && Number.isFinite(num) && num > 0) onAddBpm(t, num);
    }"""
assert old_bpm in s
s = s.replace(old_bpm, new_bpm)

# 3) slide 工具：第一次选头，之后每次点击追加一段，右键删节点
old_slide = """    } else if (tool === "slide") {
      if (!slideStart) {
        if (!id) return; // 第一次必须点在某颗音符上
        setSlideStart({ id, lane: hit.lane });
      } else {
        // 第二次点终点，可以点在空白处
        onMakeSlide(slideStart.id, hit.lane, t);
        setSlideStart(null);
      }
    }"""
new_slide = """    } else if (tool === "slide") {
      if (!slideStart) {
        if (!id) return; // 第一次必须点在某颗音符上
        setSlideStart({ id, lane: hit.lane });
        onMakeSlide(id, hit.lane, t); // 立刻把它标成 slide
      } else if (id && id !== slideStart.id) {
        // 点到别的音符：换一个头
        setSlideStart({ id, lane: hit.lane });
        onMakeSlide(id, hit.lane, t);
      } else {
        // 继续追加一段（点到空白处也可以）
        onSlideNode(slideStart.id, hit.lane, t);
      }
    }"""
assert old_slide in s
s = s.replace(old_slide, new_slide)

# 4) 右键：slide 工具删节点，其余保持
old_ctx = """    const id = idAt(e);
    if (!id) return;
    if (tool === "chain") {"""
new_ctx = """    const id = idAt(e);
    if (tool === "slide") {
      // 右键删掉光标下的那个节点；没有节点就取消当前 slide
      const hit = laneAt(e.clientX, e.clientY);
      if (hit && slideStart) {
        const n = noteById.get(slideStart.id);
        const t = yToTime(hit.y);
        const idx = n ? findSlideNode(n, hit.lane, t, stepMs * 0.6) : -1;
        if (idx > 0) {
          onRemoveSlideNode(slideStart.id, idx);
          return;
        }
      }
      setSlideStart(null);
      return;
    }
    if (!id) return;
    if (tool === "chain") {"""
assert old_ctx in s
s = s.replace(old_ctx, new_ctx)

# 5) 需要 stepMs（吸附步长）与 findSlideNode
s = s.replace(
    "  const snap = (t: number) => snapTime(bpmEvents, t, quant);",
    "  const snap = (t: number) => snapTime(bpmEvents, t, quant);\n  const stepMs = snapMs;",
)
s = s.replace('import { bpmAt, snapStepMs, snapTime } from "../snap";', 'import { bpmAt, snapStepMs, snapTime } from "../snap";\nimport { findSlideNode } from "../slideEdit";')

io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("playfield bpm/slide edit ok")
