# RB Editor 功能与测试总览

> 状态：✅ 已完成（除背景音乐制作 `bgm`、预览片段 `pre` 之外的功能全部实现）
> 测试：`pnpm test`（14 个文件 / 95 个用例）

---

## 1. 工程与文件

| 功能 | 状态 | 位置 |
| --- | --- | --- |
| 导入 `.rb`（ZIP → Blowfish → info/RBFF/bgm） | ✅ | `src/rb/package.ts` |
| 三难度独立编辑（Basic / Medium / Hard 各自一份谱面） | ✅ | `src/project.ts`、`src/App.tsx` |
| 保存 / 打开工程 `.rbproj`（谱面 + info + 音频 + 封面） | ✅ | `src/rb/projFile.ts` |
| 工程文件版本迁移（缺字段补默认值） | ✅ | `migrateProject()` |
| 导出 `.rb`（RBFF 编码 + 加密 + 复用原包条目重新打包） | ✅ | `src/rb/rbffEncode.ts`、`src/rb/exportRb.ts` |
| 导出前校验（音符/长按/slide/BPM/反射/chain），有 error 禁止导出 | ✅ | `src/rb/validate.ts` |
| 歌曲信息弹窗（13 个字段写回 `info`） | ✅ | `src/components/Dialogs.tsx` |
| 封面弹窗（选图 → 写 artwork/artwork2x） | ✅ | 同上 |
| 未保存标记 + 关页提示 | ✅ | `dirty` 状态 |
| 预览时段 `pre`、背景音乐编码 | ⛔ 按约定不做 | — |

## 2. 编辑

| 功能 | 状态 | 说明 |
| --- | --- | --- |
| 放置/拖动成 hold/右键删除 | ✅ | Playfield 鼠标工具 |
| 放置参数（飞行时间 / VO 方向 / 随机轨道） | ✅ | 新建音符写入 `fly` / `vo` / `voDir` / `random`；VO 音符 `position` 存方向、`voFlag=2`；随机轨避开被长按占用的轨道 |
| 量化吸附跟随局部 BPM | ✅ | `src/snap.ts` |
| BPM 事件新增 / 改值 / 删除 | ✅ | `src/bpmEdit.ts`，点已有 BPM 线弹窗（留空删除） |
| slide 多段编辑（连续追加节点 / 右键删节点） | ✅ | `src/slideEdit.ts` |
| chain 框选成链、右键拆链 | ✅ | — |
| 反射连线（跨侧、按时间定父级、预览跟手、右键删、悬停实线） | ✅ | — |
| 选中 / Shift 多选 / Delete 批量删除 | ✅ | `src/selection.ts` |
| 撤销 / 重做（按难度独立、拖动合并） | ✅ | `historyRef` |
| 复制 / 粘贴到播放头（连线和链一起复制） | ✅ | `src/clipboard.ts`，`Ctrl+C` / `Ctrl+V` |

## 3. 播放与视图

| 功能 | 状态 |
| --- | --- |
| WebAudio 播放（客户端固定 +1500ms 起点、DSP 校准时钟） | ✅ |
| 判定线打击音（含 slide 每个节点） | ✅ |
| 倍速 0.5x / A-B 循环 | ✅ |
| 谱面延迟（编辑器设置，不写进谱面） | ✅ |
| 缩放 25%–400% + 持久化 | ✅ |
| 滚轮滚动（方向/缩放换算/同步起播点） | ✅ |
| 播放条当前小节号 / 时间 / 进度 | ✅ |
| 网格（按 BPM 分段、段内独立细分） | ✅ |
| 可视区池化（长 hold 跨窗口不裁剪） | ✅ |

## 4. 外观

| 功能 | 状态 |
| --- | --- |
| 暗色 / 亮色主题 | ✅ |
| 反射连线直线/弧线、箭头开关 | ✅ |
| 音符悬停提示（侧/轨道/时间/属性） | ✅ |
| 小节线开关、判定线打击音开关 | ✅ |

## 5. 测试覆盖

| 文件 | 覆盖 |
| --- | --- |
| `src/grid.test.ts` / `grid.boundary.test.ts` | 网格分段、变速点、窗口裁剪、`barAt` |
| `src/snap.test.ts` | `bpmAt` / 步长 / 吸附 |
| `src/bpmEdit.test.ts` | BPM 增改删、容差、最近事件 |
| `src/slideEdit.test.ts` | slide 追加/删节点/退回音符/命中查找 |
| `src/selection.test.ts` | 选中切换、批量删除、chain 组清理 |
| `src/notes.test.ts` | 池化可见性（含超长 hold） |
| `src/rb/toEditor.test.ts` | 导入映射、反射目标、chain 分组、随机轨、v11 规则、slide 路径时间 |
| `src/rb/random.test.ts` | 随机轨分配、链跟随链头、整段占轨 |
| `src/rb/rbffEncode.test.ts` | 编码 → 解析往返 |
| `src/rb/blowfish.test.ts` | 加解密互逆 + 真实条目字节一致 |
| `src/rb/validate.test.ts` | 导出前校验规则 |
| `src/rb/projFile.test.ts` | 工程版本迁移 |
| `src/clipboard.test.ts` | 复制/粘贴：基准时间、轨道平移、slide 路径、连线/链重映射 |
