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

## `flags`（文件里是 u32，常用低 6 位；实测还有 0x40）

| 位 | 含义 | 依据 |
| --- | --- | --- |
| `0x01` | 普通圆贴图、不走箭头 | 探针 `0x05` = 直落 + 无箭头贴图 |
| `0x02` | 参与「是否垂直」的判定 | 客户端 `isVertical` 里含 `(flags & 2) == 0`；官方谱 1.1M 条里 16,898 条带 |
| `0x04` | 常驻位，几乎所有音符都有 | 统计 |
| `0x08` | chain：**必须紧跟 12 字节 chain 块** | 不写块会导致记录错位，客户端报「曲包加密数据损坏」 |
| `0x10` | 常驻位（`0x14` = 0x10\|0x04 是官方最常见值，抽样约 30% 带） | 统计 |
| `0x20` | 反射源（`reflectNote[]` 非空，Just Reflec） | 统计 + 探针 |
| `0x40` | 未知，极少见 | 抽样 1.1M 条里有 78 条；编辑器导入时保留、导出时回写 |

`0x02` / `0x40` / `0x80` 这几位编辑器不管理，但会存在 `MNote.raw.extraFlags` 里原样回写（`mask = 0xC2`）。

## chain 块（12 字节，仅当 `flags & 0x08`）

| 字段 | 含义 | 依据 |
| --- | --- | --- |
| `last` | 链内前一颗音符编号，链头为 `0xFFFF` | 结构 + 统计 |
| `next` | 链内后一颗音符编号，链尾为 `0xFFFF` | 结构 |
| `seg` | **链内序号**（0,1,2…） | 抽样：0/1 数量相同（每条链都 ≥2 颗），2 明显更少 |
| `time` | **下一颗的 hit − 本颗的 hit**，链尾为 0 | 抽样 4,595 条全部吻合，0 反例；链尾 3,411 条全为 0 |

编辑器导出时按当前 `chains` 分组重新推导这四个字段（不依赖导入时的旧值）。

**chain 成员必须同一条轨道**：抽样 100 个官方包、17,282 条 chain 组，非随机成员跨轨 0 例。
编辑器里随机音符可以入链，但会立即收拢到同一轨（保留 `random`，导出仍是 `0xFFFF`）；
非随机音符跨轨直接判不合法。

## `fromNote`（u16）

- 官方谱抽样里 70%（275,647/395,506）不是 `0xFFFF`；
- 抽样 24,618 条 `fromNote` 全部等于某条 `reflectNote[]` 的反向（源），且全部跨侧；
- 因此导出时由 `links` 反向推导：`fromNote = 指向本音符的连线的源`，没有就是 `0xFFFF`；导入时不需要单独保存。

## `sameTimeReflects`（u8）

- 官方抽样 25%（99,107/395,506）非 0，取值 0–15；
- 语义未完全确认，编辑器不展示/不修改，导入时存进 `MNote.raw.sameTimeReflects`，导出时原样回写。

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
      | (raw.extraFlags & 0xC2)    // 导入时保留的 0x02 / 0x40 / 0x80
```

## 贴图映射（与客户端实机对照）

| 情况 | 贴图 |
| --- | --- |
| `voFlag = 0`（直着下落） | `vo_red.png` / `vo_blue.png`（心形贴图） |
| `voFlag = 2`（普通入场） | `note_red.png` / `note_blue.png`（普通圆） |
| 反射目标 + `voFlag=0` | `vo_gold_red.png` / `vo_gold_blue.png`（金色心形） |
| 反射目标 + `voFlag=2` / 随机轨 / `0x01` | `target_red.png` / `target_blue.png`（金色圆） |
| 随机轨、`0x01` | `note_red.png` / `note_blue.png`（普通圆） |
| 上排 | `top_red.png` / `top_blue.png` |
| slide | `slide_left/right_*.png` 箭头 |

CSS 对应关系（选择器都限定到 `.note`，否则长按容器也会被贴图）：

```
.note.note--red / --blue                 → 心形（voFlag=0）
.note.note--vo                           → 普通圆（voFlag=2）
.note.note--random / .note--plain        → 普通圆
.note.note--target                       → 金色心（voFlag=0 的反射目标）
.note.note--target.note--vo/--random/--plain → 金色圆
.note.note--top                          → 上排
```

### 放置规则：`voFlag=0` 不能是随机轨

客户端只在普通入场（`voFlag=2`）上做随机分配。编辑器里的约定是：

- 勾选「直着下落」⇒ `voFlag=0` + 固定轨道；勾选「随机轨道」会自动取消直着下落。
- 随机音符一律写 `voFlag=2`（`src/placement.ts` 的 `normalizePlacement` / `applyPlacementToNote`）。
- 导入的官方谱里如果存在 `voFlag=0` + `position=0xFFFF`，编辑器原样保留（不改写导入数据）。

## 探针谱

| 包 | 用途 |
| --- | --- |
| `dec_test/out_v/500999026_PARAM V VO FLAG.rb` | `voFlag` 0–6 × flags 组合，确认斜入/直落与贴图 |
| `dec_test/out_vd/500999027_PARAM VD VO DIR.rb` | 固定 `voFlag=2`，只变 0x10/0x20，确认方向是否受控 |

成品包也复制在 `E:\RBDX_2.1.0\probes\`（含时间表 README）。
生成脚本（`add_vo_probe.py`、`add_vo_dir_probe.py`，内部调用 `../dec_test/param_test.py`）
和其余一次性补丁脚本已从仓库删除，需要时从 git 历史里取。

## 本轮字段统计口径

- `voFlag` / `flags` / `type`：560 个官方包、1,105,450 条音符；
- `fromNote` / `sameTimeReflects` / chain `seg` / `time`：200 个包、395,506 条音符（chain 子集 346,788 条）。
