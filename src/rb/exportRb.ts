import { zipSync } from "fflate";
import type { RawEntries } from "./packageWrite";
import { encryptEntry } from "./blowfish";
import { encodeRbff } from "./rbffEncode";
import { buildInfoXml, ENTRY_NAMES } from "./packageWrite";
import { resizeCover } from "./cover";
import { bpmRangeFromCharts } from "../bpmEdit";
import type { ChartData, Difficulty, ProjectMeta } from "../project";

/** 难度 → 谱面条目名 */
export const CHART_ENTRY: Record<Difficulty, string> = {
  Basic: "note_bas",
  Medium: "note_med",
  Hard: "note_har",
};

/** 客户端播放时音频起点固定后移 1500ms，所以 durationMs 不含这一段 */
const CLIENT_LEAD_MS = 1500;

export interface ExportOptions {
  /** 原包里可以原样复用的条目（pre、title_*、artist_* 等） */
  raw: RawEntries;
  /** 解码后的 bgm（原包缺少 bgm 条目时用它重新加密） */
  audio: Uint8Array | null;
  /** 编辑器重新编码的预览音频；存在时覆盖原包的 pre */
  pre?: Uint8Array | null;
  meta: ProjectMeta;
  charts: Record<Difficulty, ChartData>;
  key: Uint8Array;
  /** 音频总时长（毫秒），作为 endTime 的下限 */
  durationMs: number;
}

/**
 * 基于导入的包 / 工程里保存的原始条目重新打包：
 * 重新生成 info、note_*、artwork*（必要时 bgm / pre），其余条目原样复制。
 */
export async function exportPackage(o: ExportOptions): Promise<Uint8Array> {
  const entries: RawEntries = {};
  for (const name of ENTRY_NAMES) {
    const raw = o.raw?.[name];
    if (raw) entries[name] = raw;
  }

  for (const diff of ["Basic", "Medium", "Hard"] as Difficulty[]) {
    const chart = o.charts[diff];
    const entry = CHART_ENTRY[diff];
    // 源包没有这个难度、编辑器里也是空的：不凭空加一个空谱面
    if ((!chart || !chart.notes.length) && !o.raw?.[entry]) continue;
    let end = 0;
    for (const n of chart.notes) {
      end = Math.max(end, n.time + (n.longTime ?? 0));
      const path = n.slidePath;
      if (path && path.length) end = Math.max(end, path[path.length - 1].time);
    }
    // 官方谱的 endTime 基本等于音频总长；没有音频时退回「最后一颗 + 2 秒」
    const audioEnd = o.durationMs > 0 ? o.durationMs + CLIENT_LEAD_MS : 0;
    const endTime = Math.round(Math.max(end + 2000, audioEnd, 1000));
    const rbff = encodeRbff(chart, { endTime });
    entries[entry] = encryptEntry(rbff, o.key);
  }

  // info 的 BpmMin / BpmMax 永远由当前谱面推导，不信任 meta 里可能过期的值
  const bpm = bpmRangeFromCharts(o.charts);
  entries["info"] = encryptEntry(
    buildInfoXml({ ...o.meta.info, bpmMin: bpm.min, bpmMax: bpm.max }),
    o.key,
  );

  if (o.meta.cover) {
    // artwork 512、artwork2x 1024；浏览器不支持图像解码时退回原图
    const [small, big] = await Promise.all([
      resizeCover(o.meta.cover, 512),
      resizeCover(o.meta.cover, 1024),
    ]);
    entries["artwork"] = encryptEntry(small ?? o.meta.cover, o.key);
    entries["artwork2x"] = encryptEntry(big ?? o.meta.cover, o.key);
  }

  if (!entries["bgm"] && o.audio) {
    entries["bgm"] = encryptEntry(o.audio, o.key);
  }

  if (o.pre) {
    entries["pre"] = encryptEntry(o.pre, o.key);
  }

  return zipSync(entries, { level: 0 });
}

/** 源包里有、但工程里没有保存的条目（导出前提示用） */
export const COPY_ONLY_ENTRIES = ["pre", "title_b", "title_b2x", "title_w", "title_w2x", "artist_b", "artist_b2x", "artist_w", "artist_w2x"];
