# RB Editor（界面草稿）

Reflec Beat plus 谱面编辑器，React + Vite + TypeScript。

**当前阶段：只有界面**，没有谱面数据结构、音频播放、拖拽编辑、导入导出逻辑。
用来先确认布局和交互形式。

```bash
pnpm install
pnpm dev      # http://localhost:5199
pnpm build
```

## 目录

```
src/
  App.tsx                 顶栏 / 工具栏 / 轨道区 / 状态栏 / 弹窗挂载
  geometry.ts             轨道几何常量、时间↔像素换算
  mock.ts                 样例音符（红蓝各 10 个、反射配对、chain、BPM 变化）
  components/
    MenuBar.tsx           文件 / 编辑菜单、播放位置显示
    Toolbar.tsx           量化、放置类型、随机轨道、飞行时间、VO
    Playfield.tsx         小节线、网格、中央小节号与 BPM 标记、判定线、反射虚线
    SideTrack.tsx         单侧 11 轨（TOP 2/1/0 + 6–0）与音符绘制
    Dialogs.tsx           歌曲信息 / 封面裁剪 / 预览时段 / 导出
  styles.css
public/assets/            游戏素材（RBPoor + Colette）
shots/                    截图（开发用，已 gitignore）
```

## 素材

- `public/assets/*.png`、`public/assets/colette/*.png`：来自 RBPoor 的 long / slide / judgeline / topslot 与 Colette 的 ti_bg、光环
- `public/assets/parts/*.png`：从 `gm_parts1@2x.png` 切出的单色音符（红 / 蓝 / 上排 / VO / 反射目标 / 金环 / slide 箭头）

蓝色音符不是滤镜，是图谱里真实的蓝色 sprite。

## 交互约定（已确认）

- **量化**：2 / 3 / 4 / 6 / 8 / 12 / 16 / 24 / 32 / 64 / 128 分音（显示为 1/2 … 1/128），网格随之变化。
- **音符工具**：点一下 = 单音符，按住向下拖 = 长按（工具栏不再单独提供「长按」）。
- **slide 工具**：只能拖出 slide，从起点拖到终点。
- **BPM 工具**：点一下轨道弹小输入框填新 BPM。
- **BPM 显示**：每个 BPM 事件是一条横贯轨道的黄线，左端写数值；工程默认在开头有一条 BPM 线。
- **随机轨道**：勾选后仍然可以点轨道，音符显示为半透明闪烁（表示导出时 `position = 0xFFFF`）；
  工具栏「重新随机」重新分配这些音符的落点。
- **反射**：工具栏「放置 → 反射目标」或「编辑 → 设置反射目标」进入配对模式；
  点源音符、再点目标音符完成配对；右键移除该音符的目标，不处理父级。
- **贴图语义**：上排（TOP）轨道只能是绿色音符；外黄圈的红/蓝音符 = 反射目标（Just Reflec，放在普通轨道）；
  金色放射光环 = 同侧同时押（会闪，只和同一侧配对）。
- **isTop 只看位置**：音符放在绿色 TOP 轨上就是 `isTop = 1`，放在普通轨道就是 `0`，导出时不做任何转换。
- **slide 画法**：金色光带（粗细和音符同宽、两端圆角）+ 沿线箭头音符 + 末端半圆盖；
  箭头按 lane 等分、落在轨道中心，只分左右朝向不旋转；半圆盖随路径旋转。
- **中间栏**：留给音频波形，当前是占位图形。
- **导出加密**：默认 Konami 两把 key；自定义 = 任意字符串 → MD5 → 64 位 key。

## 还没做

- 谱面数据模型、撤销重做、工程文件（JSON）读写
- 点击放置 / 右键删除 / 长按拖拽生成 long 与 slide
- WebAudio 播放、判定线发声、试听
- 反射配对交互、chain 编辑
- `.rb` 打包导出（加密、info、图片、音频）

## 说明

`?dialog=export|cover|song|preview` 可以直接打开对应弹窗，方便截图。


## 已实现（导入 + 播放）

- **导入 .rb**：文件 → 导入 .rb 谱面（也可用 ?rb=/samples/xxx.rb 直接载入）。ZIP → Blowfish 解密 → 解析 info / RBFF / bgm，自动识别 K1/K2。
- **谱面解析**：44 字节头 + 变长音符记录 + BPM 事件 + slide 表；position = 0xFFFF 的音符在编辑器里先给一个预览轨道。
- **难度切换**：右上角 tab 直接切 Basic / Medium / Hard，三份谱面各自独立。
- **播放**：WebAudio 播放 bgm，判定线固定、谱面滚动；空格播放/暂停，底部播放条可拖动跳转。
- **波形**：中间列显示解码后的真实波形，和时间轴同一坐标。
- **chain 框选**：chain 工具下单轨纵向框选 → 成链（红/蓝/绿直线）；右键拆链。

## 开发用

`ash
pnpm dev
# 浏览器打开 http://localhost:5199/?rb=/samples/test2.rb 可直接载入示例谱面
`
