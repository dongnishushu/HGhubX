import { useRef, type CSSProperties, type ReactNode } from "react";
import { resolveArrangement, type ArrangementPlan, type ArrangementRelationship } from "./arrangement";
import { sizeClassFor, useContainerSize } from "./container";
import type { DuoLayout } from "./layout";

type Props = {
  layout: DuoLayout;
  primary: ReactNode;
  /** 没有 secondary 时退化为单栏。 */
  secondary?: ReactNode;
  relationship?: ArrangementRelationship;
  allowCompactSplit?: boolean;
  /** 调用方已经算好的编排结果；不传时按 layout 现算。 */
  plan?: ArrangementPlan;
  className?: string;
};

/**
 * 编排视图容器（HIG「Arrangement views」）。
 *
 * 只负责把两块内容按当前姿态摆成并排、叠放或单栏，不处理导航；
 * 导航容器仍然是外面那层（tab 栏、页面栈、返回处理）。
 *
 * 每栏还会写 `data-size-class`：分栏后 primary 栏可能只有窗口的 36%，
 * 栏内构件应当按栏宽判断紧凑/常规，而不是按窗口。
 */
export function ArrangementView({
  layout,
  primary,
  secondary,
  relationship = "side-by-side",
  allowCompactSplit = false,
  plan: forcedPlan,
  className = "",
}: Props) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const { width } = useContainerSize(hostRef);
  const plan = forcedPlan ?? resolveArrangement({ layout, hasSecondary: Boolean(secondary), relationship, allowCompactSplit });
  const split = plan.mode === "split-horizontal";
  const primaryWidth = split ? width * plan.primaryShare : width;
  const secondaryWidth = split ? width - primaryWidth - plan.gap : width;

  const style = {
    "--duo-primary-share": String(plan.primaryShare),
    "--duo-arrangement-gap": `${plan.gap}px`,
  } as CSSProperties;

  return (
    <div className={`duo-arrangement ${className}`.trim()} data-duo-arrangement={plan.mode} style={style} ref={hostRef}>
      <div className="duo-arrangement-pane" data-pane="primary" data-size-class={sizeClassFor(Math.max(0, primaryWidth - plan.gap))}>
        {primary}
      </div>
      {secondary && plan.mode !== "single" && (
        <div className="duo-arrangement-pane" data-pane="secondary" data-size-class={sizeClassFor(Math.max(0, secondaryWidth))}>
          {secondary}
        </div>
      )}
    </div>
  );
}
