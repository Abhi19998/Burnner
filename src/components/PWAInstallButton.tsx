import { useState } from 'react';
import { Download, Share, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ label }: { label: string }) {
  const { canInstall, hasNativePrompt, isIOS, promptInstall } = usePWAInstall();
  const [showIosModal, setShowIosModal] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      await promptInstall();
    } else if (isIOS) {
      setShowIosModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
      >
        <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
        <span>{label}</span>
      </button>

      {showIosModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Install on iPhone / iPad</h3>
              <button
                type="button"
                onClick={() => setShowIosModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
              Add MES Burn to your Home Screen for full-screen mobile access and offline firmware verification:
            </p>
            <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200 mb-5">
              <li className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">1.</span>
                <span>Tap the Safari Share button</span>
                <Share className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              </li>
              <li className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">2.</span>
                <span>Scroll down and select &ldquo;Add to Home Screen&rdquo;.</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400">3.</span>
                <span>Tap &ldquo;Add&rdquo; in the top right corner.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              className="w-full h-11 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-medium transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export function OfflineIndicator({ message }: { message: string }) {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="bg-amber-50 dark:bg-amber-950/70 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
      <WifiOff className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
