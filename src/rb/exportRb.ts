import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import type { RbPackage } from "./package";
import { encryptEntry } from "./blowfish";
import { encodeRbff } from "./rbffEncode";
import { buildInfoXml, ENTRY_NAMES, type RawEntries } from "./packageWrite";
import type { ChartData, Difficulty, ProjectMeta } from "../project";

const ABBR: Record<Difficulty, string> = {
  Basic: "note_bas",
  Medium: "note_med",
  Hard: "note_har",
};

export interface ExportOptions {
  pkg: RbPackage;
  meta: ProjectMeta;
  charts: Record<Difficulty, ChartData>;
  key: Uint8Array;
  /** 音频总时长（毫秒），用来兜住 endTime */
  durationMs: number;
}

/** 基于导入的包重新打包：复用 bgm/pre/图，替换 note_* / info / 封面 */
export function exportPackage(o: ExportOptions): Uint8Array {
  const entries: RawEntries = {};
  for (const name of ENTRY_NAMES) {
    const raw = o.pkg.raw?.[name];
    if (raw) entries[name] = raw;
  }

  let end = 0;
  for (const diff of ["Basic", "Medium", "Hard"] as Difficulty[]) {
    const chart = o.charts[diff];
    if (!chart || !chart.notes.length) continue;
    for (const n of chart.notes) end = Math.max(end, n.time + (n.longTime ?? 0));
    const rbff = encodeRbff(chart, { endTime: Math.round(Math.max(end, 1000) + 2000) });
    entries[ABBR[diff]] = encryptEntry(rbff, o.key);
  }

  entries["info"] = encryptEntry(buildInfoXml(o.meta.info), o.key);

  if (o.meta.cover) {
    const enc = encryptEntry(o.meta.cover, o.key);
    entries["artwork"] = enc;
    entries["artwork2x"] = enc;
  }

  return zipSync(entries, { level: 0 });
}
