import io

p = r"E:\RBDX_2.1.0\rb-editor\src\rb\rbffEncode.test.ts"
s = io.open(p, encoding="utf-8").read()
if "buildInfoXml" not in s:
    s = s.replace(
        'import { parseRbff } from "./rbff";',
        'import { parseRbff } from "./rbff";\nimport { buildInfoXml } from "./packageWrite";',
    )
    s = s.rstrip() + '''

describe("info plist 生成", () => {
  it("日文/中文曲名按 UTF-8 编码，不丢字符", () => {
    const bytes = buildInfoXml({
      id: 999100066,
      title: "魔理沙test",
      titleHira: "まりさてすと",
      artist: "ARM(IOSYS)",
      levels: { basic: 5, medium: 9, hard: 11 },
      bpmMin: 170,
      bpmMax: 170,
    } as never);
    // 带 BOM
    expect([bytes[0], bytes[1], bytes[2]]).toEqual([0xef, 0xbb, 0xbf]);
    const xml = new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(3));
    expect(xml).toContain("魔理沙test");
    expect(xml).toContain("まりさてすと");
    expect(xml).toContain("<integer>999100066</integer>");
    expect(xml).toContain("<key>Version</key>");
  });

  it("& < > 会被转义", () => {
    const bytes = buildInfoXml({ title: "A&B<C>", levels: { basic: 1, medium: 1, hard: 1 } } as never);
    const xml = new TextDecoder().decode(bytes.subarray(3));
    expect(xml).toContain("A&amp;B&lt;C&gt;");
  });
});
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("info test added")
