# RB Editor 功能与测试总览

> 状态：✅ 已完成（新建谱面向导、背景音乐 / 预览 `pre` 重编码；自定义加密 key 按约定不做）
> 测试：`pnpm test` —— 23 个文件 / 214 个用例

---

## 1. 工程与文件

| 功能 | 状态 | 位置 |
| --- | --- | --- |
| 导入 `.rb`（ZIP → Blowfish → info/RBFF/bgm） | ✅ | `src/rb/package.ts` |
| 三难度独立编辑（Basic / Medium / Hard 各自一份谱面） | ✅ | `src/project.ts`、`src/App.tsx` |
| 保存 / 打开工程 `.rbproj`（谱面 + info + 音频 + 封面 + 原包条目 + `pre` / AB 预览范围） | ✅ | `src/rb/projFile.ts`（v3） |
| 工程文件版本迁移（旧版本缺字段补默认值） | ✅ | `migrateProject()` |
| 导出 `.rb`（RBFF 编码 + 加密 + 复用原包条目重新打包） | ✅ | `src/rb/rbffEncode.ts`、`src/rb/exportRb.ts` |
| 打开工程后也能导出（原包条目存在工程里，bgm 用音频重新加密） | ✅ | `App.tsx`、`projFile.ts` |
| 导出前校验（音符/长按/slide/BPM/反射/chain/重复入链/上排限制），有 error 禁止导出 | ✅ | `src/rb/validate.ts` |
| 歌曲信息弹窗（13 个字段写回 `info`） | ✅ | 三栏布局：ID + 最低/最高 BPM、曲名三件套、作者三件套、三难度各一行；BPM 由谱面推导且只读；难度是可直接输入任意数字的输入框（1–15 仅作快捷下拉建议）；读取 info 时读到多少算多少，不再限制范围；Basic 绿 / Medium 黄 / Hard 红；去掉多余说明（`src/components/Dialogs.tsx`） |
| 封面弹窗（选图 → 居中方形预览；导出时自动裁成 512 / 1024） | ✅ | 去掉副标题 / 提示 / 底部说明；预览图不再溢出虚线框（`Dialogs.tsx`、`src/rb/cover.ts`） |
| 新建谱面向导（音频 → AB 预览 → 封面 → 歌曲信息，上一步 / 下一步） | ✅ | `src/components/NewProjectWizard.tsx`；选择音频后自动进入预览段；封面 / 歌曲信息复用 `Dialogs.tsx` 的组件 |
| AB 预览段编辑（进度拖动、普通播放 / AB 循环开关、拖动开始 / 结束滑块、将当前时间设为 A / B） | ✅ | `PreviewRangeEditor` / `PreviewDialog`（`Dialogs.tsx`） |
| 音频重编码（WebCodecs `AudioEncoder`，失败回退 ffmpeg.wasm） | ✅ | `src/audioEncode.ts`；AAC-LC / 44.1kHz / 立体声 / 128kbps / mp42；BGM 与 `pre` 分别编码，`pre` 长度 = 用户所选 AB 段 |
| 编辑菜单：导入音乐 / 设置预览时段 | ✅ | `App.tsx`；向导完成后可单独重新选择音频或修改预览段 |
| 未保存标记 + 关页提示 + 新建/导入/打开前确认 | ✅ | `dirty`、`confirmDiscard()` |
| 自定义加密 key | ⛔ 按约定不做 | — |

## 2. 编辑

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| 放置/拖动成 hold/右键删除 | ✅ | Playfield 鼠标工具 |
| 放置参数（下落时间分子 + 分音 / 入场 / 随机轨道） | ✅ | 下落时间 = 分子 + 分母下拉（3/4/6/8/16），默认 5/4 = 5 拍；换分母只按比例换算分子、不改变音符时长；选中音符时显示当前分音下的分子，多个值显示「多值」；改分子按各音符所在 BPM 重写 `fly`（ms）；勾选「直着下落（VO）」= `voFlag=0`（心形，固定轨）、不勾选 = `voFlag=2`（圆，可随机），互斥；**默认不勾选（普通入场，`voFlag=2`）**；**随机音符先落在鼠标点击的轨道**，点「重新随机」才按空闲轨道重排；**上排（TOP）固定轨**：随机开启时点到 TOP 也按定轨创建且 `voFlag=0`（`src/placement.ts`） |
| 已选音符批量改 VO / 随机 | ✅ | 工具栏开关同时作用到选中音符；上排音符不会被改成随机 |
| 同时放置 1P / 2P | ✅ | 工具栏「同时放置 1P / 2P」；音符 / 长按工具生成时复制到另一侧同轨同时间，长按拖动两侧同步更新；Slide 不适用（`mirrorNote`） |
| 下落速度工具（拖动改速度） | ✅ | 按住音符拖动，每 40px 改 0.5 个当前分音下的分子；向右 / 上拖增加，向左 / 下拖减小；下限 0.5；绿字标签仅在该工具激活时显示（`src/placement.ts` 的 `speedDragSteps` / `speedNumAfterDrag`） |
| 重新随机（1P/2P 共用 seed） | ✅ | 按时间分组、同序号配对；同一时间的随机单音符 / 随机链头会落在同一轨道（`src/rb/random.ts` 的 `timeRng` / `pickLaneAcross`）；链、长按、slide 整段占轨规则保留 |
| 随机音符显示 | ✅ | 细、半透明的绿色虚线圆环（常亮），可在「显示」里用「用绿色虚线表示随机音符」开关；长按头 / slide 头同样显示；slide 头现在也带双压/随机/选中样式 |
| 量化吸附跟随局部 BPM | ✅ | `src/snap.ts`，每个 BPM 段的格点原点都重置到该 BPM 线 |
| BPM 事件新增 / 改值 / 删除 / 拖动对齐网格 | ✅ | `src/bpmEdit.ts`；点空白新增、拖动已有线改时间（不越过相邻事件，导出/重新导入后保留原点）、右键删线；拖动 BPM 线时同段 note 与 slide 路径一起平移，导出校验至少一条 |
| 量化网格 / 小节线随 BPM 重置 | ✅ | 每个 BPM 变化点都按 0 拍重新起算量化线，并作为新的小节线；小节号连续编号（`src/grid.ts`） |
| slide 多段编辑（点击生成头 / 追加拐点 / 右键确认 / 右键删节点或头 / 固定轨道） | ✅ | `src/slideEdit.ts`；创建时黄色光带跟随鼠标；删头后下一个节点成为新头；非创建状态右键 slide 节点删节点/头，右键普通音符照常删除 |
| chain 框选成链（必须同轨）、右键拆链、重框时从旧链摘除 | ✅ | `src/chainPlan.ts`、`src/chainSelect.ts`；随机音符会立即收拢到同一轨且保持随机，非随机跨轨判不合法；重框时从旧链摘除 |
| 反射连线（跨侧、按时间定父级、预览跟手、右键删、悬停实线） | ✅ | — |
| 自动配对反射目标 | ✅ | 工具栏「自动配对反射」；移植 Converter `DetectSource`：以目标当前 `fly` 搜索另一侧非 top / 长按 / slide 的普通音符，匹配后目标 `fly = 目标命中时间 - 源命中时间`；只重算非 Slide 目标，Slide 原有连线保留；VO 目标也参与；可撤销（`src/reflectAuto.ts`） |
| 选择工具：框选（跨轨道/跨侧、Shift 追加）、Ctrl+A 全选、单击选择/清空 | ✅ | `src/components/Playfield.tsx`、`src/boxSelect.ts` |
| 选中 / Shift 多选 / Delete 批量删除 | ✅ | `src/selection.ts` |
| 撤销 / 重做（按难度独立、拖动合并） | ✅ | `historyRef` |
| 复制 / 粘贴到播放头（连线和链一起复制；快捷键 Ctrl+C / Ctrl+V） | ✅ | `src/clipboard.ts` |

## 3. 播放与视图

| 功能 | 状态 |
| --- | --- |
| WebAudio 播放（客户端固定 +1500ms 起点、DSP 校准时钟） | ✅ |
| 判定线打击音（含 slide 每个节点） | ✅ | 1P / 2P 标题栏静音按钮互斥（最多开一侧，可全关）；开启侧音符用 own 音，另一侧在开启侧无 note 的时间补音；同一时间双押/多押合并成一次，避免叠音变响（`src/hitSound.ts`） |
| 倍速 0.5x | ✅ |
| 音乐 / 打击音音量（左侧工具栏滑块，0–100%，持久化） | ✅ |
| 暂停 / 停止回到本次起播位置 | ✅ |
| 滑块 / 选择框 / 下拉框不保留焦点（空格始终播放 / 暂停） | ✅ | `isEditableTarget` 只认文本输入；`isNonTextControl` 控件指针抬起或失焦事件后 blur，select 在选择后 blur |
| 谱面延迟（编辑器设置，不写进谱面） | ✅ |
| 缩放 25%–400% + 持久化 | ✅ |
| 滚轮每次移动当前量化的一格（Ctrl+滚轮缩放，同步起播点）与方向键微调（±200ms / Shift ±1000ms） | ✅ |
| 播放条当前小节号 / 时间 / 进度 | ✅ |
| 网格（按 BPM 分段、段内独立细分） | ✅ |
| 可视区池化（长 hold / 多段 slide 跨窗口不裁剪） | ✅ |
| 全局快捷键（输入框内不触发；Ctrl+Shift+O 打开工程） | ✅ |

## 4. 外观

| 功能 | 状态 |
| --- | --- |
| 暗色主题（固定） | ✅ |
| 反射连线固定为弧线 + 箭头 | ✅ |
| 音符悬停提示（侧/轨道/时间/属性） | ✅ |
| 下落速度绿字 / 用绿色虚线表示随机音符（音符中间绿字黑描边，只显示当前分音下的分子） | ✅ |
| 双压（sim）金色光环 | ✅ | 常亮，不再闪烁 |
| 所有闪烁特效 | ✅ | 已全部去掉，相关元素常亮 |
| 小节线开关、绿色虚线随机音符开关、TOP 0123 TOP 456 TOP 排列开关 | ✅ |
| 轨道顺序 | ✅ | 默认：1P 为 TOP 0/1/2 + 主轨 0…6，2P 为主轨 0…6 + TOP 0/1/2；显示选项「TOP 0123 TOP 456 TOP」打开后每侧都是 TOP 0、主轨 0–3、TOP 1、主轨 4–6、TOP 2；排列会持久化到 localStorage，表头/音符/命中/框选/chain 同步 |
| 顶栏 / 菜单 | ✅ | 左上角红色 note 图标（无文字）、Github 链接（项目仓库）、难度选择始终靠右；顶栏菜单和下拉菜单项都带图标；页面标题 `RB谱面编辑器`，favicon 为红色 note |

## 5. 测试覆盖

| 文件 | 覆盖 |
| --- | --- |
| `src/grid.test.ts` / `grid.boundary.test.ts` | 网格分段、变速点重置量化与小节线、窗口裁剪、`barAt` |
| `src/snap.test.ts` | `bpmAt` / 步长 / 吸附 / 非 0 起点及变速后的格点原点 / 滚轮一格步长 |
| `src/bpmEdit.test.ts` | BPM 增改删、容差、最近事件、拖动 BPM 时同段 note / slide 平移、从谱面推导 BPM 范围 |
| `src/slideEdit.test.ts` | slide 追加/删节点/删头后晋升/退回音符/随机清除/命中查找 |
| `src/selection.test.ts` | 选中切换、批量删除、chain 增删与重复检测 |
| `src/notes.test.ts` | 池化可见性（超长 hold、多段 slide）、打击音原始事件（含 slide 节点与所属侧） |
| `src/hitSound.test.ts` | 打击音合并 / 补音 / 1P-2P 互斥开关 |
| `src/clipboard.test.ts` | 复制/粘贴：基准时间、轨道平移与夹紧（含 slide 尾部、上排） |
| `src/placement.test.ts` | 入场/随机互斥：随机 ⇒ voFlag 2，直着下落 ⇒ 固定轨；上排不能随机；双边镜像 |
| `src/reflectAuto.test.ts` | 自动配对反射源：最晚源、窗口边界、过滤 top / 长按 / slide / 同侧、chain 继承、Slide 连线保留 |
| `src/chainSelect.test.ts` | chain 框选：跨轨道、零宽拖拽、时间范围、同侧/同排过滤、TOP 0123 TOP 456 TOP 排列 |
| `src/chainPlan.test.ts` | chain 同轨规则：随机收拢、非随机跨轨不合法、排序 |
| `src/boxSelect.test.ts` | 选择工具框选：跨轨道/跨侧、时间范围、上排、排序、TOP 0123 TOP 456 TOP 排列 |
| `src/audioEncode.test.ts` | 默认 AB 预览范围、M4A ftyp 品牌归一化 |
| `src/util.test.ts` | 文本输入 / 非文本控件的快捷键判断与失焦分类 |
| `src/rb/toEditor.test.ts` | 导入映射、反射目标、chain 分组、随机轨、v11 规则、slide 路径时间、往返（固定轨 / fly / 原始字段） |
| `src/rb/random.test.ts` | 1P/2P 同时间同轨、按时间配对、链跟随/整段占轨、同种子稳定 |
| `src/rb/rbffEncode.test.ts` | 编码 → 解析往返、chain seg/time、fromNote、sameTimeReflects、额外 flags |
| `src/rb/exportRb.test.ts` | 导出条目集合、note_* 重新生成、bgm 复用/补写、重新编码的 pre 覆盖原包、endTime、info BPM 范围 |
| `src/rb/blowfish.test.ts` | 加解密互逆 + 真实条目字节一致 |
| `src/rb/validate.test.ts` | 导出前校验规则（含重复入链、跨侧、上排限制、长按重叠） |
| `src/rb/projFile.test.ts` | 工程版本迁移、打包/读取（含 base 条目、key、`pre` / 预览范围） |

## 6. 已知限制

- 客户端只认两把官方 key，导出沿用导入时识别到的 key；`SPEC.md` 里的“自定义 key”未实现。
- WebCodecs AAC 编码不可用时，导出 / 导入音乐需要联网加载 ffmpeg.wasm（来自 unpkg CDN）。
- 新建谱面不会自动生成 `title_*` / `artist_*` 图片条目；导出时若原包也没有，这些条目会缺失并提示 warn。
- 3D 渲染/判定效果仍以客户端实机为准，编辑器只保证数据与时间轴正确。
