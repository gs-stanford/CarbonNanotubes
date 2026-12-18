"use client";

import { Info } from "lucide-react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import styles from "./Explorer.module.css";

type LabelInfoProps = { label: string; help: string; children?: ReactNode; count?: number };

export function LabelInfo({ label, help, children, count }: LabelInfoProps) {
  const id = useId();
  const group = useRef<HTMLSpanElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);

  function show() {
    const box = tip.current;
    const target = group.current;
    if (!box || !target || box.matches(":popover-open")) return;
    // The top layer escapes both independently scrolling sidebars.
    box.showPopover();
    const anchor = target.getBoundingClientRect();
    const maxLeft = document.documentElement.clientWidth - box.offsetWidth - 8;
    const beside = anchor.right <= maxLeft || anchor.left >= box.offsetWidth + 8;
    const left = beside
      ? (anchor.right <= maxLeft ? anchor.right : anchor.left - box.offsetWidth)
      : anchor.left + (anchor.width - box.offsetWidth) / 2;
    const top = beside
      ? anchor.top + (anchor.height - box.offsetHeight) / 2
      : (anchor.top >= box.offsetHeight + 8 ? anchor.top - box.offsetHeight : anchor.bottom);
    box.style.left = `${Math.max(8, Math.min(left, maxLeft))}px`;
    box.style.top = `${Math.max(8, Math.min(top, window.innerHeight - box.offsetHeight - 8))}px`;
  }

  function hide() {
    window.clearTimeout(timer.current);
    if (tip.current?.matches(":popover-open")) tip.current.hidePopover();
  }

  useEffect(() => {
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, []);

  return (
    <span className={styles.explained} ref={group}
      onPointerEnter={event => { if (event.pointerType === "mouse") timer.current = window.setTimeout(show, 180); }}
      onPointerLeave={event => { if (event.pointerType === "mouse" && !event.currentTarget.matches(":has(:focus-visible)")) hide(); }}>
      {children ?? label}
      <button type="button" className={styles.infoButton}
        aria-label={`About ${label}`} aria-describedby={id}
        onFocus={event => { if (event.currentTarget.matches(":focus-visible")) show(); }}
        onBlur={hide} onClick={show}>
        <Info size={15} aria-hidden="true"/>
      </button>
      {count !== undefined ? <span className="count">{count}</span> : null}
      <span id={id} popover="auto" role="tooltip" className={styles.infoTip} ref={tip}>{help}</span>
    </span>
  );
}
