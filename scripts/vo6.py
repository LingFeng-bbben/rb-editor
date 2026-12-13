import io

p = r"E:\RBDX_2.1.0\rb-editor\PLAN.md"
s = io.open(p, encoding="utf-8").read()
s = s.replace(
    "| 放置参数（飞行时间 / VO / 随机轨道） | ✅ | 新建音符写入 `fly` / `vo` / `random`，导出时生效 |",
    "| 放置参数（飞行时间 / VO 方向 / 随机轨道） | ✅ | 新建音符写入 `fly` / `vo` / `voDir` / `random`；VO 音符 `position` 存方向、`voFlag=2`；随机轨避开被长按占用的轨道 |",
)
s = s.replace("> 测试：`pnpm test`（14 个文件 / 85 个用例）", "> 测试：`pnpm test`（14 个文件 / 95 个用例）")
io.open(p, "w", encoding="utf-8", newline="\n").write(s)
print("plan updated")
