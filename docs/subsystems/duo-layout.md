# 界面布局（iPhone Duo）

依据 Apple Human Interface Guidelines 的 [Designing for iPhone Duo](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo)，
把「尺寸类、纵向控件、保留区域、分屏外缘」落成可复用的布局层。这一页只描述**当前代码的实际行为**。

## 责任边界

- 只做「当前可用空间 → 布局决策」的推导，以及控件位置与内容让位。
- 不读设备型号、平台判断或窗口 API；原生壳若知道折叠/分屏状态，通过 `data-duo-*` 告知 Web 层。
- 不负责颜色、字体、动效与业务状态；这些仍由 `styles/ios.css` 与各功能目录维护。
- Android TV 版（`src/tv/`）不使用这一层，它有自己的焦点与遥控器布局。

## 事实来源

| 主题 | 文件 |
| --- | --- |
| 姿态与尺寸类推导、栅格约定 | `src/shared/ui/duo/layout.ts` |
| 尺寸观察与 `data-duo-*`、CSS 变量写入 | `src/shared/ui/duo/useDuoLayout.ts` |
| 纵向控件栏构件 | `src/shared/ui/duo/DuoRail.tsx` |
| 控件栏容量与溢出规划 | `src/shared/ui/duo/rail.ts` |
| 编排视图模型 | `src/shared/ui/duo/arrangement.ts` |
| 编排视图容器 | `src/shared/ui/duo/ArrangementView.tsx` |
| 容器尺寸类 | `src/shared/ui/duo/container.ts` |
| 样式规则 | `src/styles/duo.css`（由 `src/index.css` 引入） |
| 装配点 | `src/app/App.tsx` 的 `AppBody` |

## 运行时路径

`AppBody` 用 `mainRef` 观察主内容区尺寸 → `useDuoLayout` 计算 `DuoLayout` → 写回
宿主元素的 `data-duo-axis`、`data-duo-width-class`、`data-duo-pose`、`data-duo-folded`、
`data-duo-controls-edge` 与 `--duo-rail`、`--duo-fold`、`--duo-content-inset` 三个变量，
再把只跟姿态有关的状态写到 `<html data-duo-out-*>`（弹层是传送门，不在宿主子树内）。
`AppBody` 依据 `axis` 选择底栏 `TabBar` 或侧边 `DuoRail`，样式层依据属性让内容与弹层避让。

## 原生壳接口

| 方向 | 属性 | 取值 | 说明 |
| --- | --- | --- | --- |
| 原生 → Web | `<html data-duo-folded>` | `true` / `false` | 部分折叠，中央折痕为保留区域 |
| 原生 → Web | `<html data-duo-split>` | `true` / `false` | 本窗口是 Split View 的一半 |
| 原生 → Web | `<html data-duo-edge>` | `leading` / `trailing` | 分屏时本窗口贴哪条外缘 |
| 原生 → Web | `<html data-duo-camera>` | `true` / `false` | 内屏摄像头已启用，顶部要让出保留区域 |
| Web → 样式 | 宿主 `data-duo-*`、`<html data-duo-out-*>` | 推导结果 | 输入与输出用不同属性名，避免互相覆盖 |

原生壳改输入属性后由 `MutationObserver` 立即重算，不必等窗口尺寸变化；未提供输入时按「独占、未折叠」处理。

## 判定规则

| 输入 | 决策 |
| --- | --- |
| 可用宽度 ≥ 700 | 常规宽度（内屏量级），否则紧凑宽度（外屏量级） |
| 宽 / 高 ≥ 1.15 | 控件走纵向（外屏、内屏横屏） |
| 宽 / 高 < 1.15 | 控件走横向底栏（内屏竖屏、传统 iPhone 竖屏） |
| `split` = true | 忽略宽高比，控件走纵向并贴本窗口的外缘 |
| `folded` = true | 中央保留区域两侧各让 24px，内容不跨折痕 |
| `edge` = leading | 分屏左半屏，控件在左；否则在右 |
| `camera` = true | 顶部让出 28px 摄像头保留区域（`cameraInset`），控件栏同步下移 |

阈值是近似值，不是 Apple 公布的数值：HIG 只要求用尺寸类与安全区、避免固定宽度和设备特定依赖，
具体分界由本项目按可复现的方式选定，集中在 `DUO_METRICS`。

移动壳与桌面壳的「宽 / 紧凑」判定已统一到 `DUO_METRICS.regularWidthMin`（700）。桌面壳原先
自己用 `clientWidth > 640` 判断，现在改成读布局层的 `widthClass`；`AppBody` 里重复的
`ResizeObserver`（同时算 `wide` 与短横屏）也已删除，统一由 `useDuoLayout` 提供。

## 编排视图

`resolveArrangement`（`src/shared/ui/duo/arrangement.ts`）决定形态，`ArrangementView`
（`src/shared/ui/duo/ArrangementView.tsx`）只负责摆位；导航仍在容器外面（tab 栏、控件栏、页面栈）。

| 条件 | 形态 |
| --- | --- |
| 没有 secondary | `single`，primary 占满 |
| 紧凑宽度，或高度 < 480（手机横屏） | `stack`，secondary 覆盖 primary，等同原来的整屏页面栈 |
| 常规宽度且宽 ≥ 高 | `split-horizontal`，primary 占 36% |
| 常规宽度且高 > 宽 | `split-vertical`，primary 占 36% |
| 折叠姿态 | 两栏各占一半，中间留 2 × 折痕留白（48px） |
| 层叠关系（内容 + 浮层） | 未折叠时 `overlay`：secondary 铺满，primary 占 38% 高度浮在底部；折叠时按 HIG 退化为并排 |

装配点在两个壳里，共用同一份判断 `resolveStackArrangement`（`src/app/shell/stackArrangement.ts`）：
`ArrangementView` 包住主栏与页面栈。分栏时：

- 栈里至少两级 → 主栏显示**上一级列表**（`stack[length-2]`），页面栈只渲染顶层详情，
  即 HIG 的 Mail 式「列表 + 详情」；
- 栈里只有一级 → 主栏显示当前标签页；
- 只有 `post`、`user` 两类详情页会并排，`feed` 播放页始终整屏覆盖，白名单是同文件的
  `SPLIT_DETAIL_KINDS`。

## 栅格

HIG 要求网格优先用偶数栅格，折叠后内容才能均分到两侧。CSS 的 `auto-fill` 无法保证列数为偶数，
所以统一用 `MediaGrid`（`src/shared/ui/cards.tsx`）：测量网格自身宽度，用 `duoGridColumns`
（`src/shared/ui/duo/layout.ts`）求出列数，再写内联 `grid-template-columns` 与 `data-duo-columns`。
`Masonry`、`Profile`、`Posts` 都走同一个构件，页面不再自己拼 `.ios-media-grid`。

非媒体网格（专题卡片等）用 `useMeasuredColumns`（`src/shared/ui/duo/container.ts`）：它返回回调 ref
与列数，按容器宽度算偶数列，并用回调 ref 解决「网格在数据到位后才挂载」的情况。
页面里不要再用 `md:grid-cols-3` 这类断点决定内容列数——断点看的是窗口，分栏后会给错列数。

奇数时不是一味减一列：

- 「多一列」只在每列仍不小于最小列宽时采用；
- 「少一列」只在列宽不超过最小列宽 1.5 倍时采用；
- 两者都不满足就保留奇数，避免卡片被放大或挤小。

宽卡模式最小列宽 164、间距 18（紧凑 148 / 14），最多 8 列：

| 网格宽度 | 列数 | 卡片宽 |
| --- | --- | --- |
| 430 | 2 | ≈206 |
| 640 | 3（保留奇数） | ≈201 |
| 760 | 4 | ≈177 |
| 1000 | 4 | ≈237 |
| 1050 | 5（保留奇数） | ≈196 |
| 1200 | 6 | ≈185 |
| 1600 | 8 | ≈184 |

## 控件栏容量与溢出

`planRail`（`src/shared/ui/duo/rail.ts`）按控件栏实际高度决定直接显示几条、几条进「更多」。
高度用 `ResizeObserver` 观测，条目高度 56、间距 6、状态栏留白 44、内边距 24。

| 可用高度 | 条目数 | 结果 |
| --- | --- | --- |
| 400 | 4 | 全部显示，无溢出入口 |
| 300 | 4 | 显示 2 条 + 「更多」（3 个槽位） |
| 200 | 4 | 显示 1 条 + 「更多」 |
| 120 | 4 | 只显示「更多」，整组收进菜单 |
| 0（未测量） | 任意 | 先全量显示，避免首帧闪出不完整控件栏 |

- 「更多」是省略号入口，菜单列出剩余条目；点条目后菜单关闭，点外部或按 Escape 也关闭。
- 任务型体验（`experience="task"`）在空间不足时把整组标签收进单个入口，给工具栏动作让位。
- 条目不会被裁掉：控件栏本身仍保留纵向滚动作为兜底。

## 构件尺寸类

`sizeClassFor` 与 `useContainerSize`（`src/shared/ui/duo/container.ts`）给构件一个按**自己容器宽度**
判断的尺寸类，阈值与页面级一致（700）。分栏后 primary 栏只有窗口的 36%，栏内构件拿到的是紧凑宽度，
不能读 `window.innerWidth`。

| 位置 | 行为 |
| --- | --- |
| `ArrangementView` 的两栏 | 每栏写 `data-size-class="compact" \| "regular"`（按栏宽含 gap 扣减计算） |
| shell → 页面 `wide` | `paneSizeClasses`（`src/app/shell/stackArrangement.ts`）按**栏宽**给 `MainTabs` 与栈页传 `wide`，不再用窗口宽度 |
| 分段控件 `SegmentedControl` | 自测宽度；低于「段数 × 88px」时写 `data-compact`，收紧内边距、字号与最小高度 |
| 提示条 `ToastHost` | 纵向控件在侧边时，提示区让出 `--duo-rail`，不再压到控件栏下面 |

栏宽实测（`paneWidths` / `paneSizeClasses`）：

| 窗口 | 形态 | 两栏宽度 | 页面 `wide` |
| --- | --- | --- | --- |
| 1180×820 无栈 | single | 1092 / 1092 | regular / regular |
| 1180×820 打开 user 详情 | split-horizontal | 393 / 699 | compact / compact |
| 1180×820 折叠 + user | split-horizontal | 522 / 522 | compact / compact |
| 820×1180 + user | split-vertical | 820 / 820 | regular / regular |
| 1440×900 桌面 + user | split-horizontal | 518 / 922 | compact / regular |

注意 699 这个边界：分栏后的详情栏刚好低于 700 阈值，因此按紧凑处理，这是有意的一刀切。

`--duo-rail`、`--duo-fold` 同时写到宿主元素和 `<html>`，传给传送门里的弹层与提示。

## 状态转换

| 事件 | 行为 |
| --- | --- |
| 窗口尺寸变化 | `ResizeObserver` 重新推导，只更新布局属性，不重建页面树 |
| 折叠/分屏状态变化 | 原生壳改 `<html data-duo-folded>` / `data-duo-split` / `data-duo-edge`，`MutationObserver` 立即重算 |
| 折叠时的弹层 | `Modal` / `Sheet` 整体移到折痕一侧，sheet 宽度限制在半个可用宽度内，不跨保留区域 |
| 打开图文/用户详情（常规宽度） | 列表留在 primary 栏、详情进 secondary 栏，`MainTabs` 不再被标记为 covered；控件栏保持可见 |
| 从列表页再进详情（栈 ≥ 2 级） | 主栏换成上一级列表页，中间页不再被隐藏；返回只弹出顶层详情 |
| 分栏中点选控件栏标签 | store 清空页面栈，详情关闭，布局回到 `single` |
| 打开播放页或任意页（紧凑宽度） | 保持 `stack`：详情覆盖整屏，行为与改造前一致 |
| 从横向切到纵向 | 卸载 `DuoRail`、挂载 `TabBar`，当前标签页与页面栈不变 |
| 进入全屏、洁净模式或页面栈压入 | 控件栏隐藏，`bottomInset` 归零（与原有底栏行为一致） |

## 失败行为

- 没有 `ResizeObserver`（旧 WebView 且垫片也缺失）时保持初始布局：横向控件、无折叠留白，界面仍可用。
- 尺寸为 0（元素未挂载或 `display:none`）时判定为紧凑宽度、横向控件，不会出现负宽度。
- 原生壳不提供折叠/分屏信息时按「独占、未折叠」处理。

## 验证命令

```sh
npx tsc --noEmit
npm run build          # tsc x3 + vite build
node test-results/duo-verify.mjs        # 姿态与控件：8 个视口/折叠/摄像头/桌面壳
node test-results/duo-verify-split.mjs  # 编排：首页、列表 + 详情并排的真实截图
node test-results/duo-verify-arrangement.mjs  # ArrangementView 四种形态的独立渲染
```

`test-results/` 是 gitignored 目录，验证脚本不提交；它用 `vite` 起临时服务、用 `playwright-core`
驱动本机 Chrome，并复用 `scripts/fixtures/app-ui.mjs` 的 Tauri IPC 模拟。截图与 `report.json`
写到工作区外的 `duo-shots/`。

没有真机时可以用 DevTools 模拟姿态，属性变化会立刻触发重算：

```js
document.documentElement.dataset.duoFolded = "true";  // 或 "false"
document.documentElement.dataset.duoSplit = "true";
document.documentElement.dataset.duoEdge = "leading"; // 或 "trailing"
```

纯计算部分可以直接用 Node 跑：`node --experimental-strip-types` 导入
`src/shared/ui/duo/layout.ts`，对固定尺寸断言 `axis`、`pose`、`railWidth`、`foldGutter`。
带相对导入的模块（如 `arrangement.ts`）先用 esbuild 打包再跑：

```sh
npx esbuild duo-check.ts --bundle --format=esm --platform=node --outfile=duo-check.mjs && node duo-check.mjs
```

## 已知未覆盖

- 系统级的 `ReservedRegion` / `ArrangementView` 是 SwiftUI、UIKit 专有接口，Web 层没有等价 API，
  这里只能按「中央折痕 + 外缘控件 + 摄像头」近似实现，并保留对应输入位。
- **`useFeedViewport` 仍读 `window.innerWidth/innerHeight`，这是刻意保留**：它服务的是
  「真实旋转才自动全屏」的判定（靠 `resize`/`orientationchange` 事件类型与宽度变化过滤误触）。
  改成容器尺寸后，分屏比例变化会被误判成旋转并触发全屏，行为更差。渲染用容器尺寸、姿态判定
  用窗口尺寸，两者各司其职。
- overlay 编排已有实现与独立预览验证（`test-results/arrangement-preview.html`），但应用内暂无调用方：
  播放小窗、浮动面板还没接进来，shell 只用 `side-by-side` 关系。
- 分类页的横向货架、播放页工具条仍按全宽估算，窄栏下会被栏边裁切。
- 整屏覆盖的栈页（`stack` 模式）仍隐藏控件栏，沿用改造前「有栈页就收起底栏」的约定；分栏时
  控件栏保持可见，因为列表还在屏上。
- 桌面壳侧栏收起阈值是 `DUO_METRICS.railCollapseWidth`（1100），已在浏览器里实测 1100/1099 两侧稳定
  （侧栏 224→80，内容 864→1007，各观察两次无抖动）；跨阈值时尺寸类会从紧凑变常规，页面布局会
  跳变一次，这是收起侧栏换来的空间，不是抖动。
- 工具栏条目组与可见性优先级（`ToolbarItemVisibilityPriority`）尚未接入：本应用目前只有
  标签目的地，还没有需要分组或压优先级的具体工具栏动作。
