import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { decryptEntry, encryptEntry } from "./blowfish";
import { K1, K2 } from "./keys";

const samplePath = "public/samples/test.rb";
const hasSample = existsSync(samplePath);

describe("Blowfish 变体加解密", () => {
  it("encrypt → decrypt 还原任意长度", () => {
    const key = K2;
    for (const len of [1, 7, 8, 9, 37, 64, 1000]) {
      const plain = new Uint8Array(len);
      for (let i = 0; i < len; i++) plain[i] = (i * 37 + 11) & 0xff;
      const enc = encryptEntry(plain, key);
      expect(Array.from(decryptEntry(enc, key))).toEqual(Array.from(plain));
    }
  });

  it.skipIf(!hasSample)("真实条目：解密后重新加密，字节完全一致", () => {
    const raw = new Uint8Array(readFileSync(samplePath));
    const files = unzipSync(raw);
    const entry = files["note_har"] ?? files["note_bas"];
    expect(entry).toBeTruthy();
    let key = K2;
    let plain: Uint8Array;
    try {
      plain = decryptEntry(entry, key);
      if (String.fromCharCode(plain[0], plain[1], plain[2], plain[3]) !== "RBFF") throw new Error("bad");
    } catch {
      key = K1;
      plain = decryptEntry(entry, key);
    }
    const again = encryptEntry(plain, key);
    expect(again.length).toBe(entry.length);
    expect(Array.from(again)).toEqual(Array.from(entry));
  });
});
