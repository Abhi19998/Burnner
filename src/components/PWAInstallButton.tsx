import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MoreVertical,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton({ label }: { label: string }) {
  const { canInstall, hasNativePrompt, isIOS, isAndroid, isInIframe, promptInstall } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!canInstall) return null;

  const handleClick = async () => {
    if (hasNativePrompt) {
      const accepted = await promptInstall();
      if (!accepted) {
        setShowGuideModal(true);
      }
    } else {
      setShowGuideModal(true);
    }
  };

  const handleCopyAppUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin + '/');
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
          hasNativePrompt
            ? 'bg-teal-600 hover:bg-teal-700 text-white border border-teal-600'
            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
        }`}
        title="Install MES Burn Android / Mobile App"
      >
        <Download className={`w-3.5 h-3.5 ${hasNativePrompt ? 'text-white' : 'text-teal-600 dark:text-teal-400'}`} />
        <span className="hidden xs:inline sm:inline">{label}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install MES Burn App"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {isIOS ? 'Install on iPhone / iPad' : 'Install MES Burn Android App'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Full-screen offline app · USB-OTG &amp; WebConnect ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {hasNativePrompt && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await promptInstall();
                  if (ok) setShowGuideModal(false);
                }}
                className="w-full h-11 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Install Now (1-Tap Android App)</span>
              </button>
            )}

            {isIOS ? (
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-200">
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
            ) : (
              <div className="space-y-3">
                {isInIframe && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                    Android Chrome requires opening the app URL directly in a normal Chrome tab (outside embedded
                    previews) to install it as an Android app.
                  </div>
                )}

                <ol className="space-y-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                      1.
                    </span>
                    <span>
                      Open this app link in <strong>Google Chrome on your Android phone</strong>
                      {isAndroid ? ' (direct tab)' : ''}.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                      2.
                    </span>
                    <span className="inline-flex flex-wrap items-center gap-1">
                      Tap the top-right Chrome menu <MoreVertical className="w-3.5 h-3.5 inline text-teal-600 dark:text-teal-400" /> and select{' '}
                      <strong>&ldquo;Install app&rdquo;</strong> (or <strong>&ldquo;Add to Home screen&rdquo;</strong>).
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5">
                      3.
                    </span>
                    <span>
                      Tap <strong>Install</strong> — Android installs MES Burn to your app drawer with its own icon,
                      full-screen window, offline firmware engine, and USB-OTG support.
                    </span>
                  </li>
                </ol>

                {/* Copy App URL box */}
                <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <code className="flex-1 text-[11px] font-mono text-slate-700 dark:text-teal-300 truncate px-1 select-all">
                    {typeof window !== 'undefined' ? window.location.origin + '/' : '/'}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyAppUrl}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 text-white text-xs font-medium shrink-0 cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer"
            >
              Done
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
