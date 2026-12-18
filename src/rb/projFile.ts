import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import type { ChartData, Difficulty } from "../project";
import type { MNote } from "../project";
import { DIFFS } from "../project";
import type { RbInfo } from "./package";
import type { PreviewSegment } from "../audioEncode";

export interface ProjectFile {
  version: 3;
  meta: { info: Partial<RbInfo> };
  charts: Record<Difficulty, ChartData>;
  audioName: string | null;
  /** 原包用的 key（导出时重新加密要用同一把） */
  keyName: string;
  /** AB 预览段（秒）；旧工程没有时为 null */
  preview: PreviewSegment | null;
}

export interface LoadedProject {
  meta: { info: Partial<RbInfo>; cover: Uint8Array | null };
  charts: Record<Difficulty, ChartData>;
  audio: Uint8Array | null;
  audioName: string | null;
  /** 编辑器重新编码的预览音频；没有时导出沿用原包 pre */
  pre: Uint8Array | null;
  preview: PreviewSegment | null;
  /** 原包里可以原样复用的加密条目（pre / title_* / artist_*） */
  base: Record<string, Uint8Array>;
  keyName: string;
}

const COVER = "cover.bin";
const AUDIO = "audio.bin";
const PRE = "pre.bin";
const JSON_NAME = "project.json";
const BASE_PREFIX = "base/";

/** 打工程包：谱面 + info + 音频 + 预览 + 封面 + 原包条目 */
export function saveProjectFile(
  meta: { info: Partial<RbInfo>; cover: Uint8Array | null },
  charts: Record<Difficulty, ChartData>,
  audio: Uint8Array | null,
  audioName: string | null,
  base: Record<string, Uint8Array>,
  keyName: string,
  pre: Uint8Array | null = null,
  preview: PreviewSegment | null = null,
): Uint8Array {
  const data: ProjectFile = {
    version: 3,
    meta: { info: meta.info },
    charts,
    audioName,
    keyName,
    preview,
  };
  const entries: Record<string, Uint8Array> = {
    [JSON_NAME]: strToU8(JSON.stringify(data)),
  };
  if (meta.cover) entries[COVER] = meta.cover;
  if (audio) entries[AUDIO] = audio;
  if (pre) entries[PRE] = pre;
  for (const [name, bytes] of Object.entries(base)) {
    if (bytes.length) entries[`${BASE_PREFIX}${name}`] = bytes;
  }
  return zipSync(entries, { level: 0 });
}

/** 把任意版本的工程 JSON 迁到当前结构（缺字段补默认值） */
export function migrateProject(data: unknown): ProjectFile {
  const raw = (data ?? {}) as Partial<ProjectFile> & { charts?: Record<string, unknown> };
  const charts = {} as Record<Difficulty, ChartData>;
  for (const d of DIFFS) {
    const c = (raw.charts ?? {})[d] as Partial<ChartData> | undefined;
    const bpmEvents = Array.isArray(c?.bpmEvents) && c.bpmEvents.length
      ? c.bpmEvents.filter((b) => b && Number.isFinite(b.time) && Number.isFinite(b.bpm))
      : [];
    charts[d] = {
      notes: Array.isArray(c?.notes) ? (c.notes as MNote[]) : [],
      chains: Array.isArray(c?.chains) ? c.chains.filter((g) => Array.isArray(g)) : [],
      bpmEvents: bpmEvents.length ? bpmEvents : [{ time: 0, bpm: 150 }],
      links: Array.isArray(c?.links) ? c.links.filter((l) => l && l.from && l.to) : [],
      version: typeof c?.version === "number" ? c.version : 13,
      flyTime: typeof c?.flyTime === "number" && c.flyTime > 0 ? c.flyTime : 2400,
    };
  }
  const preview = (() => {
    const p = (raw as { preview?: { start?: unknown; end?: unknown } }).preview;
    if (!p || !Number.isFinite(p.start) || !Number.isFinite(p.end)) return null;
    const start = p.start as number;
    const end = p.end as number;
    return end > start && start >= 0 ? { start, end } : null;
  })();
  return {
    version: 3,
    meta: { info: raw.meta?.info ?? {} },
    charts,
    audioName: raw.audioName ?? null,
    keyName: raw.keyName === "K2" ? "K2" : "K1",
    preview,
  };
}

export function loadProjectFile(bytes: Uint8Array): LoadedProject {
  const files = unzipSync(bytes);
  const json = files[JSON_NAME];
  if (!json) throw new Error("不是 .rbproj 工程文件");
  const data = migrateProject(JSON.parse(strFromU8(json)));
  const base: Record<string, Uint8Array> = {};
  for (const [name, value] of Object.entries(files)) {
    if (!name.startsWith(BASE_PREFIX)) continue;
    const key = name.slice(BASE_PREFIX.length);
    if (key) base[key] = value;
  }
  return {
    meta: {
      info: data.meta.info,
      cover: files[COVER] ?? null,
    },
    charts: data.charts,
    audio: files[AUDIO] ?? null,
    audioName: data.audioName,
    pre: files[PRE] ?? null,
    preview: data.preview,
    base,
    keyName: data.keyName,
  };
}
