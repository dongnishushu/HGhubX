import type { Page } from "../../shared/model/store";
import { resolveArrangement, type ArrangementPlan } from "../../shared/ui/duo/arrangement";
import { sizeClassFor } from "../../shared/ui/duo/container";
import type { DuoLayout, DuoWidthClass } from "../../shared/ui/duo/layout";

/**
 * 页面栈的编排决策。
 *
 * 移动壳与桌面壳共用这一份判断：只有内容型详情页在常规宽度下与来处并排，
 * 其余情况保持整屏覆盖的页面栈（HIG「Arrangement views」）。
 */
export const SPLIT_DETAIL_KINDS: ReadonlySet<Page["kind"]> = new Set<Page["kind"]>(["post", "user"]);

export type StackArrangement = {
  plan: ArrangementPlan;
  /** 详情页是否真的排在侧栏里（决定上层列表要不要保持可交互）。 */
  splitActive: boolean;
};

export function resolveStackArrangement(layout: DuoLayout, stack: readonly Page[]): StackArrangement {
  const top = stack[stack.length - 1];
  const base = resolveArrangement({ layout, hasSecondary: stack.length > 0, relationship: "side-by-side" });
  const splitActive = Boolean(top && SPLIT_DETAIL_KINDS.has(top.kind)) && base.mode.startsWith("split");
  if (splitActive || stack.length === 0) return { plan: base, splitActive };
  return {
    plan: { ...base, mode: "stack", axis: null, primaryShare: 1, secondaryShare: 0, gap: 0 },
    splitActive: false,
  };
}

/**
 * 两栏各自拿到的宽度。和 `duo.css` 的 `grid-template-columns` 保持一致：
 * 先扣掉控件栏内缩，横向分栏再扣掉折叠 gap，然后按 share 分。
 */
export function paneWidths(layout: DuoLayout, plan: ArrangementPlan): { primary: number; secondary: number } {
  const content = Math.max(0, layout.width - layout.contentInset);
  if (plan.mode !== "split-horizontal") return { primary: content, secondary: content };
  const available = Math.max(0, content - plan.gap);
  const primary = available * plan.primaryShare;
  return { primary, secondary: available - primary };
}

/**
 * 页面拿到的 `wide` 必须反映**自己那一栏**的宽度，而不是窗口宽度：
 * 分栏后 primary 栏可能只有 393px，却因为窗口 1180px 被当成宽布局。
 */
export function paneSizeClasses(
  layout: DuoLayout,
  plan: ArrangementPlan,
  fallback: DuoWidthClass = "compact",
): { primary: DuoWidthClass; secondary: DuoWidthClass } {
  if (layout.width <= 0) return { primary: fallback, secondary: fallback };
  const widths = paneWidths(layout, plan);
  return { primary: sizeClassFor(widths.primary), secondary: sizeClassFor(widths.secondary) };
}
