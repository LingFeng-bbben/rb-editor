import type { MNote } from "./mock";

export interface Clip {
  notes: MNote[];
  links: { from: string; to: string }[];
  chains: string[][];
  /** 复制时最早那颗的时间，粘贴时以此为基准 */
  baseTime: number;
}

/** 复制选中的音符（连同它们之间的连线 / 链） */
export function copyNotes(
  notes: MNote[],
  selected: string[],
  links: { from: string; to: string }[],
  chains: string[][],
): Clip | null {
  const picked = notes.filter((n) => selected.includes(n.id));
  if (!picked.length) return null;
  const ids = new Set(picked.map((n) => n.id));
  const baseTime = Math.min(...picked.map((n) => n.time));
  return {
    notes: picked.map((n) => ({ ...n })),
    links: links.filter((l) => ids.has(l.from) && ids.has(l.to)),
    chains: chains.filter((g) => g.every((id) => ids.has(id))),
    baseTime,
  };
}

export interface PasteResult {
  notes: MNote[];
  links: { from: string; to: string }[];
  chains: string[][];
}

/** 把剪贴板内容粘到 baseTime，可整体平移轨道（laneShift） */
export function pasteNotes(
  clip: Clip,
  baseTime: number,
  makeId: (index: number) => string,
  laneShift = 0,
): PasteResult {
  const shift = baseTime - clip.baseTime;
  const map = new Map<string, string>();
  const notes = clip.notes.map((n, i) => {
    const id = makeId(i);
    map.set(n.id, id);
    const lane = Math.max(0, Math.min(6, n.lane + laneShift));
    const next: MNote = {
      ...n,
      id,
      time: n.time + shift,
      lane,
      slidePath: n.slidePath?.map((p) => ({
        lane: Math.max(0, Math.min(6, p.lane + laneShift)),
        time: p.time + shift,
      })),
      slideTo: n.slideTo ? { lane: n.slideTo.lane + laneShift, time: n.slideTo.time + shift } : undefined,
    };
    return next;
  });
  const remap = (id: string) => map.get(id) ?? id;
  return {
    notes,
    links: clip.links.map((l) => ({ from: remap(l.from), to: remap(l.to) })),
    chains: clip.chains.map((g) => g.map(remap)),
  };
}
