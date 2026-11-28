import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cn } from './cn';

export interface MenuItem {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  onSelect?: () => void;
  href?: string;
  danger?: boolean;
}

/**
 * Accessible dropdown menu (WAI-ARIA menu button pattern): Enter/Space/ArrowDown opens and
 * focuses the first item, arrows move, Home/End jump, Escape closes and returns focus, and an
 * outside click dismisses.
 */
export function Menu({
  trigger,
  triggerLabel,
  triggerClassName,
  items,
  placement = 'top',
  header,
}: {
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName?: string;
  items: MenuItem[];
  placement?: 'top' | 'bottom';
  header?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const menuId = useId();

  function focusItem(index: number) {
    const n = items.length;
    itemRefs.current[((index % n) + n) % n]?.focus();
  }

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    focusItem(0);
    function onPointerDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function onMenuKeyDown(e: KeyboardEvent) {
    const current = itemRefs.current.indexOf(document.activeElement as HTMLElement);
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        focusItem(current + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        focusItem(current - 1);
        break;
      case 'Home':
        e.preventDefault();
        focusItem(0);
        break;
      case 'End':
        e.preventDefault();
        focusItem(items.length - 1);
        break;
      case 'Escape':
        e.preventDefault();
        close();
        break;
      case 'Tab':
        setOpen(false);
        break;
    }
  }

  const itemClass = (danger?: boolean) =>
    cn(
      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors focus:outline-none',
      danger ? 'text-danger hover:bg-danger-subtle focus:bg-danger-subtle' : 'text-fg hover:bg-card2 focus:bg-card2',
    );

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={triggerLabel}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={triggerClassName}
      >
        {trigger}
      </button>
      {open ? (
        <div
          id={menuId}
          role="menu"
          aria-label={triggerLabel}
          onKeyDown={onMenuKeyDown}
          className={cn(
            'toast-enter absolute left-0 right-0 z-40 min-w-[200px] rounded-lg border border-line2 bg-card p-1 shadow-pop',
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
          )}
        >
          {header ? <div className="border-b border-line px-2.5 pb-2 pt-1.5">{header}</div> : null}
          {items.map((item, i) => {
            const content = (
              <>
                {item.icon ? <span className="flex w-4 flex-shrink-0 justify-center text-muted" aria-hidden="true">{item.icon}</span> : null}
                <span className="flex-1">{item.label}</span>
              </>
            );
            return item.href ? (
              <a
                key={item.key}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="menuitem"
                tabIndex={-1}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => close(false)}
                className={itemClass(item.danger)}
              >
                {content}
                <span className="text-xs text-muted" aria-hidden="true">↗</span>
              </a>
            ) : (
              <button
                key={item.key}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                role="menuitem"
                tabIndex={-1}
                type="button"
                onClick={() => {
                  close();
                  item.onSelect?.();
                }}
                className={itemClass(item.danger)}
              >
                {content}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
