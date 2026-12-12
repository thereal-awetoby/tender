'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { MoreIcon } from './icons';
import { BASE_PATH } from '@/lib/config';

export interface MenuItem {
  label: string;
  icon: ReactNode;
  /** A link (a download, or a page in a new tab) instead of an action. */
  href?: string;
  download?: boolean;
  newTab?: boolean;
  onSelect?: () => void;
  /** Draw a line above this item. */
  separate?: boolean;
}

/** A row's actions behind one icon: arrow keys move, Escape closes, a click outside closes. */
export default function RowMenu({
  items,
  label,
  icon,
  triggerClassName = 'icon-btn icon-btn-quiet',
  tip,
}: {
  items: MenuItem[];
  label: string;
  /** The trigger's icon; three dots unless given. */
  icon?: ReactNode;
  triggerClassName?: string;
  /** A tooltip for the trigger. */
  tip?: string;
}) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    wrap.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    const all = Array.from(wrap.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? []);
    const i = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      all[(i + step + all.length) % all.length]?.focus();
    } else if (e.key === 'Escape') {
      setOpen(false);
      trigger.current?.focus();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  }

  return (
    <div className="menu-wrap" ref={wrap}>
      <button
        ref={trigger}
        type="button"
        className={triggerClassName}
        data-tip={open ? undefined : tip}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen((v) => !v)}
      >
        {icon ?? <MoreIcon />}
      </button>
      {open && (
        <div className="menu" role="menu" onKeyDown={onKey}>
          {items.map((item) => {
            const cls = item.separate ? 'menu-item separate' : 'menu-item';
            return item.href ? (
              <a
                key={item.label}
                role="menuitem"
                className={cls}
                href={item.href.startsWith('/') ? `${BASE_PATH}${item.href}` : item.href}
                download={item.download || undefined}
                target={item.newTab ? '_blank' : undefined}
                rel={item.newTab ? 'noreferrer' : undefined}
                onClick={() => setOpen(false)}
              >
                {item.icon}
                {item.label}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className={cls}
                onClick={() => {
                  setOpen(false);
                  item.onSelect?.();
                }}
              >
                {item.icon}
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
