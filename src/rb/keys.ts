/* 两把官方 key（MD5 派生，直接写死字节，避免浏览器里实现 MD5） */
function hex(s: string) {
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** K1 = MD5("Konami ReflecBeat For iOS.") */
export const K1 = hex("8f26f67751ad5494153a6c98fa85fe1f");
/** K2 = MD5("Konami ReflecBeatplus.") */
export const K2 = hex("404bd8026bec6466e532dbf02d0de5e4");

export const KEYS = [
  { name: "K1", key: K1 },
  { name: "K2", key: K2 },
];
