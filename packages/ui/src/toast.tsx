import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { cn } from './cn';

type ToastKind = 'success' | 'error';
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}
interface ToastApi {
  success: (message: string) => void;
  error: (message: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);
const DEFAULT_TTL_MS = 5000;
let nextId = 1;

/** Прості тости без бібліотек і inline-стилів (сумісно зі строгим CSP). Живий регіон оголошується читачами екрана. */
export function ToastProvider({
  children,
  successMs = DEFAULT_TTL_MS,
  errorMs = DEFAULT_TTL_MS,
}: {
  children: ReactNode;
  successMs?: number;
  errorMs?: number;
}) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
    };
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId++;
      setItems((current) => [...current, { id, kind, message }]);
      const timer = setTimeout(
        () => {
          timers.current.delete(timer);
          setItems((current) => current.filter((item) => item.id !== id));
        },
        kind === 'success' ? successMs : errorMs,
      );
      timers.current.add(timer);
    },
    [successMs, errorMs],
  );

  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => {
        push('success', m);
      },
      error: (m) => {
        push('error', m);
      },
    }),
    [push],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="toast-stack fixed right-4 bottom-4 z-50 flex flex-col gap-2"
      >
        {items.map((item) => (
          <p
            key={item.id}
            data-kind={item.kind}
            className={cn(
              'rounded-md px-4 py-2 text-sm text-white shadow-lg',
              item.kind === 'success' ? 'bg-emerald-700' : 'bg-red-700',
            )}
          >
            {item.message}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastApi {
  const api = use(ToastContext);
  if (api === null) throw new Error('useToast must be used inside ToastProvider');
  return api;
}
