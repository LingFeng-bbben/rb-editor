# RBFF 音符字段与客户端表现（实测记录）

> 来源：4748 张官方谱统计 + 自制探针谱在客户端实机录制逐帧对照。
> 探针包见文末，生成脚本在 `scripts/`。

## `voFlag`（u16）

**官方谱只用到两个值**：

| 值 | 数量 | 入场方式 |
| --- | --- | --- |
| 0 | 4,100,170 | 直着下落 |
| 2 | 31,960 | 斜着入场 |

编辑器只写 0 / 2。探针里试过 1、3、4、5、6：客户端把 3、6 也当作斜入、其余当直落，但**这些值官方谱里不存在**，不要去生成。

## `flags`（文件里是 u32，实际只用低 6 位）

| 位 | 含义 | 依据 |
| --- | --- | --- |
| `0x01` | 普通圆贴图、不走箭头 | 探针 `0x05` = 直落 + 无箭头贴图 |
| `0x02` | 参与「是否垂直」的判定 | 客户端 `isVertical` 里含 `(flags & 2) == 0` |
| `0x04` | 常驻位，几乎所有音符都有 | 统计 |
| `0x08` | chain：**必须紧跟 12 字节 chain 块** | 不写块会导致记录错位，客户端报「曲包加密数据损坏」 |
| `0x10` | 常驻位（`0x14` = 0x10\|0x04 是官方最常见值） | 统计 |
| `0x20` | 反射源（`reflectNote[]` 非空，Just Reflec） | 统计 + 探针 |

### 左右入场方向：不可控

两轮探针（`PARAM V VO FLAG`、`PARAM VD VO DIR`）结论一致：

- 同轨道、同 `voFlag`、同 `flags` 连续 5 颗，左右方向**不一致**；
- 换轨道不改变结论；
- 0x10 / 0x20 的四种组合没有稳定的左右对应。

方向由客户端运行时决定，**文件里没有可写的方向字段**，编辑器不提供「方向」选项。

### 导出时的写法

```
flags = 0x14                       // 0x10 | 0x04 常规
      | (chain      ? 0x08 : 0)    // 有 chain 块时必须置位
      | (有反射目标  ? 0x20 : 0)    // Just Reflec 源，必须与 reflectNote[] 同时存在
      | (plain      ? 0x01 : 0)    // 普通圆贴图
```

## 贴图映射（与客户端录像逐帧对照）

| 情况 | 贴图 |
| --- | --- |
| 普通直落（固定轨） | `vo_red.png` / `vo_blue.png`（深色心形） |
| 斜入（`voFlag=2`） | 同深色心形，贴图不区分 |
| 反射目标（心形音符） | `vo_gold_red.png` / `vo_gold_blue.png`（金色心形） |
| 反射目标 + 随机轨 / `0x01` | `target_red.png` / `target_blue.png`（金色圆） |
| 随机轨、`0x01` | `note_red.png` / `note_blue.png`（普通圆） |
| 上排 | `top_red.png` / `top_blue.png` |
| slide | `slide_up/left/right_*.png` 箭头 |

CSS 对应关系（选择器都限定到 `.note`，否则长按容器也会被贴图）：

```
.note.note--red / --blue                 → 深色心（默认）
.note.note--random / .note--plain        → 普通圆
.note.note--target                       → 金色心
.note.note--target.note--random/--plain  → 金色圆
.note.note--top                          → 上排
```

## 探针谱

| 包 | 用途 |
| --- | --- |
| `dec_test/out_v/500999026_PARAM V VO FLAG.rb` | `voFlag` 0–6 × flags 组合，确认斜入/直落与贴图 |
| `dec_test/out_vd/500999027_PARAM VD VO DIR.rb` | 固定 `voFlag=2`，只变 0x10/0x20，确认方向是否受控 |

生成脚本：`scripts/add_vo_probe.py`、`scripts/add_vo_dir_probe.py`（内部调用 `../dec_test/param_test.py`）。
成品包也复制在 `E:\RBDX_2.1.0\probes\`（含时间表 README）。
