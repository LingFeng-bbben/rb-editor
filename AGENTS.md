# AGENTS.md

给在本仓库工作的 AI/自动化代理的说明。**动手前先读完这一页。**

## 项目概况

REFLEX BEAT plus（rbplus）谱面编辑器。React 19 + TypeScript + Vite，WebAudio，纯前端。

- 谱面格式 `.rb`（ZIP + Blowfish 变体加密 + RBFF 二进制），解析/编码/加解密都在 `src/rb/`。
- 工程文件 `.rbproj`（自研 zip：谱面 + info + 音频 + `pre` + 预览范围 + 封面 + 原包图片条目），当前 v3。
- 三难度（Basic / Medium / Hard）各自独立，切换难度会存旧读新。

## 常用命令

```powershell
pnpm dev         # 开发服务器，固定端口 5199
pnpm test        # vitest，单元测试（当前 23 文件 / 214 用例）
pnpm typecheck   # tsc --noEmit（tsconfig 已开 noUnusedLocals/noUnusedParameters）
pnpm build       # tsc -b && vite build
```

开发时用 `?rb=/samples/xxx.rb` 直接加载 `public/samples` 里的谱面调试，
`?dialog=song|cover|export|new` 直接打开弹窗。
（`public/samples`、`shots` 都在 `.gitignore` 里，属本地测试素材。）

## 目录

```
src/App.tsx              顶栏/工具栏/场地的组装，播放时钟、撤销栈、三难度、导入导出
src/audioEncode.ts       音频解码、WebCodecs AAC 编码（失败回退 ffmpeg.wasm）
src/components/          MenuBar / Toolbar / Playfield / SideTrack / Dialogs / NewProjectWizard
src/rb/                  rbff 解析、rbffEncode 编码、blowfish、keys、package、packageWrite、
                         exportRb、projFile、cover、toEditor、random、validate
src/project.ts           ChartData / MNote / ProjectMeta、空谱面、克隆、默认 flyTime
src/geometry.ts          轨道几何常量、时间↔像素换算、全局缩放
src/grid.ts              网格与小节号（纯函数）
src/snap.ts              局部 BPM 吸附（纯函数）
src/bpmEdit.ts           BPM 事件增改删
src/slideEdit.ts         slide 节点追加/删除
src/selection.ts         选中态、chain 增删与重复检测
src/clipboard.ts         复制粘贴
src/placement.ts         放置参数与入场/随机互斥规则
src/reflectAuto.ts       Converter DetectSource 移植：自动匹配反射源并同步目标 fly
src/chainSelect.ts       chain 框选候选（矩形可以跨轨选，之后按同轨规则收拢）
src/chainPlan.ts         chain 同轨规则（随机收拢 / 非随机跨轨不合法）
src/boxSelect.ts         选择工具框选
src/notes.ts             池化可见性（长按 / slide 整段）
src/hitSound.ts          打击音事件：按时间合并、开启侧音 + 另一侧补音、1P/2P 互斥开关
src/util.ts              时间格式化、下载、输入框判断、clamp
docs/rb-notes.md         **RBFF 字段语义（voFlag / flags / chain / 贴图映射）实测结论**
PLAN.md                  功能清单与测试覆盖
```

## 约定

1. **每轮改动跑 `pnpm test`、`pnpm typecheck`，然后 commit**（提交信息写清改了什么）。
2. **纯逻辑必须放到可测试的模块里**，组件里只做组装。新增逻辑要配单测。
3. **不要凭空猜格式**：`docs/rb-notes.md` 里的结论都来自官方谱统计 / 探针 / 实机。
   若发现与文档冲突，先做探针再改代码，并同步更新文档。
4. **导出必须自洽**：写 `flags & 0x08` 就必须跟 12 字节 chain 块；写 `reflectNote[]` 就必须置 `0x20`；
   `position=0xFFFF` 表示随机轨；chain 的 `seg` = 链内序号，`time` = 下一颗 hit - 本颗 hit。
   **`voFlag=0`（直着下落，心形贴图）必须是固定轨道，不能随机；随机音符写 `voFlag=2`**
   （规则集中在 `src/placement.ts`，不要在组件里另写一套）。
   **上排（TOP）音符不能随机**：随机开启时点到上排也按固定轨创建（`voFlag=0`），
   选中音符 / 重新随机也会清掉上排的 `random`。
   **随机音符放置时先落在鼠标点击的轨道**（不要再用 `pickFreeLane` 自动选轨），只有点「重新随机」
   才用 `assignRandomLanes` 按空闲轨道重排；随机音符在「显示」里可用绿色虚线开关控制是否画圆环。
   **1P / 2P 共用同一个随机种子**：`assignRandomLanes` 按时间分组、按同序号配对，同时间的随机音符用
   `timeRng(seed, time, slot)` 得到同一个随机数（`pickLaneAcross` 同时看两侧占用），结果必须落在同一轨；
   不要把两侧改成顺序消费同一条 RNG 流。
   **chain 成员必须同轨**：随机音符可以入链（自动收拢到同一轨，导出仍是 0xFFFF），
   非随机音符跨轨不合法（`src/chainPlan.ts`）。
   **歌曲信息的 BpmMin / BpmMax 不可编辑**：统一用 `src/bpmEdit.ts` 的 `bpmRangeFromCharts` 从三难度谱面推导
   （没有音符的难度忽略；全部为空时退回全部 BPM 事件），导出时也强制覆盖 `info` 里的旧值；难度等级不限制范围，读取 `info` 原值，输入框带 1–15 的快捷下拉建议但可输入任意数字。
   **新建谱面是 4 步向导**：选择音频 → AB 预览 → 封面 → 歌曲信息，可上一步 / 下一步，取消不能破坏当前工程。预览窗口有可拖动进度条、普通播放 / AB 循环开关（当前位置在 A-B 内才循环；范围外或取消勾选按普通播放），AB 段范围用两个滑块或「将当前时间设为开始 / 结束点」按钮设置。完成后用 `src/audioEncode.ts` 的 `encodeAudioSet` 重编码 BGM 与 `pre`：优先 WebCodecs `AudioEncoder`（AAC-LC / 44.1kHz / 立体声 / 128kbps / mp42），失败才回退 ffmpeg.wasm（核心从 unpkg CDN 动态加载）；`pre` 的长度就是用户选的 AB 段，不再固定 10 秒。编辑菜单的「导入音乐」「设置预览时段」复用同一套预览/编码逻辑。`.rbproj` v3 保存 `pre.bin` 与 `preview`；有重新编码的 `pre` 时导出覆盖原包，否则沿用原包。
   **反射自动配对与双边放置**：`src/reflectAuto.ts` 的 `autoReflect` 移植 Converter 的 `DetectSource`：以目标当前 `fly` 为基准，按目标命中时刻的 BPM 搜索另一侧非上排 / 非长按 / 非 slide 的普通音符（窗口同 Converter 的 0.5 拍），取命中最晚的源；匹配后 `fly = 目标命中时间 - 源命中时间`。只重算非 Slide 目标，Slide 原有连线保留；VO 目标也参与（本仓库导入的谱面 VO 反射目标很多）。`placement.ts` 的 `mirrorNote` 把音符复制到另一侧；工具栏「同时放置 1P / 2P」只作用于音符 / 长按工具，长按拖动时两侧一起更新，Slide 不适用的规则不要改。
5. **客户端是判据**：编辑器渲染/导出的正确性以 REFLEX BEAT plus 客户端实机表现为准，
   不以格式文档的字面描述为准（格式文档在 voFlag 的「VO」描述上就是错的）。
6. **一次性补丁脚本不要入库**：`scripts/` 里那 150 个改源码的 `patch_*.py` 已经删掉，
   需要保留的分析脚本放 `tools/`，用相对路径，不要写死 `E:\...`。

## 已知坑

- **不要用 PowerShell 改源码**：本机 `pwsh` 是 Windows PowerShell 5.1，`Get-Content` 默认按 ANSI 读，
  中文注释会被写成乱码。改文件用编辑工具；批量处理用 Node/Python 脚本并显式 `encoding="utf-8"`。
- **Windows 文件占用**：dev server 在跑时，Vite 的文件监听会锁住 `src/`、`docs/`，此时
  `edit`/`write` 可能报 `ReplaceFileW EIO`。先停掉 dev server（或 kill 5199 端口进程）再改文件。
- **Vite 端口锁**：`pnpm dev` 若提示「Found another Vite dev process」，说明 5199 上还有残留进程，先 kill 再起。
- **文件名含空格/单引号**（如 `Everybody's Rich.rb`）时，PowerShell 里要用双引号包裹路径。
- **zip 条目要求**：条目必须 stored（不压缩）、长度 8 字节对齐、尾部 `[明文长度 u32][密文长度 u32]`（均大端），
  长度 = `(明文+7) & ~7`。任何一条不符合，客户端直接报「该曲包加密数据损坏」。
- **info plist 必须 UTF-8**：日文/中文曲名按 8 位截断会产生非法 UTF-8，客户端同样报「加密数据损坏」。
- **pnpm 12 校验 lockfile tarball URL**：本地配了 npm 镜像时，提交前检查 `pnpm-lock.yaml` 里不要出现
  `tarball: https://registry.npmmirror.com/...`；仓库 `.npmrc` 已固定 `registry=https://registry.npmjs.org/`，
  CI 使用 `pnpm install --frozen-lockfile` 会校验 tarball URL 与官方元数据是否一致。
- **真实样例测试**：`src/rb/blowfish.test.ts` 的真实条目测试依赖本地 `public/samples/test.rb`（已 gitignore）；
  文件缺失时会自动跳过，CI 里这条不运行，其余加解密测试仍会执行。
- **ffmpeg 兜底**：WebCodecs AAC 编码不可用时会动态加载 `@ffmpeg/ffmpeg` 与 unpkg 上的 `@ffmpeg/core@0.12.10`；测试时可在页面里临时覆盖 `AudioEncoder` 验证该路径，但要恢复全局变量。

## 播放与时间轴

- 客户端固定把音频起点后移 **1500ms**：谱面时间 0 = 音频 1500ms（`CLIENT_LEAD_MS`）。
- 渲染用「静态布局 + 6 个 `.scroll-y` 层 transform」的方式平移，**不要改成逐帧 React 渲染**（会掉到 20fps 以下）。
- 可视区池化：`noteVisible()` 判断音符是否落在窗口内（长按看 `longTime`，slide 看路径末端）；
  放大缩小时必须重算窗口并重新应用位移。
- 滚轮每次固定移动当前量化的一格：`Playfield` 调 `wheelScrollMs(bpmEvents, now, quant, deltaY)`，`App.scrollBy` 接收的是毫秒差（向下为更早）；Ctrl+滚轮只用于缩放。不要恢复成按像素 deltaY 滚动。
- 非文本控件不保留焦点：`isEditableTarget` 只把真正能输入文本的控件当可编辑，`input[type=range|checkbox|radio]`、`select`、按钮不会拦截空格；App 在指针抬起 / 键盘 focusin 后 blur 这些控件（select 延迟到 change 后再 blur，否则原生下拉会被立即关闭）；按钮不主动 blur，但空格同样优先走 App 的播放 / 暂停。
- 谱面延迟（`rb-editor.delay`）只是编辑器设置：移动音频与波形，不改谱面数据，也不写进导出。
- 暂停/停止会回到本次播放开始的位置（`playStartRef`），不要改成“停在当前位置”。
- 下落时间：分母是当前分音（下拉 3/4/6/8/16），分子 = 当前分母下的个数（`5/4` = 5 拍）；音符里只存 `fly`（ms）；
  换分母只按比例换算分子、不改时长；换算统一走 `src/placement.ts`（`fractionToMs` / `speedOfNote` / `beatsToFraction`），BPM 取 hit 时刻。
- 「下落速度」工具：按住音符拖动，每 40px 改 0.5 个当前分音下的分子（右/上增加，左/下减小，下限 0.5）；
  绿字标签只在工具激活时显示，不再有「显示下落速度」开关。拖动计算走 `speedDragSteps` / `speedNumAfterDrag`。
- Slide：点主轨生成 / 选中头，鼠标跟随黄色光带，再点追加拐点，右键确认；非创建状态右键 slide 节点删节点（含头），
  删头后下一个节点成为新头；右键普通音符照常删除；slide 创建强制固定轨道（不随机）。
- 判定线打击音：1P / 2P 最多只开一侧（可以全关）；开启侧在该时间有 note 就播 own，没有而另一侧有则播 supplement；
  同一时间的双押 / 多押合并成一个事件（`src/hitSound.ts` 的 `hitSoundEvents`），不要按 note 数量叠音。
- 音量：左侧「音量」音乐 / 打击音滑块控制 `musicGain` / `hitGain`（0–1），持久化到 `rb-editor.musicVol` / `rb-editor.hitVol`，
  只是编辑器设置、不写进谱面；拖动滑块要实时作用到正在播放的音量增益节点。
- 轨道排列：默认 classic（1P 为 TOP 0/1/2 + 主轨 0…6；2P 为主轨 0…6 + TOP 0/1/2）；「显示」里的
  `TOP 0123 TOP 456 TOP` 打开后每侧都是 TOP 0、主轨 0–3、TOP 1、主轨 4–6、TOP 2（`rb-editor.splitTop` 持久化，默认关）。
  `geometry.ts` 的 `laneCells(side, layout)` 是唯一顺序来源；表头、命中、音符坐标、框选/chain 必须传同一个 `laneLayout`，
  不要把 lane 坐标只算一次或用固定 TOP 区偏移。
- **BPM / 网格**：拖动 BPM 线时，`moveBpmWithNotes` 会把当前 BPM 段 `[当前 BPM, 下一条 BPM)` 内的 note 以及 slide 路径 / `slideTo` 一起平移相同毫秒差，保持相对量化位置；BPM 拖动不越过相邻 BPM 事件。`buildGrid` 每个 BPM 段从 0 拍重新划线，BPM 线一定是小节线；小节号连续编号。`snapTime` 的格点原点也要跟着当前 BPM 段的起点重置（`segmentOrigin`）。

## 提交与发布

- 主分支 `master`；构建产物 `dist/`、`*.tsbuildinfo` 不入库。
- CI（`.github/workflows/ci.yml`）跑 typecheck → test → build。
- Cloudflare Pages CD（`.github/workflows/deploy-cf-pages.yml`）：push `master` 后先 typecheck / test / build，再部署 `dist`；需要 secrets `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`，项目名取 `vars.CF_PAGES_PROJECT`（默认 `rb-editor`）。
- 需要实机验证时：`adb push <包> /sdcard/Documents/rb/test/`，然后在客户端「导入曲包 → 扫描应用导入目录」，
  日志用 `adb logcat -d | Select-String 'W ReflectBeat'` 看每个包的结果。
