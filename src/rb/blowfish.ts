/* rbplus 自定义 Blowfish 变体（移植自 rbplus-rb-format/csharp/RbDecrypt.cs） */
import { T } from "./blowfishTable";

const MASK = 0xffffffff;
const IV = new Uint8Array([0xe3, 0x66, 0x31, 0xda, 0x2c, 0x85, 0xa0, 0x64]);

function be32(d: Uint8Array, o: number) {
  return ((d[o] << 24) | (d[o + 1] << 16) | (d[o + 2] << 8) | d[o + 3]) >>> 0;
}

export class BlowfishVariant {
  private P: Uint32Array;
  private S: Uint32Array[];

  constructor(key: Uint8Array) {
    this.P = new Uint32Array(T.slice(0, 18));
    this.S = [0, 1, 2, 3].map((i) => new Uint32Array(T.slice(18 + i * 256, 18 + (i + 1) * 256)));

    const n = Math.max(1, Math.ceil(key.length / 4));
    const kw: number[] = [];
    for (let i = 0; i < n; i++) {
      let v = 0;
      for (let j = 0; j < 4; j++) {
        const k = i * 4 + j;
        v = ((v << 8) | (k < key.length ? key[k] : 0)) >>> 0;
      }
      kw.push(v >>> 0);
    }
    for (let i = 0; i < 18; i++) this.P[i] = (this.P[i] ^ kw[i % n]) >>> 0;

    let l = 0;
    let r = 0;
    for (let i = 0; i < 18; i += 2) {
      const [lo, hi] = this.G(l, r);
      this.P[i] = hi;
      this.P[i + 1] = lo;
      l = hi;
      r = lo;
    }
    for (let b = 0; b < 4; b++) {
      for (let i = 0; i < 256; i += 2) {
        const [lo, hi] = this.G(l, r);
        this.S[b][i] = hi;
        this.S[b][i + 1] = lo;
        l = hi;
        r = lo;
      }
    }
  }

  private F(x: number) {
    const a = (x >>> 24) & 0xff;
    const b = (x >>> 16) & 0xff;
    const c = (x >>> 8) & 0xff;
    const d = x & 0xff;
    return (((this.S[0][a] + this.S[1][b]) >>> 0) ^ ((this.S[2][c] + this.S[3][d]) >>> 0)) >>> 0;
  }

  private G(l: number, r: number): [number, number] {
    const P = this.P;
    for (let i = 0; i < 16; i += 2) {
      l = (l ^ P[i]) >>> 0;
      r = (r ^ this.F(l)) >>> 0;
      r = (r ^ P[i + 1]) >>> 0;
      l = (l ^ this.F(r)) >>> 0;
    }
    return [((P[16] ^ l) >>> 0) as number, ((P[17] ^ r) >>> 0) as number];
  }

  /** 返回 [hi, lo]，与 RbDecrypt.cs 一致 */
  decryptBlock(cl: number, cr: number): [number, number] {
    const P = this.P;
    let l = cl;
    let r = cr;
    for (let i = 16; i > 1; i -= 2) {
      l = (l ^ P[i + 1]) >>> 0;
      r = (r ^ this.F(l)) >>> 0;
      r = (r ^ P[i]) >>> 0;
      l = (l ^ this.F(r)) >>> 0;
    }
    const lo = (P[1] ^ l) >>> 0;
    const hi = (P[0] ^ r) >>> 0;
    return [hi, lo];
  }

  /** 与 decryptBlock 互逆：输入明文两半 [hi, lo]，输出密文两半 */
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
}

export function decryptEntry(data: Uint8Array, key: Uint8Array): Uint8Array {
  const n = data.length;
  if (n < 16) throw new Error("entry too short");
  const a = be32(data, n - 8);
  const b = be32(data, n - 4);
  if (b !== n - 8 || b !== Math.floor((a + 7) / 8) * 8) throw new Error("bad trailer");

  const bf = new BlowfishVariant(key);
  const out = new Uint8Array(b);
  let ml = be32(IV, 0);
  let mr = be32(IV, 4);

  for (let i = 0; i < b; i += 8) {
    const cl = be32(data, i);
    const cr = be32(data, i + 4);
    const [hi, lo] = bf.decryptBlock(cl, cr);
    const v1 = (ml ^ hi) >>> 0;
    const v2 = (mr ^ lo) >>> 0;
    out[i] = (v1 >>> 24) & 0xff;
    out[i + 1] = (v1 >>> 16) & 0xff;
    out[i + 2] = (v1 >>> 8) & 0xff;
    out[i + 3] = v1 & 0xff;
    out[i + 4] = (v2 >>> 24) & 0xff;
    out[i + 5] = (v2 >>> 16) & 0xff;
    out[i + 6] = (v2 >>> 8) & 0xff;
    out[i + 7] = v2 & 0xff;
    ml = cl;
    mr = cr;
  }
  return out.slice(0, a);
}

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
