import io

# ---------- 测试：barAt ----------
p = r"E:\RBDX_2.1.0\rb-editor\src\grid.test.ts"
s = io.open(p, encoding="utf-8").read()
s = s.replace('import { buildGrid } from "./grid";', 'import { barAt, buildGrid } from "./grid";')
s = s.rstrip() + '''

describe("barAt", () => {
  it("恒定 BPM：4 拍一小节", () => {
    const ev = [{ time: 0, bpm: 120 }]; // 一拍 500ms
    expect(barAt(ev, 0)).toBe(1);
    expect(barAt(ev, 1999)).toBe(1);
    expect(barAt(ev, 2000)).toBe(2);
    expect(barAt(ev, 4000)).toBe(3);
  });

  it("变速后拍数继续累加，不重置", () => {
    // 0..2000 是 120BPM（4 拍），之后 240BPM（一拍 250ms）
    const ev = [
      { time: 0, bpm: 120 },
      { time: 2000, bpm: 240 },
    ];
    expect(barAt(ev, 1999)).toBe(1);
    expect(barAt(ev, 2000)).toBe(2); // 正好 4 拍 → 第 2 小节
    expect(barAt(ev, 3000)).toBe(3); // 又过 4 拍（1000ms / 250）
  });

  it("第一个 BPM 事件不在 0 时以它为原点", () => {
    const ev = [{ time: 1000, bpm: 120 }];
    expect(barAt(ev, 500)).toBe(1);
    expect(barAt(ev, 3000)).toBe(2);
  });
});
'''
io.open(p, "w", encoding="utf-8", newline="\n").write(s)

# ---------- CSS：倍速 / A-B / 小节号 ----------
p2 = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
c = io.open(p2, encoding="utf-8").read()
add = """
/* 传输条：倍速 / A-B 循环 / 当前小节 */
.transport__btn--small {
  min-width: 34px;
  padding: 2px 7px;
  font-size: 11px;
}
.transport__btn.is-on {
  border-color: rgba(120, 200, 255, 0.75);
  background: rgba(90, 170, 255, 0.22);
  color: #dff0ff;
}
.transport__loop {
  display: inline-flex;
  gap: 4px;
  margin-left: 6px;
}
.transport__bar {
  margin-left: 8px;
  padding: 1px 6px;
  border-radius: 5px;
  background: rgba(255, 255, 255, 0.06);
  color: #a8c4e6;
  font-family: var(--mono);
  font-size: 11px;
}
"""
if ".transport__loop" not in c:
    c = c.rstrip() + "\n" + add
io.open(p2, "w", encoding="utf-8", newline="\n").write(c)
print("barAt test + css ok")
