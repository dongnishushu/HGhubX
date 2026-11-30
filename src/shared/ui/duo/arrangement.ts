/**
 * 编排视图（HIG「Arrangement views」）。
 *
 * HIG 的两种编排：
 * - split：把区域分给 primary 与 secondary，宽于高时横向分，高于宽时纵向分；
 * - overlay：两层叠放，部分折叠时各自移到一侧，否则 primary 叠在 secondary 上。
 *
 * 本项目对应的四种形态：
 * - `stack`：secondary 覆盖 primary（页面栈压入详情，等同一个全屏 overlay）；
 * - `overlay`：secondary 铺满，primary 浮在其上（HIG 的 overlay 编排：播放小窗、浮动面板）；
 * - `split-horizontal` / `split-vertical`：常规宽度下并排（列表 + 详情）；
 * - `single`：没有 secondary。
 *
 * 纯计算，不读 DOM。
 */

import type { DuoLayout } from "./layout";
import { DUO_METRICS } from "./layout";

export type ArrangementMode = "single" | "stack" | "overlay" | "split-horizontal" | "split-vertical";
export type ArrangementRelationship = "side-by-side" | "layered";

export type ArrangementInput = {
  layout: DuoLayout;
  /** 是否真的有 secondary 内容。 */
  hasSecondary: boolean;
  /**
   * 两块内容的关系：并排（列表 + 详情）还是层叠（内容 + 浮层/全屏详情）。
   * 层叠关系在折叠姿态下按 HIG 退化为并排，各自占一侧。
   */
  relationship?: ArrangementRelationship;
  /** 紧凑宽度下也允许并排（例如横向分栏的仪表类页面）。 */
  allowCompactSplit?: boolean;
};

export type ArrangementPlan = {
  mode: ArrangementMode;
  /** 并排时的主轴；未并排为 null。 */
  axis: "horizontal" | "vertical" | null;
  /** primary 占比，0–1；叠放与单栏时 primary 占满。 */
  primaryShare: number;
  secondaryShare: number;
  /** 两块之间按保留区域留出的间距。 */
  gap: number;
  folded: boolean;
};

/** HIG 的 Notes 例子：展开时列表栏窄、详情栏宽；折叠时两栏等宽。 */
const OPEN_PRIMARY_SHARE = 0.36;
const FOLDED_PRIMARY_SHARE = 0.5;
const COMPACT_SPLIT_PRIMARY_SHARE = 0.42;
/** overlay 编排里 primary 占的高度比例：浮在 secondary 之上，不遮挡主要内容。 */
const OVERLAY_PRIMARY_SHARE = 0.38;

export function resolveArrangement(input: ArrangementInput): ArrangementPlan {
  const { layout } = input;
  const relationship = input.relationship ?? "side-by-side";
  const gap = layout.foldGutter > 0 ? layout.foldGutter * 2 : 0;

  if (!input.hasSecondary) {
    return { mode: "single", axis: null, primaryShare: 1, secondaryShare: 0, gap: 0, folded: layout.folded };
  }

  // 层叠关系：未折叠时用 overlay 编排（primary 浮在 secondary 上），折叠时按 HIG 分到两侧。
  if (relationship === "layered" && !layout.folded) {
    return {
      mode: "overlay",
      axis: null,
      primaryShare: OVERLAY_PRIMARY_SHARE,
      secondaryShare: 1 - OVERLAY_PRIMARY_SHARE,
      gap: 0,
      folded: false,
    };
  }

  const canSplit = (layout.widthClass === "regular" || input.allowCompactSplit || layout.folded)
    && layout.height >= DUO_METRICS.minSplitHeight;
  if (!canSplit) {
    return { mode: "stack", axis: null, primaryShare: 1, secondaryShare: 0, gap: 0, folded: layout.folded };
  }

  // 宽于高横向分，高于宽纵向分。
  const horizontal = layout.aspect >= 1;
  const primaryShare = layout.folded
    ? FOLDED_PRIMARY_SHARE
    : layout.widthClass === "regular"
      ? OPEN_PRIMARY_SHARE
      : COMPACT_SPLIT_PRIMARY_SHARE;

  return {
    mode: horizontal ? "split-horizontal" : "split-vertical",
    axis: horizontal ? "horizontal" : "vertical",
    primaryShare,
    secondaryShare: 1 - primaryShare,
    gap,
    folded: layout.folded,
  };
}
