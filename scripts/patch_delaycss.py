import io

p = r"E:\RBDX_2.1.0\rb-editor\src\styles.css"
s = io.open(p, encoding="utf-8").read()

rule = """
/* 谱面延迟：编辑器设置，不写进谱面 */
.transport__delay {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: 10px;
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
}
.transport__delay input {
  width: 62px;
  padding: 2px 5px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(255, 255, 255, 0.04);
  color: var(--text);
  font-size: 11px;
  text-align: right;
}
.transport__delay input:focus {
  outline: none;
  border-color: rgba(120, 200, 255, 0.6);
}
"""
if ".transport__delay" not in s:
    s = s.rstrip() + "\n" + rule
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("delay css ok")
