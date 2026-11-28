import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Laptop,
  RefreshCw,
  Smartphone,
  Usb,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  buildWebConnectUrls,
  type WebConnectNetworkInfo,
  type WebConnectPeer,
  type WebConnectStatus,
} from '../lib/webConnect';

interface WebConnectModalProps {
  open: boolean;
  onClose: () => void;
  enabled: boolean;
  onToggleEnabled: (next: boolean) => void;
  status: WebConnectStatus;
  peers: WebConnectPeer[];
  selfId: string | null;
  networkInfo: WebConnectNetworkInfo | null;
  onRefreshNetworkInfo: () => void;
  lang: 'en' | 'zh';
}

export function WebConnectModal({
  open,
  onClose,
  enabled,
  onToggleEnabled,
  status,
  peers,
  selfId,
  networkInfo,
  onRefreshNetworkInfo,
  lang,
}: WebConnectModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!open) return null;

  const isZh = lang === 'zh';
  const urls = buildWebConnectUrls(networkInfo);
  const displayUrl = urls.primaryLanUrl ?? urls.remoteOriginUrl;
  const showSecondaryOrigin =
    Boolean(urls.primaryLanUrl) &&
    Boolean(urls.remoteOriginUrl) &&
    urls.remoteOriginUrl !== urls.primaryLanUrl;

  const copyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const remotePeers = peers.filter((p) => p.id !== selfId);
  const selfPeer = peers.find((p) => p.id === selfId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wi-Fi WebConnect"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                enabled
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {enabled ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                {isZh ? 'Wi-Fi 网页互联 (WebConnect)' : 'Wi-Fi WebConnect (Phone ↔ PC Chrome)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isZh
                  ? '手机与电脑同一 Wi-Fi 下，电脑 Chrome 输入 IP 直接连接（无需配对码）'
                  : 'Enter the Wi-Fi IP in PC Chrome on the same network — auto-connects with no code'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Master Toggle Row */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
            <div>
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isZh ? '启用 WebConnect' : 'WebConnect Server'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {!enabled
                  ? isZh
                    ? '关闭状态 — 开启后启动局域网服务供电脑 Chrome 访问'
                    : 'Off — Turn ON to start the Wi-Fi server for PC Chrome'
                  : status === 'connected'
                    ? isZh
                      ? `已在线 · ${peers.length} 台设备已连接`
                      : `Online · ${peers.length} device(s) connected`
                    : status === 'reconnecting'
                      ? isZh
                        ? '正在重新连接...'
                        : 'Reconnecting to WebConnect server...'
                      : isZh
                        ? '正在启动...'
                        : 'Starting Wi-Fi server...'}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={enabled}
              onClick={() => onToggleEnabled(!enabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                enabled ? 'bg-teal-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  enabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {enabled && (
            <>
              {/* IP Address URL Box */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {isZh ? '在电脑 Chrome 地址栏输入此 IP 地址' : 'Enter this IP Address in PC Chrome'}
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshNetworkInfo}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>{isZh ? '刷新 IP' : 'Refresh IP'}</span>
                  </button>
                </div>

                {displayUrl ? (
                  <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 text-slate-100">
                    <code className="flex-1 text-sm sm:text-base font-mono font-semibold text-teal-300 break-all select-all px-1">
                      {displayUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyText(displayUrl, 'primary')}
                      className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-medium shrink-0 cursor-pointer"
                    >
                      {copiedKey === 'primary' ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>{isZh ? '已复制' : 'Copied'}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>{isZh ? '复制' : 'Copy'}</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-xs text-amber-800 dark:text-amber-300">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">
                        {isZh ? '未检测到局域网 Wi-Fi IP 地址' : 'No Wi-Fi LAN IP detected'}
                      </div>
                      <p className="mt-0.5 text-amber-700 dark:text-amber-300/90">
                        {isZh
                          ? '请将手机连接到与电脑相同的 Wi-Fi（或开启热点），然后点击右上角“刷新 IP”。'
                          : 'Connect your phone to the same Wi-Fi network (or enable mobile hotspot), then tap Refresh IP.'}
                      </p>
                    </div>
                  </div>
                )}

                {/* Additional LAN IPs if multiple adapters exist */}
                {urls.allLanUrls.length > 1 && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {urls.allLanUrls.slice(1).map((altUrl) => (
                      <button
                        key={altUrl}
                        type="button"
                        onClick={() => copyText(altUrl, altUrl)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:border-teal-500 cursor-pointer"
                      >
                        <span>{altUrl}</span>
                        {copiedKey === altUrl ? (
                          <Check className="w-3 h-3 text-teal-600" />
                        ) : (
                          <Copy className="w-3 h-3 text-slate-400" />
                        )}
                      </button>
                    ))}
                  </div>
                )}

                {showSecondaryOrigin && urls.remoteOriginUrl && (
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs">
                    <span className="text-slate-500 dark:text-slate-400 truncate font-mono">
                      {isZh ? '当前域名链接: ' : 'Direct URL: '}
                      <span className="text-slate-800 dark:text-slate-200">{urls.remoteOriginUrl}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText(urls.remoteOriginUrl!, 'origin')}
                      className="text-teal-700 dark:text-teal-400 font-medium shrink-0 hover:underline cursor-pointer"
                    >
                      {copiedKey === 'origin' ? (isZh ? '已复制' : 'Copied') : isZh ? '复制' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>

              {/* Connected Peers & PC USB Tool Status */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {isZh ? '已连接设备与 USB 工具状态' : 'Connected Devices & PC USB Tool'}
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden bg-white dark:bg-slate-900">
                  {selfPeer && (
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {selfPeer.role === 'pc' ? (
                          <Laptop className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                        ) : (
                          <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {selfPeer.deviceLabel} ({isZh ? '本机' : 'This device'})
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {selfPeer.tool?.connected
                              ? `USB: ${selfPeer.tool.toolName}`
                              : isZh
                                ? '本机未连接 USB 烧录器'
                                : 'No local USB tool connected'}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400 shrink-0">
                        ONLINE
                      </span>
                    </div>
                  )}

                  {remotePeers.length === 0 ? (
                    <div className="px-3.5 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      {isZh
                        ? '等待电脑 Chrome 打开上面的 IP 地址自动连接...'
                        : 'Waiting for PC Chrome to open the IP address above...'}
                    </div>
                  ) : (
                    remotePeers.map((peer) => (
                      <div
                        key={peer.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-emerald-50/40 dark:bg-emerald-950/20"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {peer.role === 'pc' ? (
                            <Laptop className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          ) : (
                            <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {peer.deviceLabel}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1 mt-0.5 truncate">
                              <Usb className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                              <span className="truncate">
                                {peer.tool?.connected
                                  ? `${peer.tool.toolName} (${peer.tool.transport})`
                                  : isZh
                                    ? '已连接 — 请在电脑 Chrome 点击“检测烧录器”'
                                    : 'Connected — click Detect Tool in PC Chrome'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-[11px] font-mono shrink-0 ${
                            peer.tool?.connected
                              ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {peer.tool?.connected ? 'USB READY' : 'LINKED'}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Quick Guide + PC Chrome HTTP WebUSB tip */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/70 p-3.5 text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
                <div className="font-semibold text-slate-800 dark:text-slate-100">
                  {isZh ? '局域网电脑使用步骤:' : 'How Phone ↔ PC Chrome WebConnect works:'}
                </div>
                <ol className="list-decimal list-inside space-y-1">
                  <li>
                    {isZh
                      ? '手机与电脑连接同一个 Wi-Fi，保持本页 WebConnect 开启。'
                      : 'Connect both your phone and PC to the same Wi-Fi with WebConnect ON.'}
                  </li>
                  <li>
                    {isZh
                      ? '在电脑 Chrome 输入上方 IP 地址，打开即自动联机（无需配对码）。'
                      : 'Type the IP address above into PC Chrome — it opens and connects automatically.'}
                  </li>
                  <li>
                    {isZh
                      ? '将 USB 烧录器插到电脑并在 Chrome 点击“检测烧录器”即可读写烧录。'
                      : 'Plug your USB programmer into the PC and click Detect Tool in Chrome.'}
                  </li>
                </ol>
                {displayUrl && displayUrl.startsWith('http://') && (
                  <div className="pt-1.5 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                    {isZh ? (
                      <>
                        提示：如果电脑 Chrome 限制 HTTP 网页访问 USB，请在电脑 Chrome 打开{' '}
                        <code className="font-mono text-slate-700 dark:text-slate-200">
                          chrome://flags/#unsafely-treat-insecure-origin-as-secure
                        </code>{' '}
                        并填入 <code className="font-mono text-teal-700 dark:text-teal-400">{displayUrl}</code> 后重启 Chrome。
                      </>
                    ) : (
                      <>
                        PC Chrome USB tip: If Chrome blocks WebUSB on plain HTTP LAN IPs, open{' '}
                        <code className="font-mono text-slate-700 dark:text-slate-200">
                          chrome://flags/#unsafely-treat-insecure-origin-as-secure
                        </code>{' '}
                        on your PC, add <code className="font-mono text-teal-700 dark:text-teal-400">{displayUrl}</code>, and relaunch Chrome.
                      </>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
