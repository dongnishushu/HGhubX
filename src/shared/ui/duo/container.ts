import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { DUO_METRICS, duoGridColumns, type DuoWidthClass } from "./layout";

/**
 * 容器尺寸类（HIG「Layout → Size classes」）。
 *
 * Duo 的关键约束是「布局按当前拿到的空间调整」：同一个窗口里，primary 栏可能只有
 * 36% 宽，此时它内部拿到的是紧凑宽度，而不是窗口的常规宽度。构件用这个尺寸类判断
 * 自己能放多少内容，不要读 `window.innerWidth`。
 */

export function sizeClassFor(width: number, regularWidthMin: number = DUO_METRICS.regularWidthMin): DuoWidthClass {
  return width >= regularWidthMin ? "regular" : "compact";
}

type Options = {
  /** 常规宽度的起点；默认与页面级阈值一致。 */
  regularWidthMin?: number;
};

export type ContainerSize = {
  ref: RefObject<HTMLDivElement | null>;
  /** 观测到的内容宽度，未测量时为 0。 */
  width: number;
  sizeClass: DuoWidthClass;
};

/** 观测一个元素的内容宽度并给出尺寸类；同时在元素上写 `data-size-class`。 */
export function useContainerSize<T extends HTMLElement>(
  hostRef: RefObject<T | null>,
  options: Options = {},
): Omit<ContainerSize, "ref"> {
  const { regularWidthMin } = options;
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => setWidth(el.clientWidth);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, [hostRef]);

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.dataset.sizeClass = sizeClassFor(width, regularWidthMin);
  }, [hostRef, width, regularWidthMin]);

  return { width, sizeClass: sizeClassFor(width, regularWidthMin) };
}

/**
 * 观测容器的实际宽度并给出偶数列数。
 *
 * 页面里用 Tailwind 的 `md:grid-cols-4` 之类的断点判断的是**窗口**宽度，分栏后栏宽只有窗口
 * 的三分之一，断点会给出过少的列。这个 hook 按容器自己的宽度算，并在未测量前返回 0
 * （调用方保持原有样式，避免首帧抖动）。
 *
 * 用回调 ref 而不是 `RefObject`：网格常在数据到位后才挂载，`useLayoutEffect` 首次运行时
 * ref 还是空的，用回调 ref 才能在节点出现时开始观测。
 */
export function useMeasuredColumns(
  minColumn: number,
  maxColumns = 6,
  gap = 0,
): { ref: (node: HTMLElement | null) => void; columns: number } {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [columns, setColumns] = useState(0);
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);

  useLayoutEffect(() => {
    if (!node || typeof ResizeObserver === "undefined") return;
    const sync = () => setColumns(duoGridColumns(node.clientWidth, minColumn, maxColumns, gap));
    const observer = new ResizeObserver(sync);
    observer.observe(node);
    sync();
    return () => observer.disconnect();
  }, [node, minColumn, maxColumns, gap]);

  return { ref, columns };
}
