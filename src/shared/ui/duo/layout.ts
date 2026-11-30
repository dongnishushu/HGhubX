/**
 * iPhone Duo 布局模型。
 *
 * 依据 Apple Human Interface Guidelines「Designing for iPhone Duo」
 * （https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo）：
 *
 * - 尺寸类，不用设备尺寸：外屏按紧凑宽度、内屏按常规宽度布局，任何姿态都由当前可用空间推导，
 *   不写死某块屏幕的宽高。
 * - 纵向控件：外屏「更宽更矮」，系统把工具栏、标签栏、状态栏移到侧边（trailing edge），
 *   为内容保留垂直空间；内屏横屏沿用同一纵向布局，内屏竖屏才回到横向底栏。
 * - 保留区域（reserved regions）：折叠时中央折痕不可用，内容与可点元素必须避开。
 * - 分屏（Split View）：每个 App 的控件贴自己那一侧的外缘，左半屏的控件在左侧。
 *
 * 这里只做「当前可用空间 → 布局决策」的纯计算，不读 DOM、不读设备型号。
 */

export type DuoWidthClass = "compact" | "regular";
export type DuoAxis = "horizontal" | "vertical";
export type DuoPose = "compact" | "inner-portrait" | "inner-landscape";
export type DuoEdge = "leading" | "trailing";

export type DuoLayoutInput = {
  width: number;
  height: number;
  /** 设备处在部分折叠姿态时为 true；原生壳通过 `data-duo-folded` 告知 Web 层。 */
  folded?: boolean;
  /** 分屏时本窗口占的那一侧：左半屏 `leading`，右半屏或独占 `trailing`。 */
  edge?: DuoEdge;
  /** 本窗口是 Split View 的一半。分屏时控件贴自己的外缘，与宽高比无关。 */
  split?: boolean;
  /**
   * 控件栏是否覆盖在内容上。移动壳的 `DuoRail` 是覆盖式轨道，需要内容让位；
   * 桌面壳的侧栏是并列的布局元素，传 false 时不产生内容内缩。
   */
  rail?: boolean;
  /**
   * 内屏摄像头是否启用。HIG：摄像头只在启用时出现，出现时界面要让开这块保留区域。
   * 缺省读取 `<html data-duo-camera>`。
   */
  camera?: boolean;
};

export type DuoLayout = {
  width: number;
  height: number;
  /** 宽 / 高，用于判断「更宽更矮」的姿态。 */
  aspect: number;
  widthClass: DuoWidthClass;
  pose: DuoPose;
  axis: DuoAxis;
  /** 纵向控件落在哪条边；横向控件时为 null。 */
  controlsEdge: DuoEdge | null;
  /** 纵向控件栏宽度（含安全区的 44pt 触控目标与图标留白）。 */
  railWidth: number;
  /**
   * 中央折叠保留区域的单侧留白。0 表示未折叠，内容可跨越整个宽度；
   * 折叠时两侧内容各自让开 `foldGutter`，因此可用宽度要减去两倍该值。
   */
  foldGutter: number;
  folded: boolean;
  /** 本窗口是 Split View 的一半。 */
  split: boolean;
  /** 内容为避开纵向控件需要让出的行内空间（左侧或右侧，取决于 controlsEdge）。 */
  contentInset: number;
  /** 内屏摄像头启用时，内容需要让出的顶部保留区域；未启用为 0。 */
  cameraInset: number;
};

/**
 * 阈值不是 Apple 公布的数值，而是对本项目可复现的近似：
 * HIG 要求「用尺寸类与安全区，避免固定宽度和设备特定依赖」，
 * 这里把常规宽度沿用系统 split view 的 700pt 量级，纵向控件的判定用宽高比。
 */
export const DUO_METRICS = {
  /** 常规宽度起点（pt ≈ CSS px）。 */
  regularWidthMin: 700,
  /** 宽度超过高度的这个比例时，按「更宽更矮」处理，控件走纵向。 */
  verticalAxisMinAspect: 1.15,
  /** 常规宽度下的纵向控件栏宽度。 */
  railWidth: 88,
  /** 紧凑宽度下的纵向控件栏宽度。 */
  railWidthCompact: 80,
  /** 折叠保留区域，单侧留白。 */
  foldGutter: 24,
  /** 分栏所需的最小高度：手机横屏这类「很宽但很矮」的姿态仍单栏显示。 */
  minSplitHeight: 480,
  /** 桌面壳侧栏自动收起的窗口宽度：低于它时侧栏收成图标栏。 */
  railCollapseWidth: 1100,
  /** 内屏摄像头启用时，内容需要让出的顶部保留区域。 */
  cameraInset: 28,
  /** HIG 要求的最小可点目标。 */
  minTarget: 44,
} as const;

export function resolveDuoLayout(input: DuoLayoutInput): DuoLayout {
  const width = Math.max(0, Math.round(input.width));
  const height = Math.max(0, Math.round(input.height));
  const aspect = height > 0 ? width / height : 0;
  const widthClass: DuoWidthClass = width >= DUO_METRICS.regularWidthMin ? "regular" : "compact";

  // 宽于高的可用空间（外屏、内屏横屏）一律把控件放到侧边；
  // 内屏竖屏高度充裕，保持横向底栏。分屏时不受宽高比限制：
  // HIG 要求每个 App 把控件放在自己那一侧的外缘。
  const split = Boolean(input.split);
  const vertical = split || aspect >= DUO_METRICS.verticalAxisMinAspect;
  const axis: DuoAxis = vertical ? "vertical" : "horizontal";
  const pose: DuoPose = widthClass === "regular"
    ? (vertical ? "inner-landscape" : "inner-portrait")
    : "compact";

  const folded = Boolean(input.folded);
  const foldGutter = folded ? DUO_METRICS.foldGutter : 0;
  const railWidth = widthClass === "regular" ? DUO_METRICS.railWidth : DUO_METRICS.railWidthCompact;
  const controlsEdge: DuoEdge | null = vertical ? (input.edge ?? "trailing") : null;

  return {
    width,
    height,
    aspect,
    widthClass,
    pose,
    axis,
    controlsEdge,
    railWidth,
    foldGutter,
    folded,
    split,
    contentInset: vertical && input.rail !== false ? railWidth : 0,
    cameraInset: input.camera ? DUO_METRICS.cameraInset : 0,
  };
}

/**
 * 折叠时两侧各自让开折痕，所以真正能排布的宽度要减去两边留白。
 * 用于网格与需要固定列宽的容器。
 */
export function duoUsableWidth(layout: DuoLayout): number {
  return Math.max(0, layout.width - layout.contentInset - layout.foldGutter * 2);
}

/**
 * HIG：网格布局优先用偶数栅格，折叠后内容才能均分到两侧。
 *
 * 列数先按 `minColumn` 求能放下几列。奇数时不盲目减一列：
 * - 「多一列」只有在每列仍不小于 `minColumn` 时才采用；
 * - 「少一列」只有在列宽不超过 `minColumn` 的 1.5 倍时才采用；
 * - 两者都不满足就保留奇数，避免卡片被放得过大或挤得过小。
 * `gap` 是列间距。
 */
export function duoGridColumns(usableWidth: number, minColumn: number, maxColumns = 6, gap = 0): number {
  if (minColumn <= 0) return 2;
  const fit = Math.floor((usableWidth + gap) / (minColumn + gap));
  const capped = Math.min(maxColumns, Math.max(2, fit));
  if (capped % 2 === 0) return capped;

  const columnWidth = (count: number) => (usableWidth - gap * (count - 1)) / count;
  const lower = Math.max(2, capped - 1);
  const evenMax = maxColumns % 2 === 0 ? maxColumns : maxColumns - 1;
  const upper = Math.min(evenMax, capped + 1);
  const upperFits = upper > capped && columnWidth(upper) >= minColumn;
  if (upperFits) {
    return columnWidth(lower) <= minColumn * 1.5 && lower !== capped ? lower : upper;
  }
  return columnWidth(lower) <= minColumn * 1.5 && lower !== capped ? lower : capped;
}
