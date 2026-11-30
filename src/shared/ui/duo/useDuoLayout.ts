import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { resolveDuoLayout, type DuoEdge, type DuoLayout } from "./layout";

type Options = {
  /** 原生壳能判定部分折叠姿态时传入；缺省读取 `<html data-duo-folded>`。 */
  folded?: boolean;
  /** 分屏时本窗口占的那一侧；缺省读取 `<html data-duo-edge>`。 */
  edge?: DuoEdge;
  /** 是否处在 Split View 的一半；缺省读取 `<html data-duo-split>`。 */
  split?: boolean;
  /** 控件栏是否覆盖内容；桌面壳的侧栏是并列布局元素，传 false 时不产生内容内缩。 */
  rail?: boolean;
  /** 内屏摄像头是否启用；缺省读取 <html data-duo-camera>。 */
  camera?: boolean;
};

/** 原生壳 → Web 层的输入属性。输出写在 `data-duo-out-*`，避免和输入互相覆盖。 */
const INPUT_ATTRIBUTES = ["data-duo-folded", "data-duo-split", "data-duo-edge", "data-duo-camera"] as const;

function readHint<T extends string>(attribute: string, allowed: readonly T[]): T | undefined {
  if (typeof document === "undefined") return undefined;
  const value = document.documentElement.getAttribute(attribute);
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

function readInputs(options: Options) {
  return {
    folded: options.folded ?? readHint("data-duo-folded", ["true", "false"] as const) === "true",
    split: options.split ?? readHint("data-duo-split", ["true", "false"] as const) === "true",
    edge: options.edge ?? readHint("data-duo-edge", ["leading", "trailing"] as const),
    camera: options.camera ?? readHint("data-duo-camera", ["true", "false"] as const) === "true",
  };
}

/**
 * 观察宿主元素的实际尺寸并推导 Duo 布局。
 *
 * - 结果写回宿主元素的 `data-duo-*` 与 `--duo-*` 变量，供样式层分支；
 * - 同时把只跟姿态有关的状态写到 `<html data-duo-out-*>`，让传送到 body 的弹层也能避让折痕；
 * - 监听 `<html>` 上原生壳写入的输入属性，原生改状态后无需等下一次尺寸变化。
 */
export function useDuoLayout<T extends HTMLElement>(
  hostRef: RefObject<T | null>,
  options: Options = {},
): DuoLayout {
  const { folded: foldedOption, edge: edgeOption, split: splitOption, rail: railOption, camera: cameraOption } = options;
  const [layout, setLayout] = useState<DuoLayout>(() => resolveDuoLayout({ width: 0, height: 0 }));

  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => {
      const inputs = readInputs({ folded: foldedOption, split: splitOption, edge: edgeOption, camera: cameraOption });
      setLayout(resolveDuoLayout({
        width: el.clientWidth,
        height: el.clientHeight,
        folded: inputs.folded,
        split: inputs.split,
        edge: inputs.edge,
        rail: railOption,
        camera: inputs.camera,
      }));
    };
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, [hostRef, foldedOption, edgeOption, splitOption, railOption, cameraOption]);

  // 原生壳可能在运行期改折叠/分屏状态，监听属性即可重新推导，不用等窗口尺寸变化。
  useEffect(() => {
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => {
      const el = hostRef.current;
      if (!el) return;
      const inputs = readInputs({ folded: foldedOption, split: splitOption, edge: edgeOption, camera: cameraOption });
      setLayout(resolveDuoLayout({
        width: el.clientWidth,
        height: el.clientHeight,
        folded: inputs.folded,
        split: inputs.split,
        edge: inputs.edge,
        rail: railOption,
        camera: inputs.camera,
      }));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: [...INPUT_ATTRIBUTES] });
    return () => observer.disconnect();
  }, [hostRef, foldedOption, edgeOption, splitOption, railOption, cameraOption]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.dataset.duoAxis = layout.axis;
    el.dataset.duoWidthClass = layout.widthClass;
    el.dataset.duoPose = layout.pose;
    el.dataset.duoFolded = layout.folded ? "true" : "false";
    if (layout.controlsEdge) el.dataset.duoControlsEdge = layout.controlsEdge;
    else delete el.dataset.duoControlsEdge;
    el.style.setProperty("--duo-rail", `${layout.railWidth}px`);
    el.style.setProperty("--duo-fold", `${layout.foldGutter}px`);
    el.style.setProperty("--duo-content-inset", `${layout.contentInset}px`);
  }, [hostRef, layout]);

  // 传送门里的弹层与提示不在宿主子树内，姿态输出和尺寸变量也要写到 <html>。
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.duoOutAxis = layout.axis;
    root.dataset.duoOutFolded = layout.folded ? "true" : "false";
    root.dataset.duoOutSplit = layout.split ? "true" : "false";
    root.dataset.duoOutCamera = layout.cameraInset > 0 ? "true" : "false";
    if (layout.controlsEdge) root.dataset.duoOutEdge = layout.controlsEdge;
    else delete root.dataset.duoOutEdge;
    root.style.setProperty("--duo-rail", `${layout.railWidth}px`);
    root.style.setProperty("--duo-fold", `${layout.foldGutter}px`);
    root.style.setProperty("--duo-camera", `${layout.cameraInset}px`);
    return () => {
      delete root.dataset.duoOutAxis;
      delete root.dataset.duoOutFolded;
      delete root.dataset.duoOutSplit;
      delete root.dataset.duoOutCamera;
      delete root.dataset.duoOutEdge;
      root.style.removeProperty("--duo-rail");
      root.style.removeProperty("--duo-fold");
      root.style.removeProperty("--duo-camera");
    };
  }, [layout]);

  return layout;
}
