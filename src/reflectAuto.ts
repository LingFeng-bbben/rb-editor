import type { Link, MNote } from "./project";
import { bpmAt, type BpmPoint } from "./snap";
import { msPerBeat } from "./placement";

export interface AutoReflectInput {
  notes: MNote[];
  links: Link[];
  chains: string[][];
  bpmEvents: BpmPoint[];
  /** 音符没有 fly 时的默认下落时间（ms） */
  fallbackFly: number;
}

export interface AutoReflectResult {
  notes: MNote[];
  links: Link[];
  changed: boolean;
}

/**
 * Converter 的 RearrangeAll 用 Default FlyBeat ± 0.5 拍搜索反射源。
 * 本编辑器每个音符都有自己的下落时间，因此以目标的当前下落时间作为 Default，
 * 目标起飞点前的搜索窗口为：
 *   起飞点前 0.01 拍  ~  起飞点后 0.51 拍
 * （源音符可以在目标起飞点之后 0.5 拍内，匹配后目标的 fly 会改成两者命中时间差）。
 */
export const AUTO_REFLECT_WINDOW_BEATS = 0.5;
const AUTO_REFLECT_SLACK_BEATS = 0.01;

function previousChainMembers(notes: MNote[], chains: string[][]): Map<string, string> {
  const byId = new Map(notes.map((n) => [n.id, n]));
  const prev = new Map<string, string>();
  for (const group of chains) {
    const members = group
      .map((id) => byId.get(id))
      .filter((n): n is MNote => !!n)
      .sort((a, b) => a.time - b.time);
    for (let i = 1; i < members.length; i++) prev.set(members[i].id, members[i - 1].id);
  }
  return prev;
}

function defaultFly(note: MNote, fallbackFly: number): number {
  if (note.fly && note.fly > 0) return note.fly;
  return fallbackFly > 0 ? fallbackFly : 2400;
}

/**
 * 按 Converter 的 DetectSource 逻辑搜索反射源：
 * - 只在目标另一侧找；
 * - 源不能是上排 / 长按 / slide；
 * - 在目标当前下落时间对应的窗口内取命中最晚的一颗；
 * - 搜索窗口按目标命中时刻的 BPM 换算。
 */
function findSource(
  target: MNote,
  notes: MNote[],
  bpmEvents: BpmPoint[],
  fallbackFly: number,
): string | undefined {
  const beatMs = msPerBeat(bpmAt(bpmEvents, target.time));
  const flyBeats = defaultFly(target, fallbackFly) / beatMs;
  const maxBeat = flyBeats + AUTO_REFLECT_SLACK_BEATS;
  const minBeat = Math.max(0, flyBeats - AUTO_REFLECT_WINDOW_BEATS - AUTO_REFLECT_SLACK_BEATS);
  const earliest = target.time - maxBeat * beatMs;
  const latest = target.time - minBeat * beatMs;

  let best: MNote | undefined;
  let bestIndex = -1;
  for (let i = 0; i < notes.length; i++) {
    const n = notes[i];
    if (n.id === target.id || n.side === target.side || n.top || n.kind !== "note") continue;
    if (n.time >= target.time - 1e-6) continue;
    if (n.time < earliest - 1e-6 || n.time > latest + 1e-6) continue;
    if (
      !best ||
      n.time > best.time + 1e-6 ||
      (Math.abs(n.time - best.time) <= 1e-6 && i > bestIndex)
    ) {
      best = n;
      bestIndex = i;
    }
  }
  return best?.id;
}

/**
 * 自动配对当前难度的反射目标。
 * - 非 slide 的目标重新计算；slide 目标原有连线保留；
 * - 匹配成功：目标 fly = 目标命中时间 - 源命中时间，并建立 源→目标 连线；
 * - 未匹配：不建立连线，保留目标当前下落时间；
 * - chain 后续成员沿用前一个成员匹配到的源（和 Converter 的链处理一致）。
 *
 * 注意：Converter 的 DetectSource 会跳过 IsVO（我们的 voFlag=0）目标；
 * 本编辑器导入的官方谱里这类反射目标很多，因此这里只跳过 slide，不跳过 VO。
 */
export function autoReflect(input: AutoReflectInput): AutoReflectResult {
  const { notes, links, chains, bpmEvents, fallbackFly } = input;
  const byId = new Map(notes.map((n) => [n.id, n]));
  const prevByTarget = previousChainMembers(notes, chains);

  // slide 目标不参与自动配对，保留它们已有的反射关系。
  const keptLinks = links.filter((l) => {
    const from = byId.get(l.from);
    const to = byId.get(l.to);
    return !!from && !!to && to.kind === "slide";
  });

  const targets = notes
    .map((n, index) => ({ n, index }))
    .filter(({ n }) => n.kind !== "slide")
    .sort((a, b) => a.n.time - b.n.time || a.index - b.index);

  const sourceByTarget = new Map<string, string>();
  const nextLinks: Link[] = [...keptLinks];
  const nextNotes = new Map<string, MNote>();
  let notesChanged = false;

  for (const { n: target } of targets) {
    const prev = prevByTarget.get(target.id);
    const sourceId = prev ? sourceByTarget.get(prev) : findSource(target, notes, bpmEvents, fallbackFly);
    if (!sourceId) continue;
    const source = byId.get(sourceId);
    if (!source) continue;
    sourceByTarget.set(target.id, sourceId);
    nextLinks.push({ from: sourceId, to: target.id });

    const fly = Math.max(1, Math.round(target.time - source.time));
    if (target.fly !== fly) {
      nextNotes.set(target.id, { ...target, fly });
      notesChanged = true;
    }
  }

  const sameLinks =
    nextLinks.length === links.length &&
    nextLinks.every((l, i) => links[i].from === l.from && links[i].to === l.to);
  const finalLinks = sameLinks ? links : nextLinks;

  const changed = notesChanged || finalLinks !== links;
  const finalNotes = notesChanged ? notes.map((n) => nextNotes.get(n.id) ?? n) : notes;
  return { notes: finalNotes, links: finalLinks, changed };
}
