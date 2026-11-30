import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import { tr } from "../../i18n";
import { planRail } from "./rail";
import type { DuoEdge } from "./layout";

type Glyph = ComponentType<{ size?: number; className?: string }>;

export type DuoRailItem = {
  key: string;
  label: string;
  Icon: Glyph;
  Active?: Glyph;
};

type Props = {
  items: readonly DuoRailItem[];
  current: string;
  onSelect: (key: string) => void;
  /** 控件贴哪条边：分屏左半屏是 leading。 */
  edge?: DuoEdge;
  /** 纵向轴顶部留给主返回/关闭控件的槽位。 */
  leading?: { label: string; Icon: Glyph; onClick: () => void } | null;
  /**
   * 空间不足时的压缩取向：导航型保住主目的地列表并溢出到「更多」；
   * 任务型把整组标签收成单个入口，给工具栏动作让位。
   */
  experience?: "navigation" | "task";
};

/**
 * 纵向控件栏（HIG「Vertical controls」）。
 *
 * - 只占侧边一条轨道，为内容保留垂直空间；
 * - 顶部让出状态栏与灵动岛，底部让出安全区；
 * - 每个条目同时给符号与文字，符合「每个非纯文字控件都要标题」；
 * - 触控目标不小于 44pt；
 * - 放不下时按优先级收进「更多」菜单，而不是让条目被裁掉。
 */
export function DuoRail({ items, current, onSelect, edge = "trailing", leading = null, experience = "navigation" }: Props) {
  const railRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);

  useLayoutEffect(() => {
    const el = railRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => setHeight(el.clientHeight);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, []);

  // 高度还没测到时先全量显示，避免首帧闪出一个不完整的控件栏。
  const plan = planRail({ availableHeight: height, itemCount: items.length, hasLeading: Boolean(leading) });
  const minimize = experience === "task" && plan.needsOverflow;
  const visibleCount = height > 0 && plan.needsOverflow && !minimize ? plan.visible : (minimize ? 0 : items.length);
  const visibleItems = items.slice(0, visibleCount);
  const overflowItems = items.slice(visibleCount);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target) || railRef.current?.querySelector(".duo-rail-overflow")?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [menuOpen]);

  const renderItem = ({ key, label, Icon, Active }: DuoRailItem, inMenu: boolean) => {
    const active = key === current;
    const Glyph = active && Active ? Active : Icon;
    return (
      <button
        key={key}
        type="button"
        role={inMenu ? "menuitem" : "tab"}
        className="duo-rail-item"
        aria-selected={inMenu ? undefined : active}
        aria-current={active ? "page" : undefined}
        onClick={() => {
          if (inMenu) setMenuOpen(false);
          onSelect(key);
        }}
      >
        <Glyph size={22} />
        <span className="duo-rail-label">{label}</span>
      </button>
    );
  };

  return (
    <nav className="duo-rail" data-edge={edge} aria-label={tr("主导航")} ref={railRef}>
      <div className="duo-rail-status" aria-hidden="true" />
      {leading && (
        <div className="duo-rail-group" role="group">
          <button type="button" className="duo-rail-item" onClick={leading.onClick} aria-label={leading.label}>
            <leading.Icon size={22} />
            <span className="duo-rail-label">{leading.label}</span>
          </button>
        </div>
      )}
      <div className="duo-rail-group" role="tablist" aria-orientation="vertical">
        {visibleItems.map(item => renderItem(item, false))}
        {overflowItems.length > 0 && (
          <button
            type="button"
            className="duo-rail-item duo-rail-overflow"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(open => !open)}
          >
            <svg width={22} height={22} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
            </svg>
            <span className="duo-rail-label">{tr("更多")}</span>
          </button>
        )}
      </div>
      <div className="duo-rail-spacer" aria-hidden="true" />
      {menuOpen && overflowItems.length > 0 && (
        <div ref={menuRef} className="duo-rail-menu" role="menu" data-edge={edge}>
          {overflowItems.map(item => renderItem(item, true))}
        </div>
      )}
    </nav>
  );
}
