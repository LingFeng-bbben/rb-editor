import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import type { ChartData, Difficulty, ProjectMeta } from "../project";
import type { MNote } from "../mock";
import { DIFFS, emptyChart } from "../project";
import type { RbInfo } from "./package";

export interface ProjectFile {
  version: 1;
  meta: { info: Partial<RbInfo> };
  charts: Record<Difficulty, ChartData>;
  audioName: string | null;
}

export interface LoadedProject {
  meta: ProjectMeta;
  charts: Record<Difficulty, ChartData>;
  audio: Uint8Array | null;
  audioName: string | null;
}

const COVER = "cover.bin";
const AUDIO = "audio.bin";
const JSON_NAME = "project.json";

/** 打工程包：谱面 + info + 音频 + 封面 */
export function saveProjectFile(
  meta: ProjectMeta,
  charts: Record<Difficulty, ChartData>,
  audio: Uint8Array | null,
  audioName: string | null,
): Uint8Array {
  const data: ProjectFile = {
    version: 1,
    meta: { info: meta.info },
    charts,
    audioName,
  };
  const entries: Record<string, Uint8Array> = {
    [JSON_NAME]: strToU8(JSON.stringify(data)),
  };
  if (meta.cover) entries[COVER] = meta.cover;
  if (audio) entries[AUDIO] = audio;
  return zipSync(entries, { level: 0 });
}

/** 把任意版本的工程 JSON 迁到当前结构（缺字段补默认值） */
export function migrateProject(data: unknown): ProjectFile {
  const raw = (data ?? {}) as Partial<ProjectFile> & { charts?: Record<string, unknown> };
  const charts = {} as Record<Difficulty, ChartData>;
  for (const d of DIFFS) {
    const c = (raw.charts ?? {})[d] as Partial<ChartData> | undefined;
    charts[d] = {
      notes: (c?.notes as MNote[] | undefined) ?? [],
      chains: c?.chains ?? [],
      bpmEvents: c?.bpmEvents?.length ? c.bpmEvents : [{ time: 0, bpm: 150 }],
      links: c?.links ?? [],
      version: c?.version ?? 14,
      flyTime: c?.flyTime ?? 2400,
    };
  }
  return {
    version: 1,
    meta: { info: raw.meta?.info ?? {} },
    charts,
    audioName: raw.audioName ?? null,
  };
}

export function loadProjectFile(bytes: Uint8Array): LoadedProject {
  const files = unzipSync(bytes);
  const json = files[JSON_NAME];
  if (!json) throw new Error("不是 .rbproj 工程文件");
  const data = migrateProject(JSON.parse(strFromU8(json)));
  const charts = {} as Record<Difficulty, ChartData>;
  for (const d of DIFFS) {
    const c = data.charts?.[d];
    charts[d] = c
      ? {
          notes: c.notes ?? [],
          chains: c.chains ?? [],
          bpmEvents: c.bpmEvents ?? [{ time: 0, bpm: 150 }],
          links: c.links ?? [],
          version: c.version ?? 14,
          flyTime: c.flyTime ?? 2400,
        }
      : emptyChart();
  }
  const cover = files[COVER] ?? null;
  return {
    meta: {
      info: data.meta?.info ?? {},
      cover,
      coverUrl: cover ? URL.createObjectURL(new Blob([cover as BlobPart])) : null,
    },
    charts,
    audio: files[AUDIO] ?? null,
    audioName: data.audioName ?? null,
  };
}
