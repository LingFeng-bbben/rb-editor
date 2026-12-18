import { describe, expect, it } from "vitest";
import { defaultPreviewRange, normalizeM4aBrand } from "./audioEncode";

describe("audioEncode 辅助函数", () => {
  it("默认预览段取开头最多 10 秒", () => {
    expect(defaultPreviewRange(30)).toEqual({ start: 0, end: 10 });
    expect(defaultPreviewRange(5.5)).toEqual({ start: 0, end: 5.5 });
  });

  it("把封装器的 isom ftyp 改成官方 mp42 / mp41 / isom", () => {
    const bytes = new Uint8Array(24);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, 24, false);
    bytes.set(new TextEncoder().encode("ftypisom"), 4);
    bytes.set(new TextEncoder().encode("isomiso2"), 16);

    const out = normalizeM4aBrand(bytes);
    expect(new TextDecoder().decode(out.subarray(4, 8))).toBe("ftyp");
    expect(new TextDecoder().decode(out.subarray(8, 12))).toBe("mp42");
    expect(out.subarray(12, 16)).toEqual(new Uint8Array([0, 0, 0, 0]));
    expect(new TextDecoder().decode(out.subarray(16, 24))).toBe("mp41isom");
  });
});
