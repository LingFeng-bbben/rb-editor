import type { ChartData } from "../project";

export interface Issue {
  level: "error" | "warn";
  text: string;
}

/** 导出 / 保存前的基本校验 */
export function validateChart(c: ChartData): Issue[] {
  const out: Issue[] = [];
  const ids = new Set<string>();

  for (const n of c.notes) {
    if (ids.has(n.id)) out.push({ level: "error", text: `音符 id 重复：${n.id}` });
    ids.add(n.id);
    if (!Number.isFinite(n.time) || n.time < 0) {
      out.push({ level: "error", text: `音符 ${n.id} 时间非法（${n.time}）` });
    }
    if (n.kind === "long") {
      if (!(n.longTime && n.longTime > 0)) {
        out.push({ level: "warn", text: `长按 ${n.id} 长度为 0` });
      } else if (n.longTime > 30000) {
        out.push({ level: "warn", text: `长按 ${n.id} 超过 30 秒` });
      }
    }
    if (n.kind === "slide") {
      const path = n.slidePath ?? [];
      if (path.length < 2) out.push({ level: "warn", text: `slide ${n.id} 没有终点` });
      for (let i = 1; i < path.length; i++) {
        if (path[i].time <= path[i - 1].time) {
          out.push({ level: "error", text: `slide ${n.id} 第 ${i + 1} 个节点时间没有递增` });
          break;
        }
      }
      for (const p of path) {
        if (p.lane < 0 || p.lane > 6) {
          out.push({ level: "error", text: `slide ${n.id} 节点轨道越界（${p.lane}）` });
          break;
        }
      }
    } else if (!n.random && (n.lane < 0 || n.lane > (n.top ? 2 : 6))) {
      out.push({ level: "warn", text: `音符 ${n.id} 轨道越界（${n.lane}）` });
    }
  }

  for (const ev of c.bpmEvents) {
    if (!Number.isFinite(ev.time) || ev.time < 0) {
      out.push({ level: "error", text: `BPM 事件时间非法（${ev.time}）` });
    }
    if (!(ev.bpm > 0) || !Number.isFinite(ev.bpm)) {
      out.push({ level: "error", text: `BPM 数值非法（${ev.bpm}）` });
    }
  }
  if (!c.bpmEvents.length) out.push({ level: "error", text: "没有任何 BPM 事件" });

  for (const l of c.links) {
    if (!ids.has(l.from) || !ids.has(l.to)) {
      out.push({ level: "error", text: `反射连线指向不存在的音符（${l.from} → ${l.to}）` });
    }
    if (l.from === l.to) out.push({ level: "warn", text: `反射连线自连（${l.from}）` });
  }

  for (const g of c.chains) {
    if (g.length < 2) out.push({ level: "warn", text: "chain 少于两颗音符" });
    for (const id of g) {
      if (!ids.has(id)) out.push({ level: "error", text: `chain 引用了不存在的音符（${id}）` });
    }
  }

  return out;
}

export function hasError(issues: Issue[]): boolean {
  return issues.some((i) => i.level === "error");
}
