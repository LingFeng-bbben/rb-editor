import type { ChartData, MNote } from "../project";
import { duplicateChainNotes } from "../selection";

export interface Issue {
  level: "error" | "warn";
  text: string;
}

const MAX_NOTES = 0xffff;

/** 导出 / 保存前的基本校验 */
export function validateChart(c: ChartData): Issue[] {
  const out: Issue[] = [];
  const ids = new Set<string>();
  const byId = new Map<string, MNote>();

  if (c.notes.length > MAX_NOTES) {
    out.push({ level: "error", text: `音符数量 ${c.notes.length} 超过 ${MAX_NOTES}，导出会溢出` });
  }

  for (const n of c.notes) {
    if (ids.has(n.id)) out.push({ level: "error", text: `音符 id 重复：${n.id}` });
    ids.add(n.id);
    byId.set(n.id, n);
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
    if (n.random && n.top) {
      out.push({ level: "warn", text: `上排音符 ${n.id} 不能是随机轨道（客户端只随机主轨）` });
    }
    if (n.vo && n.top) {
      out.push({ level: "warn", text: `上排音符 ${n.id} 不该斜向入场` });
    }
  }

  // 长按和同侧同轨的其它音符重叠：客户端会漏判
  for (const n of c.notes) {
    if (n.kind !== "long" || !(n.longTime && n.longTime > 0)) continue;
    const end = n.time + n.longTime;
    for (const m of c.notes) {
      if (m === n || m.side !== n.side || m.top !== n.top || m.lane !== n.lane) continue;
      if (m.time > n.time + 1 && m.time < end - 1) {
        out.push({
          level: "warn",
          text: `长按 ${n.id} 与同轨音符 ${m.id} 重叠（${Math.round(m.time)}ms）`,
        });
        break;
      }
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
  if (!c.bpmEvents.length) out.push({ level: "error", text: "至少需要一条 BPM 线（没有任何 BPM 事件）" });

  for (const l of c.links) {
    if (!ids.has(l.from) || !ids.has(l.to)) {
      out.push({ level: "error", text: `反射连线指向不存在的音符（${l.from} → ${l.to}）` });
      continue;
    }
    if (l.from === l.to) out.push({ level: "warn", text: `反射连线自连（${l.from}）` });
    const a = byId.get(l.from);
    const b = byId.get(l.to);
    if (a && b && a.side === b.side) {
      out.push({ level: "warn", text: `反射必须跨侧（${l.from} 与 ${l.to} 同侧）` });
    }
  }

  for (const g of c.chains) {
    if (g.length < 2) out.push({ level: "warn", text: "chain 少于两颗音符" });
    const lanes = new Set<number>();
    for (const id of g) {
      const n = byId.get(id);
      if (!n) {
        out.push({ level: "error", text: `chain 引用了不存在的音符（${id}）` });
        continue;
      }
      // 随机音符导出时是 0xFFFF，不需要同轨；非随机成员必须同轨
      if (!n.random) lanes.add(n.lane);
    }
    if (lanes.size > 1) {
      out.push({
        level: "error",
        text: `chain 里的非随机音符必须在同一条轨道（${[...lanes]
          .sort((a, b) => a - b)
          .map((l) => l + 1)
          .join("、")} 轨）`,
      });
    }
  }
  for (const id of duplicateChainNotes(c.chains)) {
    out.push({ level: "error", text: `音符 ${id} 同时在多条 chain 里` });
  }

  return out;
}

export function hasError(issues: Issue[]): boolean {
  return issues.some((i) => i.level === "error");
}
