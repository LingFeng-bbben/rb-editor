/* .rb 歌曲包读取：ZIP → 解密 → info / RBFF 谱面 / 音频 */
import { unzipSync } from "fflate";
import { decryptEntry } from "./blowfish";
import { KEYS } from "./keys";
import { parseRbff, type RbChart } from "./rbff";

export interface RbInfo {
  id: number;
  title: string;
  titleHira: string;
  titleRoman: string;
  artist: string;
  artistHira: string;
  artistRoman: string;
  bpmMin: number;
  bpmMax: number;
  levels: { basic: number; medium: number; hard: number };
}

export interface RbPackage {
  info: Partial<RbInfo>;
  charts: { Basic?: RbChart; Medium?: RbChart; Hard?: RbChart };
  keyName: string;
  bgm: Uint8Array | null;
  /** 原始（仍加密）的 zip 条目，导出时原样复用 */
  raw: Record<string, Uint8Array>;
  cover: Uint8Array | null;
  entryNames: string[];
}

const CHART_ENTRIES: [keyof RbPackage["charts"], string][] = [
  ["Basic", "note_bas"],
  ["Medium", "note_med"],
  ["Hard", "note_har"],
];

function isRbff(b: Uint8Array) {
  return b.length > 4 && b[0] === 0x52 && b[1] === 0x42 && b[2] === 0x46 && b[3] === 0x46;
}

/** 只解析平铺的 <key>/<value> 结构，遇到嵌套结构就跳过 */
export function parseInfo(xml: string): Partial<RbInfo> {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const dict = doc.querySelector("plist > dict");
  if (!dict) return {};
  const out: Record<string, string> = {};
  const children = Array.from(dict.children);
  for (let i = 0; i < children.length; i++) {
    const key = children[i];
    if (key.tagName !== "key") continue;
    const val = children[i + 1];
    if (!val || val.tagName === "key") continue;
    out[key.textContent ?? ""] = val.textContent ?? "";
    i++;
  }
  const num = (k: string) => (out[k] ? parseInt(out[k], 10) : undefined);
  return {
    id: num("ID"),
    title: out.MusicName,
    titleHira: out.MusicNameHira,
    titleRoman: out.MusicNameRoman,
    artist: out.ArtistName,
    artistHira: out.ArtistNameHira,
    artistRoman: out.ArtistNameRoman,
    bpmMin: num("BpmMin"),
    bpmMax: num("BpmMax"),
    levels: {
      basic: num("Basic") ?? 0,
      medium: num("Medium") ?? 0,
      hard: num("Hard") ?? 0,
    },
  };
}

export function loadRbPackage(file: File): Promise<RbPackage> {
  return file.arrayBuffer().then((ab) => {
    const raw = unzipSync(new Uint8Array(ab));
    const names = Object.keys(raw).filter((n) => !n.endsWith("/"));

    // 找能解出 RBFF 的 key
    let keyName = "";
    let key: Uint8Array | null = null;
    outer: for (const candidate of KEYS) {
      for (const [, entry] of CHART_ENTRIES) {
        const blob = raw[entry];
        if (!blob) continue;
        try {
          if (isRbff(decryptEntry(blob, candidate.key))) {
            key = candidate.key;
            keyName = candidate.name;
            break outer;
          }
        } catch {
          /* 换下一把 */
        }
      }
    }
    if (!key) throw new Error("没有匹配的 key，可能不是 RB plus 的 .rb 包");

    // 单个条目解不开（目录项、未加密文件、第三方文件）不该让整包失败
    const entries: Record<string, Uint8Array> = {};
    for (const name of names) {
      try {
        entries[name] = decryptEntry(raw[name], key);
      } catch {
        /* 保留加密原样，交给导出时原样复制 */
      }
    }

    const charts: RbPackage["charts"] = {};
    for (const [diff, entry] of CHART_ENTRIES) {
      const data = entries[entry];
      if (data) {
        try {
          charts[diff] = parseRbff(data);
        } catch {
          /* 缺难度就跳过 */
        }
      }
    }

    const info = entries.info ? parseInfo(new TextDecoder("utf-8").decode(entries.info)) : {};

    return {
      info,
      charts,
      keyName,
      bgm: entries.bgm ?? null,
      cover: entries.artwork ?? null,
      entryNames: names.slice().sort(),
      raw,
    };
  });
}
