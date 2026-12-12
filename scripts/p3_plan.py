import io

p = r"E:\RBDX_2.1.0\rb-editor\PLAN.md"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    "| 复制粘贴 | ⛔ 按约定暂不做 | — |",
    "| 复制 / 粘贴到播放头（连线和链一起复制） | ✅ | `src/clipboard.ts`，`Ctrl+C` / `Ctrl+V` |",
)
s = s.replace(
    "| `src/rb/projFile.test.ts` | 工程版本迁移 |",
    "| `src/rb/projFile.test.ts` | 工程版本迁移 |\n| `src/clipboard.test.ts` | 复制/粘贴：基准时间、轨道平移、slide 路径、连线/链重映射 |",
)
s = s.replace("> 测试：`pnpm test`（13 个文件 / 79 个用例）", "> 测试：`pnpm test`（14 个文件 / 85 个用例）")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("plan updated")
