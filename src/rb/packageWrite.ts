import type { RbPackage } from "./package";

export interface RawEntries {
  [name: string]: Uint8Array;
}

export const ENTRY_NAMES = [
  "info",
  "note_bas",
  "note_med",
  "note_har",
  "bgm",
  "pre",
  "artwork",
  "artwork2x",
  "title_b",
  "title_b2x",
  "title_w",
  "title_w2x",
  "artist_b",
  "artist_b2x",
  "artist_w",
  "artist_w2x",
];

/** 生成 info plist（和官方包同样的 13 个键） */
export function buildInfoXml(info: RbPackage["info"]): Uint8Array {
  const esc = (s: string) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const str = (k: string, v: string | undefined) =>
    `\t<key>${k}</key>\n\t<string>${esc(v ?? "")}</string>\n`;
  const int = (k: string, v: number | undefined) =>
    `\t<key>${k}</key>\n\t<integer>${Math.round(v ?? 0)}</integer>\n`;

  const body =
    str("ArtistName", info.artist) +
    str("ArtistNameHira", info.artistHira) +
    str("ArtistNameRoman", info.artistRoman) +
    int("Basic", info.levels?.basic) +
    int("BpmMax", info.bpmMax) +
    int("BpmMin", info.bpmMin) +
    int("Hard", info.levels?.hard) +
    int("ID", info.id) +
    int("Medium", info.levels?.medium) +
    str("MusicName", info.title) +
    str("MusicNameHira", info.titleHira) +
    str("MusicNameRoman", info.titleRoman) +
    int("Version", 2);

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n\n' +
    '<plist version="1.0">\n<dict>\n' +
    body +
    "</dict>\n</plist>\n";

  // 必须按 UTF-8 编码：日文/中文曲名直接截断成 8 位会变成乱码，客户端会认为包损坏
  const bytes = new TextEncoder().encode(xml);
  const out = new Uint8Array(3 + bytes.length);
  out[0] = 0xef;
  out[1] = 0xbb;
  out[2] = 0xbf;
  out.set(bytes, 3);
  return out;
}
