# RB Editor

REFLEX BEAT plus（rbplus）谱面编辑器。React 19 + TypeScript + Vite，纯前端，WebAudio 播放。

在线使用：[https://rb-editor.pages.dev/](https://rb-editor.pages.dev/)

## 快速开始

```bash
pnpm install
pnpm dev        # http://localhost:5199
pnpm test       # vitest（23 文件 / 214 用例）
pnpm typecheck  # tsc --noEmit
pnpm build      # tsc -b && vite build（产物 dist/ 不入库）
```

开发时可以用 `?rb=/samples/xxx.rb` 直接加载 `public/samples` 里的谱面；`?dialog=song|cover|export|new`
可以直接打开对应弹窗。

## 功能

- **导入 `.rb`**：ZIP → Blowfish 解密 → info / RBFF / bgm，自动识别 K1/K2；三难度各自独立。
- **编辑**：音符 / 长按 / slide / BPM 变化 / 反射配对 / chain；选择工具框选（Ctrl+A 全选）、
  多选、复制粘贴（Ctrl+C / Ctrl+V）、撤销重做。下落时间用「分子 + 分母下拉（3/4/6/8/16）」设置（默认 5/4 = 5 拍）；
  选中音符时显示当前分音下的分子（多个值显示「多值」），改分子会同步到选中音符，换分音只换算分子、不改变时长；
  新增「下落速度」工具：工具激活时音符中间用绿字显示当前分音下的分子；按住音符拖动可改速度（每 40px 改 0.5，右/上增加、左/下减小）。
  入场分两种：直着下落（`voFlag=0`，心形贴图，固定轨道）和普通入场（`voFlag=2`，圆贴图，可随机）；默认是普通入场（VO 开关默认关）；
  上排（TOP）音符始终是固定轨道，随机音符用绿色虚线圆环（细、半透明、常亮）显示，可在「显示」里关闭；
  「显示」里的 **TOP 0123 TOP 456 TOP** 选项可把每侧轨道排列切换成 `TOP 0 1 2 3 TOP 4 5 6 TOP`（默认关闭，刷新后保持）。
  随机音符放置时先落在鼠标点击的轨道上，点「重新随机」后才重新分配；1P / 2P 共用同一个随机种子，
  同一时间下的随机结果保持一致。
  工具栏「同时放置 1P / 2P」打开后，音符 / 长按工具会在两侧同一轨道、同一时间各放一颗（长按拖动两侧同步）。
  「自动配对反射」按 Converter 的 `DetectSource` 逻辑重算当前难度的反射源：以目标当前下落时间搜索另一侧普通音符，匹配后目标下落时间改为与源的命中时间差；只重算非 Slide 目标，Slide 原有连线保留，VO 目标也参与，可撤销。
  BPM 工具：上下拖动 BPM 线改变起点时，该 BPM 段（到下一条 BPM 之前）的 note 与 slide 节点一起平移，保持相对量化位置；每个 BPM 变化点重置量化线并成为新的小节线（小节号连续）。
  滚轮每次滚动固定移动当前量化的一格；Ctrl+滚轮缩放。
  点击滑块、选择框、下拉框等控件后会立即失焦；全局快捷键只让文本输入框拦截，空格始终用于播放 / 暂停。
- **新建谱面向导**：选择任意音频文件 → 设置 AB 预览段（可拖动进度、普通播放 / AB 循环开关、拖动开始 / 结束滑块、将当前播放时间设为开始点 / 结束点）→ 选择封面 → 填写歌曲信息（可上一步 / 下一步）；完成后用 WebCodecs 将 BGM 与 `pre` 重编码为 AAC-LC / 44.1kHz / 立体声 / 128kbps，浏览器不支持时自动回退到 ffmpeg.wasm。
- **编辑菜单**：歌曲信息、设置封面、导入音乐、设置预览时段；向导结束后仍可单独重新导入音乐或重设 AB 预览段。
- **播放**：客户端固定 +1500ms 起播、判定线打击音（1P / 2P 只能开启一侧或全关；播放开启侧的音 + 另一侧空位的补音，同时间双押 / 多押合并成一次）、倍速、谱面延迟、音乐 / 打击音音量、波形与频谱着色；暂停会回到本次起播位置。
- **歌曲信息**：三栏布局；曲名 / 曲名读音 / 曲名罗马字、作者三件套各自成列；最低 / 最高 BPM 由谱面自动推导且只读；三个难度直接输入任意数字（1–15 是快捷下拉建议）；读取 `info` 时读到多少算多少，不再限制范围；Basic 绿、Medium 黄、Hard 红。
- **工程**：`.rbproj`（谱面 + info + 音频 + 封面 + 原包图片条目 + AB 预览范围 / `pre`），保存后可继续导出 `.rb`。
- **导出**：重新生成 `info` / `note_*` / `artwork*`，没有原包条目时写入重新编码的 `bgm` / `pre`，
  其余条目（`title_*`、`artist_*`）原样复制；封面自动裁成 512 / 1024 两张 PNG。

## 目录

```
src/App.tsx            顶栏/工具栏/场地组装，播放时钟、撤销栈、三难度、导入导出
src/components/        MenuBar / Toolbar / Playfield / SideTrack / Dialogs
src/rb/                rbff 解析、rbffEncode 编码、blowfish、keys、package、exportRb、projFile、cover
src/project.ts         ChartData / MNote / ProjectMeta 等类型（空谱面、克隆、默认下落拍数）
src/geometry.ts        轨道几何（含显示排列）与时间↔像素换算
src/grid.ts            网格与小节号（纯函数）
src/snap.ts            局部 BPM 吸附（纯函数）
src/bpmEdit.ts         BPM 事件增改删
src/slideEdit.ts       slide 节点追加/删除
src/selection.ts       选中态、chain 增删
src/clipboard.ts       复制粘贴
src/notes.ts           池化可见性（长按 / slide 整段判断）
src/hitSound.ts        打击音事件：按时间合并、开启侧音 + 另一侧补音、1P/2P 互斥开关
src/util.ts            时间格式化、下载、输入框判断等小工具
docs/rb-notes.md       RBFF 字段语义（voFlag / flags / chain / 贴图映射）实测结论
PLAN.md                功能清单与测试覆盖
```

## 部署到 Cloudflare Pages

在线站点：[https://rb-editor.pages.dev/](https://rb-editor.pages.dev/)

`master` 推送后由 [`.github/workflows/deploy-cf-pages.yml`](.github/workflows/deploy-cf-pages.yml) 自动跑 typecheck / test / build，并用 `pnpm dlx wrangler@4 pages deploy` 把 `dist` 部署到 Cloudflare Pages；也可以在 Actions 页面手动运行 **Deploy Cloudflare Pages**。

首次配置：

1. 在 Cloudflare Pages 创建一个 Direct Upload 项目，名称默认用 `rb-editor`（如用其他名称，在 GitHub 仓库的 Variables 中设置 `CF_PAGES_PROJECT`；Production branch 设为 `master`）。
2. 在 GitHub 仓库的 **Settings → Secrets and variables → Actions** 添加：
   - `CLOUDFLARE_API_TOKEN`：API Token，权限至少包含 **Account → Cloudflare Pages → Edit**；
   - `CLOUDFLARE_ACCOUNT_ID`：Cloudflare 账户 ID。
3. 推送 `master` 或在 Actions 里手动触发即可；构建验证失败时不会部署。

也可以先用 Wrangler 建项目：

```powershell
pnpm dlx wrangler pages project create rb-editor --production-branch master
```

## 许可协议

本项目采用 **GNU General Public License v3.0 or later（GPL-3.0-or-later）** 协议，详见 [LICENSE](LICENSE)。

## 还没做（按约定不做）

- 自定义加密 key（客户端只认官方两把 key，导出沿用导入时识别到的那把）。
- 新建谱面时不会自动生成 `title_*` / `artist_*` 图片条目；原包没有这些条目时导出会给出 warn。
- 浏览器不支持 WebCodecs AAC 编码时需要联网加载 ffmpeg.wasm 兜底。

## 约定

- 纯逻辑放在可测试的模块里，组件只做组装；新增逻辑配单测。
- 不要凭空猜格式：`docs/rb-notes.md` 的结论都来自官方谱统计 / 探针 / 实机。
- 客户端是判据：渲染与导出的正确性以实机表现为准，不以格式文档的字面描述为准。
- 导出必须自洽：`flags & 0x08` 必须跟 12 字节 chain 块；`reflectNote[]` 必须置 `0x20`；
  `position = 0xFFFF` 表示随机轨；chain 的 `seg` / `time` 由链内顺序和相邻时间差推导。
