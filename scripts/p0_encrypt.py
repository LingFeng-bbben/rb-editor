import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\blowfish.ts"
s = io.open(p, encoding="utf-8").read()

# 加密用的正变换（decryptBlock 的逆）
anchor = "export function decryptEntry(data: Uint8Array, key: Uint8Array): Uint8Array {"
add = '''  /** 与 decryptBlock 互逆：输入明文两半 [hi, lo]，输出密文两半 */
  encryptBlock(hi: number, lo: number): [number, number] {
    const P = this.P;
    let l = (lo ^ P[1]) >>> 0;
    let r = (hi ^ P[0]) >>> 0;
    for (let i = 2; i <= 16; i += 2) {
      l = (l ^ this.F(r)) >>> 0;
      r = (r ^ P[i]) >>> 0;
      r = (r ^ this.F(l)) >>> 0;
      l = (l ^ P[i + 1]) >>> 0;
    }
    return [l >>> 0, r >>> 0];
  }
'''
# 插到类里：找 decryptBlock 结束（类的结尾是 "}\n\nexport function decryptEntry"）
marker = "    return [hi, lo];\n  }\n}\n\nexport function decryptEntry"
assert marker in s
s = s.replace(marker, "    return [hi, lo];\n  }\n\n" + add + "}\n\nexport function decryptEntry")

# 追加 encryptEntry
s = s.rstrip() + '''

/** 与 decryptEntry 互逆：明文 → [密文][明文长度 u32][密文长度 u32] */
export function encryptEntry(plain: Uint8Array, key: Uint8Array): Uint8Array {
  const a = plain.length;
  const b = Math.floor((a + 7) / 8) * 8;
  const out = new Uint8Array(b + 8);
  const bf = new BlowfishVariant(key);
  let ml = be32(IV, 0);
  let mr = be32(IV, 4);

  for (let i = 0; i < b; i += 8) {
    const pl = ((plain[i] ?? 0) << 24 | (plain[i + 1] ?? 0) << 16 | (plain[i + 2] ?? 0) << 8 | (plain[i + 3] ?? 0)) >>> 0;
    const pr = ((plain[i + 4] ?? 0) << 24 | (plain[i + 5] ?? 0) << 16 | (plain[i + 6] ?? 0) << 8 | (plain[i + 7] ?? 0)) >>> 0;
    const [cl, cr] = bf.encryptBlock((pl ^ ml) >>> 0, (pr ^ mr) >>> 0);
    out[i] = (cl >>> 24) & 0xff;
    out[i + 1] = (cl >>> 16) & 0xff;
    out[i + 2] = (cl >>> 8) & 0xff;
    out[i + 3] = cl & 0xff;
    out[i + 4] = (cr >>> 24) & 0xff;
    out[i + 5] = (cr >>> 16) & 0xff;
    out[i + 6] = (cr >>> 8) & 0xff;
    out[i + 7] = cr & 0xff;
    ml = cl;
    mr = cr;
  }

  const dv = new DataView(out.buffer, out.byteOffset, out.byteLength);
  dv.setUint32(b, a, false);
  dv.setUint32(b + 4, b, false);
  return out;
}
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("encryptEntry added")
