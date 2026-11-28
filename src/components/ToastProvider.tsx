import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  FileCheck2,
  X,
  XCircle,
} from 'lucide-react';

export type ToastKind = 'ic-detected' | 'firmware-parsed' | 'burn-pass' | 'burn-fail' | 'warn';

export interface ToastInput {
  kind: ToastKind;
  title: string;
  detail?: string;
  durationMs?: number;
  flashScreen?: boolean;
}

interface ToastItem extends ToastInput {
  id: string;
  durationMs: number;
}

interface ToastContextValue {
  notify: (input: ToastInput) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function triggerHaptic(kind: ToastKind) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  try {
    if (kind === 'burn-pass') {
      navigator.vibrate([70, 50, 120]);
    } else if (kind === 'burn-fail') {
      navigator.vibrate([120, 60, 120, 60, 160]);
    } else if (kind === 'ic-detected' || kind === 'firmware-parsed') {
      navigator.vibrate(40);
    } else {
      navigator.vibrate([50, 40, 50]);
    }
  } catch {
    // Ignore unsupported vibration
  }
}

const KIND_STYLES: Record<
  ToastKind,
  {
    container: string;
    iconWrap: string;
    title: string;
    detail: string;
    bar: string;
    Icon: typeof Cpu;
  }
> = {
  'ic-detected': {
    container: 'bg-slate-900 border-teal-500/80 text-white shadow-lg shadow-slate-900/20',
    iconWrap: 'bg-teal-500/20 text-teal-300',
    title: 'text-white',
    detail: 'text-slate-300',
    bar: 'bg-teal-400',
    Icon: Cpu,
  },
  'firmware-parsed': {
    container: 'bg-white border-teal-500 text-slate-900 shadow-lg shadow-slate-900/10',
    iconWrap: 'bg-teal-50 text-teal-700',
    title: 'text-slate-900',
    detail: 'text-slate-600',
    bar: 'bg-teal-600',
    Icon: FileCheck2,
  },
  'burn-pass': {
    container: 'bg-emerald-600 border-emerald-400 text-white shadow-xl shadow-emerald-900/25',
    iconWrap: 'bg-white/20 text-white',
    title: 'text-white',
    detail: 'text-emerald-50',
    bar: 'bg-white',
    Icon: CheckCircle2,
  },
  'burn-fail': {
    container: 'bg-rose-600 border-rose-400 text-white shadow-xl shadow-rose-900/25',
    iconWrap: 'bg-white/20 text-white',
    title: 'text-white',
    detail: 'text-rose-50',
    bar: 'bg-white',
    Icon: XCircle,
  },
  warn: {
    container: 'bg-amber-50 border-amber-400 text-amber-950 shadow-lg shadow-amber-900/10',
    iconWrap: 'bg-amber-200/70 text-amber-800',
    title: 'text-amber-950',
    detail: 'text-amber-800',
    bar: 'bg-amber-500',
    Icon: AlertTriangle,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [edgeFlash, setEdgeFlash] = useState<'pass' | 'fail' | 'detect' | null>(null);
  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (input: ToastInput) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs =
        input.durationMs ??
        (input.kind === 'burn-pass' || input.kind === 'burn-fail' ? 5200 : 3800);

      triggerHaptic(input.kind);

      const shouldFlash =
        input.flashScreen ??
        (input.kind === 'burn-pass' ||
          input.kind === 'burn-fail' ||
          input.kind === 'ic-detected');

      if (shouldFlash) {
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        setEdgeFlash(
          input.kind === 'burn-pass'
            ? 'pass'
            : input.kind === 'burn-fail'
              ? 'fail'
              : 'detect'
        );
        flashTimerRef.current = setTimeout(() => setEdgeFlash(null), 850);
      }

      setToasts((prev) => [{ ...input, id, durationMs }, ...prev].slice(0, 3));

      const timer = setTimeout(() => {
        dismiss(id);
      }, durationMs);
      timersRef.current.set(id, timer);
    },
    [dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}

      {/* High-visibility peripheral edge flash for noisy shop-floor environments */}
      {edgeFlash && (
        <div
          key={edgeFlash}
          aria-hidden="true"
          className={`fixed inset-0 z-40 pointer-events-none border-[5px] animate-edge-flash ${
            edgeFlash === 'pass'
              ? 'border-emerald-500/80'
              : edgeFlash === 'fail'
                ? 'border-rose-500/85'
                : 'border-teal-500/70'
          }`}
        />
      )}

      {/* Stacked Toast Region: top-center on phones, top-right on desktop */}
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed top-16 inset-x-3 sm:left-auto sm:right-5 sm:w-[370px] z-50 pointer-events-none flex flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const style = KIND_STYLES[toast.kind];
          const Icon = style.Icon;
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto relative overflow-hidden rounded-xl border-2 px-3.5 py-3 animate-toast-in ${style.container}`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${style.iconWrap}`}
                >
                  <Icon className="w-5 h-5" />
                </div>

                <div className="min-w-0 flex-1 pt-0.5">
                  <div className={`text-sm font-semibold leading-snug ${style.title}`}>
                    {toast.title}
                  </div>
                  {toast.detail && (
                    <div
                      className={`text-xs font-mono leading-relaxed mt-0.5 break-words ${style.detail}`}
                    >
                      {toast.detail}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="p-1 rounded-md opacity-70 hover:opacity-100 shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Auto-dismiss countdown progress bar */}
              <div
                style={{ animationDuration: `${toast.durationMs}ms` }}
                className={`absolute bottom-0 inset-x-0 h-1 opacity-70 origin-left animate-toast-bar ${style.bar}`}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used inside a ToastProvider');
  }
  return ctx;
}
