/**
 * 纵向控件栏的容量规划。
 *
 * HIG「Vertical controls」要求：控件放不下时按优先级溢出，导航型体验优先保住
 * 标签栏与主目的地，任务型体验优先保住工具栏动作；溢出用系统菜单（这里是省略号入口）。
 * 这一层只做「可用高度 + 条目数 → 能显示几条、几条进溢出」，不碰 DOM。
 */

export const RAIL_METRICS = {
  /** 与 duo.css 的 .duo-rail-item 最小高度一致。 */
  itemHeight: 56,
  /** 与 .duo-rail-group 的 gap 一致。 */
  itemGap: 6,
  /** 顶部状态栏与灵动岛留白。 */
  statusHeight: 44,
  /** 溢出入口自身高度。 */
  overflowHeight: 44,
  /** 上下内边距与安全区的固定余量。 */
  padding: 24,
} as const;

export type RailPlanInput = {
  /** 控件栏可用高度（已包含安全区后的实际高度）。 */
  availableHeight: number;
  /** 需要显示的条目数。 */
  itemCount: number;
  /** 顶部是否还有返回/关闭这类主控件。 */
  hasLeading: boolean;
};

export type RailPlan = {
  /** 直接显示的条目数。 */
  visible: number;
  /** 收进溢出入口的条目数。 */
  overflow: number;
  /** 是否一定需要溢出入口。 */
  needsOverflow: boolean;
};

export function planRail(input: RailPlanInput): RailPlan {
  const count = Math.max(0, Math.floor(input.itemCount));
  if (count === 0) return { visible: 0, overflow: 0, needsOverflow: false };

  const { itemHeight, itemGap, statusHeight, overflowHeight, padding } = RAIL_METRICS;
  const leadingCost = input.hasLeading ? itemHeight + itemGap : 0;
  const usable = Math.max(0, input.availableHeight - statusHeight - padding - leadingCost);
  const capacity = Math.floor((usable + itemGap) / (itemHeight + itemGap));

  if (capacity >= count) return { visible: count, overflow: 0, needsOverflow: false };

  // 只放得下一条时无法同时留出条目和溢出入口，整组收进菜单，避免控件栏被裁掉半截。
  if (capacity < 2) return { visible: 0, overflow: count, needsOverflow: true };

  // 其余情况给溢出入口留一个槽位，至少保留一条可直接点的目的地。
  const visible = Math.max(1, Math.min(count - 1, capacity - 1));
  return { visible, overflow: count - visible, needsOverflow: count - visible > 0 };
}
