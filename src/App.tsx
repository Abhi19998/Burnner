import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cpu, History, Layers, Moon, Smartphone, Sun, Unlock, Wifi, Zap } from 'lucide-react';
import { ALL_CHIPS } from './data/chips';
import { CompatibilityView } from './components/CompatibilityView';
import { DecryptView } from './components/DecryptView';
import { MecMergerView } from './components/MecMergerView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { QuickBurnView } from './components/QuickBurnView';
import { RecordsView } from './components/RecordsView';
import { ToastProvider, useToast } from './components/ToastProvider';
import { WebConnectModal } from './components/WebConnectModal';
import { WorkbenchView } from './components/WorkbenchView';
import {
  DEFAULT_DES_KEY,
  parseFirmwareFile,
  type ParsedFirmware,
} from './lib/firmwareEngine';
import { hardwareTransport, type ConnectedDevice } from './lib/hardwareTransport';
import { I18N } from './lib/i18n';
import {
  loadLanguage,
  loadTheme,
  loadWebConnectEnabled,
  saveLanguage,
  saveTheme,
  saveWebConnectEnabled,
  type AppLang,
  type AppTheme,
} from './lib/storage';
import {
  base64ToUint8,
  buildWebConnectUrls,
  fetchWebConnectNetworkInfo,
  isNativeAndroidApk,
  isOpenedViaLanIp,
  startNativeWebConnectServer,
  stopNativeWebConnectServer,
  webConnectClient,
  type RemoteExecRequest,
  type RemoteProgressEvent,
  type RemoteResultEvent,
  type RemoteToolSnapshot,
  type WebConnectNetworkInfo,
  type WebConnectPeer,
  type WebConnectSharedFirmware,
  type WebConnectStatus,
} from './lib/webConnect';

type ActiveTab = 'quick' | 'workbench' | 'decrypt' | 'merger' | 'compat' | 'records';

function toToolSnapshot(dev: ConnectedDevice | null): RemoteToolSnapshot | null {
  if (!dev) return null;
  return {
    connected: true,
    toolName: dev.name,
    transport: dev.transport,
    detail: dev.details,
  };
}

function AppShell() {
  const { notify } = useToast();
  const [activeTab, setActiveTab] = useState<ActiveTab>('quick');
  const [lang, setLang] = useState<AppLang>(() => loadLanguage());
  const [theme, setTheme] = useState<AppTheme>(() => loadTheme());
  const [selectedChipId, setSelectedChipId] = useState<string>('24C16');
  const [connectedDevice, setConnectedDevice] = useState<ConnectedDevice | null>(null);
  const [firmware, setFirmware] = useState<ParsedFirmware | null>(null);
  const [readbackBuffer, setReadbackBuffer] = useState<Uint8Array | null>(null);
  const [recordsTick, setRecordsTick] = useState(0);

  // WebConnect state — auto-enabled when opened in PC Chrome via a Wi-Fi LAN IP
  const [webConnectEnabled, setWebConnectEnabled] = useState<boolean>(() => {
    if (isOpenedViaLanIp()) return true;
    return loadWebConnectEnabled();
  });
  const [webConnectStatus, setWebConnectStatus] = useState<WebConnectStatus>('off');
  const [webConnectPeers, setWebConnectPeers] = useState<WebConnectPeer[]>([]);
  const [webConnectSelfId, setWebConnectSelfId] = useState<string | null>(null);
  const [networkInfo, setNetworkInfo] = useState<WebConnectNetworkInfo | null>(null);
  const [webConnectOpen, setWebConnectOpen] = useState(false);

  // Remote execution live listeners for QuickBurnView
  const [remoteProgressEvent, setRemoteProgressEvent] = useState<RemoteProgressEvent | null>(null);
  const [remoteResultEvent, setRemoteResultEvent] = useState<RemoteResultEvent | null>(null);

  const connectedDeviceRef = useRef<ConnectedDevice | null>(connectedDevice);
  connectedDeviceRef.current = connectedDevice;
  const selectedChipIdRef = useRef<string>(selectedChipId);
  selectedChipIdRef.current = selectedChipId;
  const firmwareRef = useRef<ParsedFirmware | null>(firmware);
  firmwareRef.current = firmware;

  const t = I18N[lang];

  // Apply Dark / Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#0f766e');
    }
  }, [theme]);

  const refreshNetworkInfo = useCallback(() => {
    fetchWebConnectNetworkInfo().then(setNetworkInfo);
  }, []);

  useEffect(() => {
    refreshNetworkInfo();
  }, [refreshNetworkInfo]);

  // Execute an incoming Read/Burn request from a paired Phone on this PC's connected USB tool
  const handleIncomingRemoteExec = useCallback(
    async (req: RemoteExecRequest) => {
      const dev = connectedDeviceRef.current;
      const chip =
        ALL_CHIPS.find((c) => c.name === req.chipName || c.id === req.chipName) ??
        ALL_CHIPS.find((c) => c.id === selectedChipIdRef.current) ??
        ALL_CHIPS[5];

      if (!dev) {
        webConnectClient.sendRemoteResult({
          requestId: req.requestId,
          toPeerId: req.fromPeerId,
          action: req.action,
          ok: false,
          message: 'No USB programmer is connected on PC Chrome. Click Detect USB Tool first.',
          durationMs: 0,
        });
        return;
      }

      notify({
        kind: 'ic-detected',
        title: `Remote ${req.action.toUpperCase()} · ${chip.name}`,
        detail: `Triggered by ${req.fromLabel} via WebConnect`,
      });

      const t0 = performance.now();
      const forwardProgress = (pct: number) => {
        webConnectClient.sendRemoteProgress(req.requestId, req.fromPeerId, pct, `${req.action.toUpperCase()} ${pct}%`);
      };
      const forwardLog = (text: string) => {
        webConnectClient.sendRemoteProgress(req.requestId, req.fromPeerId, 50, text);
      };

      try {
        if (req.action === 'read') {
          if (dev.transport === 'WEBUSB' && chip.family === 'EEPROM') {
            const bytes = await hardwareTransport.readEepromDirect(chip, forwardProgress, forwardLog);
            const elapsed = Math.round(performance.now() - t0);
            setReadbackBuffer(bytes);
            webConnectClient.sendRemoteResult({
              requestId: req.requestId,
              toPeerId: req.fromPeerId,
              action: 'read',
              ok: true,
              message: `Read ${bytes.length} bytes from ${chip.name} via PC USB`,
              durationMs: elapsed,
              dataBytes: bytes,
            });
            notify({
              kind: 'burn-pass',
              title: `PC USB Read PASS · ${chip.name}`,
              detail: `${bytes.length} bytes sent back to ${req.fromLabel}`,
            });
          } else if (dev.transport === 'PC_BRIDGE') {
            const res = await hardwareTransport.runBridgeCommand(
              {
                action: 'READ',
                chipName: chip.name,
                family: chip.family,
                desktopTool: chip.desktopTool,
                flashBytes: chip.flashBytes,
              },
              forwardProgress,
              forwardLog
            );
            const elapsed = Math.round(performance.now() - t0);
            let readBytes: Uint8Array | undefined;
            if (res.success && res.readbackBase64) {
              try {
                readBytes = base64ToUint8(res.readbackBase64);
                setReadbackBuffer(readBytes);
              } catch {
                // ignore decode error
              }
            }
            webConnectClient.sendRemoteResult({
              requestId: req.requestId,
              toPeerId: req.fromPeerId,
              action: 'read',
              ok: res.success,
              message: res.message,
              durationMs: elapsed,
              checksumHex: res.checksum,
              dataBytes: readBytes,
            });
          } else {
            webConnectClient.sendRemoteResult({
              requestId: req.requestId,
              toPeerId: req.fromPeerId,
              action: 'read',
              ok: false,
              message: `${chip.name} needs Windows PC Bridge (${chip.desktopTool}) on this PC.`,
              durationMs: 0,
            });
          }
          return;
        }

        // BURN action
        const fwBytes = req.firmwareBase64
          ? base64ToUint8(req.firmwareBase64)
          : firmwareRef.current?.binary;
        if (!fwBytes || fwBytes.length === 0) {
          webConnectClient.sendRemoteResult({
            requestId: req.requestId,
            toPeerId: req.fromPeerId,
            action: 'burn',
            ok: false,
            message: 'No firmware bytes received for remote burn.',
            durationMs: 0,
          });
          return;
        }

        if (dev.transport === 'WEBUSB' && chip.family === 'EEPROM') {
          const res = await hardwareTransport.burnAndVerifyEepromDirect(
            chip,
            fwBytes,
            forwardProgress,
            forwardLog
          );
          const elapsed = Math.round(performance.now() - t0);
          setReadbackBuffer(res.readback);
          webConnectClient.sendRemoteResult({
            requestId: req.requestId,
            toPeerId: req.fromPeerId,
            action: 'burn',
            ok: res.verified,
            message: res.verified
              ? `Burn & Verify PASS on PC USB (${elapsed} ms)`
              : `Verify FAIL: ${res.mismatchCount} byte mismatch(es)`,
            durationMs: elapsed,
            dataBytes: res.readback,
          });
          notify({
            kind: res.verified ? 'burn-pass' : 'burn-fail',
            title: res.verified ? `PC USB BURN PASS · ${chip.name}` : `PC USB BURN FAIL · ${chip.name}`,
            detail: `Remote burn from ${req.fromLabel}`,
          });
        } else if (dev.transport === 'PC_BRIDGE') {
          const res = await hardwareTransport.runBridgeCommand(
            {
              action: 'BURN_VERIFY',
              chipName: chip.name,
              family: chip.family,
              desktopTool: chip.desktopTool,
              flashBytes: chip.flashBytes,
              fileName: req.fileName || firmwareRef.current?.fileName || 'firmware.bin',
              firmwareBase64: req.firmwareBase64,
            },
            forwardProgress,
            forwardLog
          );
          const elapsed = Math.round(performance.now() - t0);
          webConnectClient.sendRemoteResult({
            requestId: req.requestId,
            toPeerId: req.fromPeerId,
            action: 'burn',
            ok: res.success,
            message: res.message,
            durationMs: elapsed,
            checksumHex: res.checksum,
          });
        } else {
          webConnectClient.sendRemoteResult({
            requestId: req.requestId,
            toPeerId: req.fromPeerId,
            action: 'burn',
            ok: false,
            message: `${chip.name} needs Windows PC Bridge (${chip.desktopTool}) on this PC.`,
            durationMs: 0,
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'PC USB execution failed.';
        webConnectClient.sendRemoteResult({
          requestId: req.requestId,
          toPeerId: req.fromPeerId,
          action: req.action,
          ok: false,
          message: msg,
          durationMs: Math.round(performance.now() - t0),
        });
      }
    },
    [notify]
  );

  // Wire WebConnect lifecycle (supports both Node Express server & embedded Android APK server)
  useEffect(() => {
    saveWebConnectEnabled(webConnectEnabled);
    let cancelled = false;

    if (!webConnectEnabled) {
      webConnectClient.disconnect();
      if (isNativeAndroidApk()) {
        void stopNativeWebConnectServer().then(() => {
          if (!cancelled) refreshNetworkInfo();
        });
      }
      return () => {
        cancelled = true;
      };
    }

    webConnectClient.setHandlers({
      onStatusChange: (status) => {
        setWebConnectStatus(status);
      },
      onPeersChange: (peers, selfId) => {
        setWebConnectPeers(peers);
        setWebConnectSelfId(selfId);
      },
      onRemoteIcSelect: (chipName) => {
        const match = ALL_CHIPS.find((c) => c.id === chipName || c.name === chipName);
        if (match && match.id !== selectedChipIdRef.current) {
          setSelectedChipId(match.id);
        }
      },
      onRemoteFirmwareSync: async (shared: WebConnectSharedFirmware) => {
        try {
          const bytes = base64ToUint8(shared.base64);
          const copy = new Uint8Array(bytes.byteLength);
          copy.set(bytes);
          const file = new File([copy.buffer], shared.fileName);
          const chip =
            ALL_CHIPS.find((c) => c.id === shared.chipName || c.name === shared.chipName) ??
            ALL_CHIPS.find((c) => c.id === selectedChipIdRef.current) ??
            ALL_CHIPS[5];
          const parsed = await parseFirmwareFile(file, chip, DEFAULT_DES_KEY);
          setFirmware(parsed);
          notify({
            kind: 'firmware-parsed',
            title: `Synced via WebConnect`,
            detail: `${shared.fileName} from ${shared.uploadedBy}`,
          });
        } catch {
          // Ignore malformed synced firmware
        }
      },
      onRemoteExec: handleIncomingRemoteExec,
      onRemoteProgress: (evt) => setRemoteProgressEvent(evt),
      onRemoteResult: (evt) => setRemoteResultEvent(evt),
    });

    const bootWebConnect = async () => {
      if (isNativeAndroidApk()) {
        const info = await startNativeWebConnectServer(8080);
        if (cancelled) return;
        if (info) {
          setNetworkInfo(info);
          webConnectClient.connect(
            toToolSnapshot(connectedDeviceRef.current),
            `ws://127.0.0.1:${info.port}/ws/webconnect`
          );
          return;
        }
      }
      webConnectClient.connect(toToolSnapshot(connectedDeviceRef.current));
      refreshNetworkInfo();
    };

    void bootWebConnect();

    return () => {
      cancelled = true;
      webConnectClient.disconnect();
    };
  }, [webConnectEnabled, handleIncomingRemoteExec, notify, refreshNetworkInfo]);

  // Publish local USB tool changes to WebConnect peers
  useEffect(() => {
    if (webConnectEnabled && webConnectStatus === 'connected') {
      webConnectClient.publishTool(toToolSnapshot(connectedDevice));
    }
  }, [connectedDevice, webConnectEnabled, webConnectStatus]);

  const handleSelectChipId = useCallback(
    (id: string) => {
      setSelectedChipId(id);
      if (webConnectEnabled && webConnectStatus === 'connected') {
        webConnectClient.syncIcSelection(id);
      }
    },
    [webConnectEnabled, webConnectStatus]
  );

  const handleFirmwareUploaded = useCallback(
    (fw: ParsedFirmware | null, rawFileBytes?: Uint8Array) => {
      setFirmware(fw);
      if (fw && rawFileBytes && webConnectEnabled && webConnectStatus === 'connected') {
        webConnectClient.syncFirmware(fw.fileName, rawFileBytes, selectedChipIdRef.current);
      }
    },
    [webConnectEnabled, webConnectStatus]
  );

  const remoteToolPeer = useMemo(
    () => webConnectPeers.find((p) => p.id !== webConnectSelfId && p.tool?.connected) ?? null,
    [webConnectPeers, webConnectSelfId]
  );

  const remotePeerCount = useMemo(
    () => webConnectPeers.filter((p) => p.id !== webConnectSelfId).length,
    [webConnectPeers, webConnectSelfId]
  );

  const primaryWebConnectUrl = useMemo(() => {
    const urls = buildWebConnectUrls(networkInfo);
    return urls.primaryLanUrl ?? urls.remoteOriginUrl;
  }, [networkInfo]);

  const handleToggleLang = () => {
    const next: AppLang = lang === 'en' ? 'zh' : 'en';
    setLang(next);
    saveLanguage(next);
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const navItems: Array<{ id: ActiveTab; label: string; mobileLabel: string; icon: typeof Cpu }> = [
    { id: 'quick', label: t.navQuickBurn, mobileLabel: lang === 'zh' ? '烧录' : 'Burn', icon: Zap },
    { id: 'workbench', label: t.navWorkbench, mobileLabel: lang === 'zh' ? '高级' : 'Pro', icon: Cpu },
    { id: 'decrypt', label: t.navDecrypt, mobileLabel: lang === 'zh' ? '解密' : 'Decrypt', icon: Unlock },
    { id: 'merger', label: t.navMerger, mobileLabel: lang === 'zh' ? '合成' : 'Merge', icon: Layers },
    { id: 'compat', label: t.navCompat, mobileLabel: lang === 'zh' ? '设备' : 'Setup', icon: Smartphone },
    { id: 'records', label: t.navRecords, mobileLabel: lang === 'zh' ? '记录' : 'Log', icon: History },
  ];

  return (
    <div className="min-h-dvh flex flex-col bg-[#F8FAFC] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Offline Banner */}
      <OfflineIndicator message={t.offlineBanner} />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 pt-safe bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-14 px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('quick')}
            className="flex items-center gap-2 shrink-0 cursor-pointer"
          >
            <img src="/icon.svg" alt="MES Burn" className="w-7 h-7 rounded-md shrink-0" />
            <div className="leading-tight text-left">
              <span className="font-semibold text-sm tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
                {t.appName}
              </span>
              <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 ml-1.5 font-mono">
                V2.6 Web
              </span>
            </div>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Zone 3: WebConnect + Theme Toggle + Language Switch + PWA Install */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setWebConnectOpen(true)}
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                webConnectEnabled
                  ? 'border-teal-500/70 bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
              }`}
              title="Wi-Fi WebConnect (Phone ↔ PC Chrome)"
            >
              <Wifi className={`w-3.5 h-3.5 ${webConnectEnabled ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'}`} />
              <span className="hidden sm:inline">{t.webConnect}</span>
              {webConnectEnabled && (
                <span className="font-mono text-[11px] font-semibold">
                  {remotePeerCount > 0 ? `${remotePeerCount + 1}` : 'ON'}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-amber-300 shrink-0 cursor-pointer"
              title={theme === 'dark' ? t.lightTheme : t.darkTheme}
              aria-label={theme === 'dark' ? t.lightTheme : t.darkTheme}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleToggleLang}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch English / 中文"
            >
              {lang === 'en' ? '中文' : 'EN'}
            </button>
            <PWAInstallButton label={t.installApp} />
          </div>
        </div>
      </header>

      {/* Main Scrollable Content */}
      <main className="flex-1 pb-20 md:pb-8">
        {activeTab === 'quick' && (
          <QuickBurnView
            t={t}
            selectedChipId={selectedChipId}
            onSelectChipId={handleSelectChipId}
            connectedDevice={connectedDevice}
            onDeviceChange={setConnectedDevice}
            firmware={firmware}
            onFirmwareChange={handleFirmwareUploaded}
            readbackBuffer={readbackBuffer}
            onReadbackChange={setReadbackBuffer}
            onRecordAdded={() => setRecordsTick((n) => n + 1)}
            onOpenAdvanced={() => setActiveTab('workbench')}
            webConnectEnabled={webConnectEnabled}
            webConnectUrl={primaryWebConnectUrl}
            webConnectPeersCount={remotePeerCount}
            remoteToolPeer={remoteToolPeer}
            remoteProgressEvent={remoteProgressEvent}
            remoteResultEvent={remoteResultEvent}
            onOpenWebConnect={() => setWebConnectOpen(true)}
          />
        )}
        {activeTab === 'workbench' && (
          <WorkbenchView
            t={t}
            selectedChipId={selectedChipId}
            onSelectChipId={handleSelectChipId}
            connectedDevice={connectedDevice}
            onDeviceChange={setConnectedDevice}
            firmware={firmware}
            onFirmwareChange={(fw) => setFirmware(fw)}
            readbackBuffer={readbackBuffer}
            onReadbackChange={setReadbackBuffer}
            onRecordAdded={() => setRecordsTick((n) => n + 1)}
            onOpenCompat={() => setActiveTab('compat')}
          />
        )}
        {activeTab === 'decrypt' && (
          <DecryptView
            t={t}
            selectedChipId={selectedChipId}
            onSendToBurn={(fw, chipId) => {
              if (chipId) handleSelectChipId(chipId);
              setFirmware(fw);
              setActiveTab('quick');
            }}
          />
        )}
        {activeTab === 'merger' && (
          <MecMergerView t={t} onRecordAdded={() => setRecordsTick((n) => n + 1)} />
        )}
        {activeTab === 'compat' && (
          <CompatibilityView
            t={t}
            onJumpToChip={(chipId) => {
              handleSelectChipId(chipId);
              setActiveTab('quick');
            }}
          />
        )}
        {activeTab === 'records' && <RecordsView t={t} refreshTick={recordsTick} />}
      </main>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-6 h-14">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon
                  className={`w-4 h-4 ${
                    active
                      ? 'text-teal-600 dark:text-teal-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span>{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Wi-Fi WebConnect Modal */}
      <WebConnectModal
        open={webConnectOpen}
        onClose={() => setWebConnectOpen(false)}
        enabled={webConnectEnabled}
        onToggleEnabled={(next) => {
          setWebConnectEnabled(next);
          if (next) refreshNetworkInfo();
        }}
        status={webConnectStatus}
        peers={webConnectPeers}
        selfId={webConnectSelfId}
        networkInfo={networkInfo}
        onRefreshNetworkInfo={refreshNetworkInfo}
        lang={lang}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppShell />
    </ToastProvider>
  );
}
