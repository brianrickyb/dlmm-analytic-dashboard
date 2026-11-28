import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';

export type ToastKind = 'info' | 'success' | 'error' | 'pending';

export interface ToastAction {
  label: string;
  href: string;
}

export interface Toast {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
  action?: ToastAction;
}

export type ToastInput = Omit<Toast, 'id'>;

interface ToastApi {
  /** Show a toast; returns its id so it can be updated in place (pending → success). */
  show: (toast: ToastInput) => number;
  update: (id: number, toast: ToastInput) => void;
  dismiss: (id: number) => void;
}

// Split so components that only *raise* toasts (wallet button, forms) don't re-render every time
// the toast list changes — only the Toaster subscribes to the list.
const ToastApiContext = createContext<ToastApi | null>(null);
const ToastListContext = createContext<Toast[]>([]);

// Errors and in-flight steps stay until resolved/dismissed; confirmations fade on their own.
const AUTO_DISMISS_MS: Record<ToastKind, number | null> = {
  info: 5000,
  success: 6000,
  error: null,
  pending: null,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) clearTimeout(t);
    timers.current.delete(id);
    setToasts((list) => list.filter((x) => x.id !== id));
  }, []);

  const schedule = useCallback(
    (id: number, kind: ToastKind) => {
      const existing = timers.current.get(id);
      if (existing) clearTimeout(existing);
      timers.current.delete(id);
      const ms = AUTO_DISMISS_MS[kind];
      if (ms !== null) timers.current.set(id, setTimeout(() => dismiss(id), ms));
    },
    [dismiss],
  );

  const show = useCallback(
    (toast: ToastInput) => {
      const id = nextId.current++;
      // Cap the stack so a burst of errors can't bury the page.
      setToasts((list) => [...list.slice(-3), { ...toast, id }]);
      schedule(id, toast.kind);
      return id;
    },
    [schedule],
  );

  const update = useCallback(
    (id: number, toast: ToastInput) => {
      // A toast the user dismissed (or that was evicted) stays gone.
      setToasts((list) => list.map((x) => (x.id === id ? { ...toast, id } : x)));
      schedule(id, toast.kind);
    },
    [schedule],
  );

  const api = useMemo(() => ({ show, update, dismiss }), [show, update, dismiss]);
  return (
    <ToastApiContext.Provider value={api}>
      <ToastListContext.Provider value={toasts}>{children}</ToastListContext.Provider>
    </ToastApiContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast(): ToastApi {
  const ctx = useContext(ToastApiContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

/** The live toast list — for the Toaster only. */
// eslint-disable-next-line react-refresh/only-export-components
export function useToastList(): Toast[] {
  return useContext(ToastListContext);
}
