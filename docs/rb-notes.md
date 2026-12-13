# RBFF 音符字段与客户端表现（实测记录）

> 数据来源：4748 张官方谱统计 + 自制探针谱 `PARAM V VO FLAG`（`dec_test/out_v`，ID 500999026）在客户端实机录制逐帧对照。

## `voFlag`（u16）

官方谱里**只有 0 和 2** 两个值（0: 4,100,170 个，2: 31,960 个）。

| voFlag | 入场方式 |
| --- | --- |
| 0 | 直着下落 |
| 1 | 直着下落 |
| 2 | 斜着入场 |
| 3 | 斜着入场 |
| 4 | 直着下落 |
| 5 | 直着下落 |
| 6 | 斜着入场 |

即 **斜入 = {2,3,6}**，其余直落。编辑器统一写 0 / 2。

## `flags`（文件里是 u32，实际用低 6 位）

| 位 | 观察到的作用 |
| --- | --- |
| `0x01` | 换成「普通圆」贴图，且不走箭头（探针里 `0x05` 就是直落 + 无箭头贴图） |
| `0x02` | 客户端判定 `isVertical` 的条件里含 `(flags & 2) == 0`，置位后倾向斜入 |
| `0x04` | 常驻位（几乎所有音符都有） |
| `0x08` | chain：必须紧跟 12 字节 chain 块，否则记录错位、整包被判「加密数据损坏」 |
| `0x10` | 与斜入方向相关（探针里 `0x14` / `0x34` 偏右） |
| `0x20` | 反射源（`reflectNote[]` 非空），同时与方向相关（`0x24` / `0x34` 偏右） |

**方向不是由数据决定的**。两轮探针对照（`PARAM V VO FLAG`、`PARAM VD VO DIR`）：

- 同一行（同轨道、同 voFlag、同 flags）连续 5 颗，左右方向不一致；
- 换轨道（行 E / F）也不改变这个结论；
- 因此左右入场方向由客户端在运行时决定（每颗随机或按局随机），**文件里没有可写的方向字段**。

编辑器结论：不需要做「方向」选项，`flags` 只写必要的位。

编辑器当前写法：

```
flags = 0x14                     // 常规
      | (chain  ? 0x08 : 0)      // chain 块
      | (有反射目标 ? 0x20 : 0)   // Just Reflec 源（必须与 reflectNote[] 同时存在）
      | (plain  ? 0x01 : 0)      // 普通圆贴图
```

## 贴图映射（对照客户端录像）

| 情况 | 贴图 |
| --- | --- |
| 普通直落 | `vo_red.png` / `vo_blue.png`（深色心） |
| 斜入（voFlag 2/3/6） | 同深色心（不额外区分） |
| 斜入 + 被反射 | `vo_gold_red.png` / `vo_gold_blue.png`（金色心） |
| 反射目标（心形音符） | 金色心 |
| 反射目标 + 随机轨 / `0x01` | `target_red.png` / `target_blue.png`（金色圆） |
| 随机轨、`0x01` | `note_red.png` / `note_blue.png`（普通圆） |
| 上排 | `top_red.png` / `top_blue.png` |
| slide | `slide_up/left/right_*.png` 箭头 |

## 探针谱

| 包 | 用途 |
| --- | --- |
| `dec_test/out_v/500999026_PARAM V VO FLAG.rb` | voFlag 0–6 × flags 组合，确认斜入/直落与贴图 |
| `dec_test/out_vd/500999027_PARAM VD VO DIR.rb` | 固定 voFlag=2，只变 0x10/0x20，确认方向是否受控 |

生成脚本：`rb-editor/scripts/add_vo_probe.py`、`scripts/add_vo_dir_probe.py`（内部调用 `dec_test/param_test.py`）。
