import io

p = r"E:\RBDX_2.1.0\rb-editor\docs\rb-notes.md"
s = io.open(p, encoding="utf-8").read()

s = s.replace(
    "**方向不完全由 flags 决定**：同样 `voFlag=2`，`flags=0x14` 那一排在两次录制里出现「右/左/左」和「右/右/右」的差别，说明还掺了别的东西（可能是音符轨道与入场侧的关系，或每局随机）。这部分尚未定论，若要精确控制需要再做一轮探针（固定 flags、多点重复）。",
    """**方向不是由数据决定的**。两轮探针对照（`PARAM V VO FLAG`、`PARAM VD VO DIR`）：

- 同一行（同轨道、同 voFlag、同 flags）连续 5 颗，左右方向不一致；
- 换轨道（行 E / F）也不改变这个结论；
- 因此左右入场方向由客户端在运行时决定（每颗随机或按局随机），**文件里没有可写的方向字段**。

编辑器结论：不需要做「方向」选项，`flags` 只写必要的位。""",
)

s = s.replace(
    """编辑器当前写法：

```
flags = (chain ? 0x1C : 0x14) | (plain ? 0x01 : 0)
```""",
    """编辑器当前写法：

```
flags = 0x14                     // 常规
      | (chain  ? 0x08 : 0)      // chain 块
      | (有反射目标 ? 0x20 : 0)   // Just Reflec 源（必须与 reflectNote[] 同时存在）
      | (plain  ? 0x01 : 0)      // 普通圆贴图
```""",
)

if "## 探针谱" not in s:
    s = s.rstrip() + """

## 探针谱

| 包 | 用途 |
| --- | --- |
| `dec_test/out_v/500999026_PARAM V VO FLAG.rb` | voFlag 0–6 × flags 组合，确认斜入/直落与贴图 |
| `dec_test/out_vd/500999027_PARAM VD VO DIR.rb` | 固定 voFlag=2，只变 0x10/0x20，确认方向是否受控 |

生成脚本：`rb-editor/scripts/add_vo_probe.py`、`scripts/add_vo_dir_probe.py`（内部调用 `dec_test/param_test.py`）。
"""
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("doc updated")
