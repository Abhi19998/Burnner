import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

const isNativeCapacitorApp =
  typeof window !== 'undefined' &&
  Boolean(
    (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
  );

if (isNativeCapacitorApp) {
  // Native Android APK already bundles all assets offline inside assets/public.
  // Clear any legacy Service Worker caches so APK upgrades never serve stale JS/HTML.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        for (const reg of regs) {
          void reg.unregister();
        }
      })
      .catch(() => {});
  }
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => {
        for (const k of keys) {
          if (k.includes('workbox') || k.includes('precache')) {
            void caches.delete(k);
          }
        }
      })
      .catch(() => {});
  }
} else {
  // Register Service Worker in browsers for PWA installability and offline support
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore SW registration restrictions in sandboxed iframes
    },
  });
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('MES Burn UI Error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-dvh bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-slate-900 p-5 space-y-3">
            <h1 className="text-base font-semibold text-white">MES Burn Recovery</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              The interface hit an unexpected error during startup. Tap Reload to recover.
            </p>
            <pre className="text-[11px] font-mono text-rose-300 bg-slate-950 border border-slate-800 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
              {this.state.error.message || String(this.state.error)}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full h-10 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
