# rb-editor 项目梳理（2026-12-13）

> 目的：盘点未完成的工作、文档/代码互相矛盾之处、可复现的 bug，以及值得改写的部分。
> 依据：通读 `src/`（46 个文件 / 5,826 行 TS/TSX + 1,650 行 CSS）、`pnpm test`（14 文件 / 100 用例全过）、`tsc --noEmit`（通过）、
> `pnpm build`（通过，2 条告警），并用 560 个官方包（110 万条音符）做字段统计、用 vitest 探针做往返验证。
> 结论按“先数据安全、再功能、再整洁”排序。

> **2026-12-13 更新：本文列出的 bug / 矛盾 / 清理项已全部处理。**
> 数据往返（随机判定、每音符 flyTime、chain 重框、fromNote / sameTimeReflects / chain seg·time / 额外 flags）、
> 交互 bug、缺图、缩放持久化、快捷键、封面、池化、拷贝夹紧等均已修复并补测试；
> 150 个一次性脚本、7 个未引用素材、`tsconfig.tsbuildinfo` 已移出仓库；
> README / PLAN / SPEC / AGENTS / rb-notes 已同步。
>
> 唯一保留的“未完成”是三项需要格式/编码能力的功能：AAC 重编码（bgm / pre）、生成 `pre` 片段、自定义 key。
> 假预览弹窗已删除，SPEC 里对应的承诺在「实现差异」里标注为不做。
> 当前测试：20 文件 / 188 用例。
>
> **2026-12-13 追加修复：入场选项的语义。**
> 贴图改成与客户端一致：`voFlag=0`（直着下落）用 `vo_*` 心形贴图、`voFlag=2`（普通入场）用 `note_*` 圆贴图；
> 并新增放置规则 —— `voFlag=0` 必须是固定轨道，勾选随机时自动切到 `voFlag=2`（`src/placement.ts`，含单测）。

---

## 0. 一句话结论

骨架和纯逻辑（网格/吸附/选择/编码/加解密）质量不错，测试也真在跑；问题集中在**导入→导出不再等于原谱**、
**三份文档各说各话**、以及 **150 个一次性补丁脚本占了仓库 60% 的文件**。

---

## 1. 会静默改坏数据的 bug（最高优先级）

### 1.1 没有随机音符的谱面，导出再导入后全部变随机

`src/rb/toEditor.ts:14-20`：

```ts
const positionRandom = chart.notes.some((n) => n.position === 0xffff);
const randomOf = (n) => {
  if (n.isTop === 1) return false;
  if (noMainLanes) return true;
  return positionRandom ? n.position === 0xffff : (n.flags & 0x10) !== 0; // ← 这里
};
```

只要谱面里**一条 `0xFFFF` 都没有**，就退回用 `flags & 0x10` 判随机；而 `docs/rb-notes.md` 自己写着
`0x10` 是「常驻位」（抽样 39.5 万条官方音符里约 30% 带这一位），导出时每条音符都写 `0x14`（`rbffEncode.ts:155`）。
于是：**导出 → 重新导入 → 所有主轨音符都变成随机轨**，轨道被 `assignRandomLanes` 重排。

实测（编码 3 个固定轨音符 → 解析 → `chartToNotes`）：

```
random flags after roundtrip: [ true, true, true ]   lanes: [4, 3, 0]
```

抽样 300 个官方包 / 900 个难度谱面中，v13+ 谱面没有一例缺少 `0xFFFF`，所以官方包导入暂时不触发；但**编辑器自己导出的谱**很容易触发
（放置面板默认 `random: true`，用户一关就中招）。修法：只认 `position === 0xffff`（或 `> 6`），删掉 `0x10` 回退，
并补一条“无随机音符往返”回归测试。

### 1.2 每个音符的 `flyTime` 在导入时被丢掉

- `src/rb/toEditor.ts:39-51` 构造 `MNote` 时没有写 `fly`；
- `src/App.tsx:665` 用 `c.notes[0]?.flyTime` 当整张谱的默认值；
- 官方谱 1698 种不同 `flyTime`（抽样），没有“全曲同一飞行时间”这回事。

实测：两个音符 fly=1800 / 3000，导出后正确；导入编辑器再导出 → `[1800, 1800]`。

修法：`MNote.fly = n.flyTime` 直接带上，`chart.flyTime` 只作为新音符默认值。

### 1.3 重新框 chain 不从旧链里移除

`src/App.tsx:872-878` 的 `onAddChain` 只做 `[...prev, group]`。SPEC §4.5 明确要求
「已经在别的 chain 里的音符被重新框选时，从旧 chain 里移除再加入新 chain」。
现在同一音符会同时属于两条链：编辑器画两份连线，`encodeRbff` 的 `chainLast/chainNext`
（`rbffEncode.ts:77-85`）会被后一条链覆盖，导出结构与界面不一致。

修法：在 `selection.ts` 加纯函数 `addChain(chains, group)`（先从所有旧组剔除，再追加、过滤 <2），配单测。

### 1.4 导出丢字段（与官方谱实测对比）

| 字段 | 官方谱实际情况（抽样） | 当前导出 | 位置 |
| --- | --- | --- | --- |
| `fromNote` | 70%（275,647/395,506）不是 `0xFFFF` | 恒写 `0xFFFF` | `rbffEncode.ts:139` |
| `sameTimeReflects` | 25%（99,107/395,506）非 0，取值 0–15 | 恒写 0 | `rbffEncode.ts:142` |
| chain `seg` | 0–15 都有（0/1/2 最常见） | 恒写 2 | `rbffEncode.ts:167` |
| chain `time` | 57%（197,154/346,788）非 0 | 恒写 0 | `rbffEncode.ts:169` |
| `flags & 0x02` | 16,898 条 | 从不写 | `rbffEncode.ts:155` |
| `flags & 0x40` | 78 条（`docs` 却写“只用低 6 位”） | 从不写 | 同上 |

这些字段目前编辑器既不展示也不编辑，但**导入后导出会静默清空**。客户端的实际依赖需要实机验证
（按 AGENTS 约定 5：客户端是判据），最小改法是给 `MNote` 加 `src?: { fromNote, sameTimeReflects, chainSeg, chainTime, flags }`
之类的原始字段，导入时保存、导出时回写；新音符再给默认值。

---

## 2. 未完成 / 半成品

| # | 功能 | 现状 | 证据 |
| --- | --- | --- | --- |
| 1 | 预览时段 `pre` | 菜单能打开，但弹窗是**写死的假波形和 00:32/00:42**，按钮没有 `onClick`；导出也不生成 `pre` | `Dialogs.tsx:201-240` |
| 2 | 从工程导出 `.rb` | `doExport` 必须 `pkg`，打开 `.rbproj` 后 `pkg=null` → 只能弹“请先导入官方包” | `App.tsx:802-807`、`App.tsx:769` |
| 3 | 新建工程的音频 | 没有“导入音频”入口，`bgm` 只能来自官方包或 `.rbproj` | — |
| 4 | 音频重新编码 | 直接复用原包 `bgm`；SPEC 要求的 AAC-LC 转码不存在 | `exportRb.ts:26-29` |
| 5 | 自定义加密 key | SPEC 写“任意字符串 → MD5 → 64 位 key”，没有实现也没有 UI | `SPEC.md:150`、`ExportDialog` |
| 6 | 封面 512/1024 | `artwork` 与 `artwork2x` 写入**同一份字节**；弹窗自认“不做裁剪” | `exportRb.ts:42-46`、`Dialogs.tsx:157` |
| 7 | 缩放持久化 | `persistZoom()` 定义了但从未调用（`tsc --noUnusedLocals` 直接报未使用），PLAN 却标 ✅ | `App.tsx:998-1004` |
| 8 | 快捷键 | 菜单写 `Ctrl+Shift+O`，实际只处理 `Ctrl+O`；方向键微调只改画面不改 `offsetRef`，等于无效 | `MenuBar.tsx:25`、`App.tsx:551-555`、`App.tsx:602-606` |
| 9 | 已放置音符的随机开关 | “随机轨道”只影响新音符，已选中的音符没有切换随机/固定的入口 | `App.tsx:212-223`（只处理 `vo`） |
| 10 | 工程保护 | `dirty` 时点“新建 / 导入 / 打开”没有确认，直接丢改动 | `App.tsx:833-849` |
| 11 | 工程基建 | 无 ESLint / Prettier / CI；无 `typecheck` 脚本（AGENTS 让跑 `tsc --noEmit` 但得手敲）；`noUnusedLocals` 未开 | `package.json`、`tsconfig.json` |
| 12 | README | 仍写“当前阶段：只有界面”，并把已完成的导入/播放/导出列在“还没做” | `README.md:5`、`README.md:58-64` |

---

## 3. 自相矛盾

### 3.1 文档 vs 代码

| 文档 | 说法 | 实际 |
| --- | --- | --- |
| `README.md:5` | “当前阶段：只有界面，没有数据结构/播放/导入导出” | 全都做了；`README.md:71-85` 自己又写了一遍“已实现” |
| `README.md:82` | 代码块标注 ```` ```ash ```` | 拼写错误，渲染成普通段落 |
| `PLAN.md:4` | “14 个文件 / 95 个用例” | 实际 **100**（`AGENTS.md:17` 写的是 100） |
| `PLAN.md:28` | “VO 音符 `position` 存方向、`voFlag=2`” | 已被 b9d47bf/820f1da 改成 `position` 存**轨道**，`toEditor`/`rbffEncode` 都是轨道 |
| `PLAN.md:47` | “缩放 25%–400% + 持久化 ✅” | 不持久化 |
| `SPEC.md:98` | slide“按住从起点拖到终点” | 实际是点击追加（`SPEC.md:167` §9.2 自己也这么写）→ SPEC 内部矛盾 |
| `SPEC.md:171` | “复制粘贴暂不做” | 已实现 |
| `SPEC.md:37-69` | 数据模型（`charts` 内嵌、`reflectTo`、`preview`、`version 13\|14`） | 实际 `project.ts`：`links[]`、`slidePath[]`、`flyTime`、`version: number` |
| `SPEC.md:149` | 导出固定 16 个条目 | 只复制源包已有的条目（`exportRb.ts:26-29`），缺 `pre` 就不写 |
| `docs/rb-notes.md:17` | flags“实际只用低 6 位” | 官方谱有 78 条 `0x40` |
| `docs/rb-notes.md:73-76` | 探针脚本 `scripts/add_vo_probe.py`、`../dec_test/param_test.py` | 后者在仓库外，仓库里只有一次性脚本 |
| `AGENTS.md:29` | 目录清单 | 漏了 `packageWrite/random/validate/toEditor/keys/blowfishTable` |
| `AGENTS.md:17` | “100 用例” | 正确 |

### 3.2 代码 vs 代码

| 现象 | 位置 |
| --- | --- |
| `artwork` 与 `artwork2x` 完全同一份字节 | `exportRb.ts:42-46` |
| `ExportOptions.durationMs`（注释说“用来兜住 endTime”）从未被读取 | `exportRb.ts:19-20` |
| `endTime` 在三个难度里逐次变大（Basic 用自己，Hard 用三者最大），同一首歌三个谱面头不一致 | `exportRb.ts:31-38` |
| `n.position < 0` 永远为假（`position` 是 u16） | `toEditor.ts:34` |
| `n.hitTime \|\| n.startTime`：hit=0 时退回 spawn（负值） | `toEditor.ts:44,57` |
| `PX_PER_BEAT = 76` 在 `grid.ts:31` 与 `geometry.ts:4` 各写一遍 | 两份会漂移 |
| 网格从“第一个 BPM 事件”起算，吸附从 0 起算 | `grid.ts:45` vs `snap.ts:29` |
| `mock.ts:95 BPM_EVENTS` 与 `App.tsx:37 MOCK_BPM` 重复；`mock.ts:80 LINKS`/`byId` 没人用 | — |
| `geometry.ts:26 SIDE_LABEL`、`:52 getZoom`、`:65 timeFor` 无引用 | — |
| `yFor(time, judgeY, now = NOW)` 的默认值会把 mock 的 8000ms 带进生产代码，所有调用方都在显式传 0 | `geometry.ts:61` |
| `setZoom(zoom)` 在 render 里调了两次（964、1028）；`uiStampRef` 死代码 | `App.tsx` |
| `Playfield` 的 `onLinkStyle`、`onMakeSlide` 属性从未使用；`BEAT_MS`、`amplitude` 未使用 | `Playfield.tsx:3,162,163,271` |
| `makeSlide` 只在 App 里被传给一个没人用的 prop → 整条路径是死代码（且它没调 `touch`，真用起来不可撤销） | `App.tsx:956-962` |
| `Placement.voDir` 全链路没有读写（文档也说方向不可控） | `Toolbar.tsx:9`、`App.tsx:92` |
| `Toolbar` 引了 `useState` 没用；`blowfish` 的 `MASK` 没用；`exportRb` 引了 3 个没用的函数 | 见 `tsc --noUnusedLocals` 输出 |
| 三个 `fmt`（App 一个没人用、Playfield 两个） | `App.tsx:51`、`Playfield.tsx:42,73` |
| `App` 初始 `notes = NOTES`（mock），但 `chartsRef` 全是 `emptyChart()`；`nowRef = NOW(8000)` 而 `Playfield` 自己的 `nowRef = 0`，启动时 mock 谱面在 8s 外，屏幕上是空的 | `App.tsx:96-97,321`、`Playfield.tsx:185` |

### 3.3 构建告警

```
/assets/SOmiddle.png referenced ... didn't resolve
/assets/redchain.png referenced ... didn't resolve
```

`styles.css:871,879` 引用了不存在的图（图例里的 slide / chain 图标）。这两个路径在 dev server 下返回的是
`index.html`（Vite fallback），浏览器按图片解码失败，等于透明。

---

## 4. Bug 清单（可复现）

### P0 / P1

1. **无随机音符往返全变随机** — 见 1.1，已有探针输出。
2. **每音符 flyTime 丢失** — 见 1.2，`[1800,3000] → [1800,1800]`。
3. **重复入链** — 见 1.3。
4. **封面“应用”会清空已有封面**：打开弹窗后不选图直接点“应用”，`bytes` 仍是 `null`，父组件 `onPick(null)` 把 cover 置空。`Dialogs.tsx:164` + `App.tsx:1187-1193`。
5. **全局快捷键不区分输入框**：在“歌曲信息”里按 Backspace（有选中音符时）会删音符，Ctrl+Z 会撤销谱面，Space 会播放/暂停。`App.tsx:544-607` 没有 `e.target` 判断。
6. **播放/暂停时方向键微调无效**：`pushNow` 只改 UI；播放中下一帧被 `tick` 拉回，暂停后 `play()` 又从没变的 `offsetRef` 起播。对照 `scrollBy`（`App.tsx:1015`）是有写 `offsetRef` 的。
7. **BPM 改完小节号不刷新**：`useImperativeHandle` 的 deps 是 `[waveform, spectrum, duration, lead, bodyH]`，`setNow` 里却用 `bpmEvents` 算 `barAt`。`Playfield.tsx:340-353`。
8. **slide 池化漏尾**：`noteVisible` 只看 `n.time`，多段 slide 的尾节点在窗口内、头在窗口外时整条消失。`notes.ts:12-15`。
9. **粘贴 slide 的 `slideTo` 未夹紧轨道**：`slidePath` 夹了 0..6，`slideTo` 没夹。`clipboard.ts:58`。
10. **打开 `.rbproj` 后无法导出 `.rb`**（见 2.2）。
11. **未保存无确认**（见 2.10）。

### P2

12. 对象 URL 泄漏：`App.tsx:703`、`App.tsx:1191`、`Dialogs.tsx:146`、`projFile.ts:93` 都只 `createObjectURL`，不 revoke。
13. 连续导入时旧的 spectrum worker 不 terminate（`App.tsx:305-312`）。
14. `package.ts:101-102` 对 zip 里**每个**条目都解密；混入目录项或未加密文件（如 `__MACOSX/`）会整包导入失败。
15. `parseInfo` 假设 `<key>` 后面紧跟 value（`package.ts:51-56`），遇到嵌套结构会错位。
16. `tsconfig.tsbuildinfo`（37KB 构建产物）被提交进仓库，且没进 `.gitignore`。
17. 7 个素材从未被引用：`colette/ring_01..04.png`、`colette/sel_bg.png`、`parts/slide_up_{red,blue}.png`。
18. `?dialog=xxx`（`App.tsx:32`）直接 `as DialogKind`，非法值会静默进入无效状态。
19. `App` 里 `chart` state 只用于 `endTime`（`App.tsx:100,1129`），导入后又永不更新，属于半死状态。
20. `removeNote` 里 `withoutIds(prev.map(x=>({id:x})), [id]).map(o=>o.id)` 绕了一圈，`prev.filter` 就够了（`App.tsx:905`）。

---

## 5. 更好的写法（建议，不含行为变更）

1. **拆 `App.tsx`（1211 行）**：`useTransport()`（AudioContext/调度器/倍速/循环/延迟）、
   `useChartEditor()`（谱面状态 + 撤销）、`useProjectIO()`（导入/打开/保存/导出）。
2. **用 `useReducer` 管 `ChartData`**，把 `notes/chains/bpmEvents/links/version/flyTime` 合成一个 state，
   历史快照进 reducer。现在 `chartRef` 在 render 里被赋值（`App.tsx:149-156`），`touch()` 又依赖它的时序，
   是目前最容易出隐蔽 bug 的地方。
3. **`MNote` 从 `mock.ts` 搬到 `model.ts`**；mock 数据只在开发用（或用 `?rb=` 替代）。
4. **常量收敛**：`PX_PER_BEAT`、`CLIENT_LEAD_MS`、`fmt`、`bytesToBlob` 各留一份（建议 `src/util.ts`）。
5. **去掉全局可变缩放**：`geometry.pxPerMs(zoom)` 参数化，删掉 `setZoom()` 和 render 里的副作用。
6. **热键 hook**：统一 `isEditable(e.target)` 判断 + 一张快捷键表，顺手修掉 `Ctrl+Shift+O`。
7. **纯函数优先**：`addChain`、`normalizeNotes`（夹紧轨道/去重 id）、`mergePaste` 都放进纯模块并补测。
8. **导出前统一 `endTime`**，并把“16 个条目是否齐全”做成 warn。
9. **往返测试**：`encode → parse → chartToNotes → encode` 比较两次字节/结构。现在的测试只测单程，
   1.1/1.2 这类问题正是漏在这一步。
10. **校验扩展**：`validateChart` 应检查同一音符是否在多条 chain、反射是否跨侧、随机+上排冲突、
    `longTime` 与下一颗同轨音符是否重叠；保存前也跑一遍。
11. **错误 UI**：`alert()` 换成一个 `toast()` / 错误条，导入失败时能显示包名和原因。
12. **清理 `scripts/`**：150 个 `patch_*.py` / `p0_*.py` 都是“一次性改源码”的脚本，全部带
    `E:\RBDX_2.1.0\...` 绝对路径、注释是 GBK 乱码。建议整目录删除（git 历史里还在），
    只把 `vo_flag_stats.py`、`zipdump.py`、`cmp_export.py` 这类还能复用的分析工具移到 `tools/`，
    改成相对路径，并同步 `docs/rb-notes.md` 的引用。
13. **基建**：`tsconfig` 开 `noUnusedLocals`/`noUnusedParameters`；加 `pnpm typecheck`、ESLint（或至少 prettier）；
    `.gitignore` 加 `*.tsbuildinfo`；加一个最小 CI（install → typecheck → test → build）。

---

## 6. 清理清单（如果要动手）

- [ ] 删 `scripts/`（150 个文件，保留 3–5 个到 `tools/`）并更新 `docs/rb-notes.md` 的引用
- [ ] 删死代码：`makeSlide`/`onMakeSlide`、`voDir`、`BPM_EVENTS`、`LINKS`、`SIDE_LABEL`、`timeFor`、`getZoom`、
      `i16`、`MASK`、`uiStampRef`、`amplitude`、未用的 import
- [ ] 补 `SOmiddle.png` / `redchain.png`（或改成用现有 `slide_*`/`chainlink` 样式）
- [ ] 删未引用素材 7 个
- [ ] `tsconfig.tsbuildinfo` 从 git 移除 + 加 `.gitignore`
- [ ] 重写 `README.md`（只留“怎么跑 / 目录 / 约定”），`PLAN.md` 更新测试数、VO 描述、缩放持久化
- [ ] `SPEC.md` 归档为“历史确认稿”，或按现状重写数据模型
- [ ] 修 1.1–1.4、4.4–4.9 的 bug 并各配一条测试
- [ ] 加 `pnpm typecheck` + CI

---

## 附：本次验证命令

```powershell
pnpm test                     # 14 files / 100 tests passed
npx tsc --noEmit              # 0 error
npx tsc --noEmit --noUnusedLocals --noUnusedParameters   # 12 条未使用告警
pnpm build                    # ok，2 条缺图告警
```
