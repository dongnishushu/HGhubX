import { Children, forwardRef, useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type FormHTMLAttributes, type HTMLAttributes, type ImgHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "../../lib/cn";
import { tr } from "../../i18n";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button({
  children, className = "", type = "button", variant, disabled, ...props
}, ref) {
  const intent = variant ?? (/(^|\s)(bg-primary|brand-grad)(\s|$)/.test(className) ? "primary" : "ghost");
  const card = (props.style?.paddingTop !== undefined || props.style?.aspectRatio !== undefined) || /(?:ios-poster|ios-row-card|ios-rank-row|ios-account-card|ios-collection-link|ios-topic-card)/.test(className);
  return <button {...props} ref={ref} type={type} disabled={disabled}
    data-ui="button" data-variant={intent} data-card={card || undefined}
    className={cn("ios-button", `ios-button-${intent}`, className)}>
    {children}
  </button>;
});

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input {...props} ref={ref} aria-label={props["aria-label"] ?? props.placeholder}
    data-ui={props.type === "range" ? "range" : "input"}
    className={cn(props.type === "range" ? "ios-range" : "ios-input", className)} />;
});
export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className, ...props }, ref) {
  return <textarea {...props} ref={ref} aria-label={props["aria-label"] ?? props.placeholder} data-ui="textarea" className={cn("ios-input ios-textarea", className)} />;
});
export const Surface = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function Surface({ children, className, ...props }, ref) {
  return <div {...props} ref={ref} className={cn("ios-surface", className)} data-ui="surface">
    {children}
  </div>;
});
type SegmentedStyle = CSSProperties & { "--segment-count": number; "--segment-index": number };
/** 每个分段至少需要的宽度：低于这个值就收紧内边距与字号，避免文字被压扁。 */
const SEGMENT_MIN_WIDTH = 88;
export function SegmentedControl({ children, className, style, activeIndex, ...props }: HTMLAttributes<HTMLDivElement> & { activeIndex: number }) {
  const segments = Children.toArray(children);
  const count = Math.max(segments.length, 1);
  const index = Math.max(0, Math.min(activeIndex, count - 1));
  const empty = activeIndex < 0;
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = useState(0);
  /* 分段控件按自己的容器宽度决策，不读窗口宽度：分栏后可能只剩窗口的三分之一。 */
  useEffect(() => {
    const el = hostRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const sync = () => setWidth(el.clientWidth);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    sync();
    return () => observer.disconnect();
  }, []);
  const compact = width > 0 && width < count * SEGMENT_MIN_WIDTH;
  /* The selected index lives here so segment count and indicator travel cannot drift apart. */
  /* Keep rendered segment children untouched for focus and accessibility order. */
  const segmentStyle = { ...style, "--segment-count": count, "--segment-index": index } as SegmentedStyle;
  return <div {...props} ref={hostRef} style={segmentStyle} data-empty={empty || undefined} data-compact={compact || undefined}
    className={cn("ios-segmented", className)} role={props.role ?? "group"} aria-label={props["aria-label"] ?? tr("切换内容")}>
    <span className="ios-segmented-indicator" aria-hidden="true" />
    <span className="ios-segmented-items">{segments}</span>
  </div>;
}

export const Form = forwardRef<HTMLFormElement, FormHTMLAttributes<HTMLFormElement>>(function Form({ children, className, ...props }, ref) {
  return <form {...props} ref={ref} className={cn("ios-form", className)}>
    {children}
  </form>;
});

export const Image = forwardRef<HTMLImageElement, ImgHTMLAttributes<HTMLImageElement>>(function Image({ alt = "", decoding = "async", loading = "lazy", ...props }, ref) {
  return <img {...props} ref={ref} alt={alt} decoding={decoding} loading={loading} fetchPriority={loading === "eager" ? "high" : "auto"} data-ui="image" />;
});
