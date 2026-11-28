import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileUp,
  Laptop,
  Play,
  RefreshCw,
  Search,
  Server,
  Unplug,
  Usb,
  Wifi,
  X,
} from 'lucide-react';
import { ALL_CHIPS, PROGRAMMERS, formatBytes, type ChipSpec } from '../data/chips';
import {
  DEFAULT_DES_KEY,
  parseFirmwareFile,
  type ParsedFirmware,
} from '../lib/firmwareEngine';
import {
  generateWindowsBridgeScript,
  hardwareTransport,
  type ConnectedDevice,
} from '../lib/hardwareTransport';
import {
  appendBurnRecord,
  consumeQuotaBurn,
  getOrCreateQuotaEntry,
  loadBridgeUrl,
  saveBridgeUrl,
} from '../lib/storage';
import type { Translations } from '../lib/i18n';
import {
  base64ToUint8,
  webConnectClient,
  type RemoteProgressEvent,
  type RemoteResultEvent,
  type WebConnectPeer,
} from '../lib/webConnect';
import { saveBytesToDevice, saveTextToDevice } from '../lib/fileDownload';
import { useToast } from './ToastProvider';

interface QuickBurnViewProps {
  t: Translations;
  selectedChipId: string;
  onSelectChipId: (id: string) => void;
  connectedDevice: ConnectedDevice | null;
  onDeviceChange: (dev: ConnectedDevice | null) => void;
  firmware: ParsedFirmware | null;
  onFirmwareChange: (fw: ParsedFirmware | null, rawFileBytes?: Uint8Array) => void;
  readbackBuffer: Uint8Array | null;
  onReadbackChange: (buf: Uint8Array | null) => void;
  onRecordAdded: () => void;
  onOpenAdvanced: () => void;
  webConnectEnabled: boolean;
  webConnectUrl: string | null;
  webConnectPeersCount: number;
  remoteToolPeer: WebConnectPeer | null;
  remoteProgressEvent: RemoteProgressEvent | null;
  remoteResultEvent: RemoteResultEvent | null;
  onOpenWebConnect: () => void;
}

export function QuickBurnView({
  t,
  selectedChipId,
  onSelectChipId,
  connectedDevice,
  onDeviceChange,
  firmware,
  onFirmwareChange,
  readbackBuffer,
  onReadbackChange,
  onRecordAdded,
  onOpenAdvanced,
  webConnectEnabled,
  webConnectUrl,
  webConnectPeersCount,
  remoteToolPeer,
  remoteProgressEvent,
  remoteResultEvent,
  onOpenWebConnect,
}: QuickBurnViewProps) {
  const [chipSearch, setChipSearch] = useState('');
  const [chipOpen, setChipOpen] = useState(false);
  const [showBridgeInput, setShowBridgeInput] = useState(false);
  const otgCaps = useMemo(() => hardwareTransport.getCapabilities(), []);
  const [bridgeUrl, setBridgeUrl] = useState(() => {
    const saved = loadBridgeUrl();
    if (!otgCaps.isAndroid && !otgCaps.isIos && saved === 'ws://192.168.1.100:8765') {
      return 'ws://127.0.0.1:8765';
    }
    return saved;
  });
  const [copiedFlag, setCopiedFlag] = useState<'flag' | 'origin' | null>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<{
    level: 'idle' | 'info' | 'success' | 'warn' | 'error';
    text: string;
  }>({
    level: 'idle',
    text: '',
  });

  const pendingRemoteReqIdRef = useRef<string | null>(null);
  const { notify } = useToast();

  const selectedChip: ChipSpec = useMemo(
    () => ALL_CHIPS.find((c) => c.id === selectedChipId) ?? ALL_CHIPS[5],
    [selectedChipId]
  );

  const isMobilePhone = otgCaps.isAndroid || otgCaps.isIos || otgCaps.hasNativeAndroidUsb;

  const directOtgPlan = useMemo(
    () =>
      connectedDevice?.transport === 'WEBUSB'
        ? hardwareTransport.getDirectOtgPlan(selectedChip)
        : null,
    [connectedDevice, selectedChip]
  );

  const setLog = (text: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setStatus({ level, text });
  };

  // Handle remote progress events coming from PC Chrome
  useEffect(() => {
    if (!remoteProgressEvent) return;
    if (pendingRemoteReqIdRef.current !== remoteProgressEvent.requestId) return;
    setProgress(remoteProgressEvent.pct);
    if (remoteProgressEvent.stage) {
      setStatus({ level: 'info', text: `PC Chrome: ${remoteProgressEvent.stage}` });
    }
  }, [remoteProgressEvent]);

  // Handle remote result events coming from PC Chrome
  useEffect(() => {
    if (!remoteResultEvent) return;
    if (pendingRemoteReqIdRef.current !== remoteResultEvent.requestId) return;
    pendingRemoteReqIdRef.current = null;
    setIsBusy(false);
    setProgress(remoteResultEvent.ok ? 100 : 0);
    setStatus({
      level: remoteResultEvent.ok ? 'success' : 'error',
      text: remoteResultEvent.message,
    });

    if (remoteResultEvent.dataBase64) {
      try {
        onReadbackChange(base64ToUint8(remoteResultEvent.dataBase64));
      } catch {
        // ignore decode error
      }
    }

    if (remoteResultEvent.ok && remoteResultEvent.action === 'burn' && firmware?.meg) {
      consumeQuotaBurn(firmware.meg.packageKey);
    }

    appendBurnRecord({
      chipName: selectedChip.name,
      family: selectedChip.family,
      action: remoteResultEvent.action === 'burn' ? 'BURN_VERIFY' : 'READ',
      transport: 'PC_BRIDGE',
      fileName:
        remoteResultEvent.action === 'burn'
          ? firmware?.fileName ?? 'remote.bin'
          : `${selectedChip.name}_pc_read.bin`,
      checksumSummary:
        remoteResultEvent.checksumHex ||
        (remoteResultEvent.action === 'burn' ? firmware?.primaryChecksum ?? 'PC USB' : 'PC USB Read'),
      status: remoteResultEvent.ok ? 'PASS' : 'FAIL',
      durationMs: remoteResultEvent.durationMs,
      note: `WebConnect PC USB: ${remoteResultEvent.message}`,
    });
    onRecordAdded();

    notify({
      kind: remoteResultEvent.ok ? 'burn-pass' : 'burn-fail',
      title: remoteResultEvent.ok
        ? `${remoteResultEvent.action === 'burn' ? 'PC BURN PASS' : 'PC READ PASS'} · ${selectedChip.name}`
        : `${remoteResultEvent.action === 'burn' ? 'PC BURN FAIL' : 'PC READ FAIL'} · ${selectedChip.name}`,
      detail: remoteResultEvent.message,
    });
  }, [remoteResultEvent, firmware, selectedChip, onReadbackChange, onRecordAdded, notify]);

  const autoSelectChipForDevice = (dev: ConnectedDevice): ChipSpec => {
    const families =
      dev.supportedFamilies && dev.supportedFamilies.length > 0
        ? dev.supportedFamilies
        : dev.programmerId
          ? PROGRAMMERS.find((p) => p.id === dev.programmerId)?.families ?? []
          : [];
    if (families.length > 0 && !families.includes(selectedChip.family)) {
      const suggested = ALL_CHIPS.find((c) => families.includes(c.family));
      if (suggested) {
        onSelectChipId(suggested.id);
        return suggested;
      }
    }
    return selectedChip;
  };

  // Auto-detect already-permitted OTG/USB programmer on mount and listen to USB plug/unplug events
  useEffect(() => {
    let mounted = true;
    if (!connectedDevice && otgCaps.hasWebUsb) {
      hardwareTransport
        .scanAuthorizedOtgDevices((text, level) => {
          if (mounted) setStatus({ level: level ?? 'info', text });
        })
        .then((dev) => {
          if (mounted && dev) {
            onDeviceChange(dev);
            const matchedChip = autoSelectChipForDevice(dev);
            notify({
              kind: 'ic-detected',
              title: `Tool & IC Ready: ${matchedChip.name}`,
              detail: `${dev.name}${dev.vidHex ? ` (${dev.vidHex}:${dev.pidHex})` : ''}`,
            });
          }
        });
    }

    const unsubscribe = hardwareTransport.subscribeOtgHotplug(
      (dev) => {
        if (!mounted) return;
        onDeviceChange(dev);
        const matchedChip = autoSelectChipForDevice(dev);
        notify({
          kind: 'ic-detected',
          title: `USB Tool Detected · ${matchedChip.name}`,
          detail: `${dev.name}${dev.vidHex ? ` (${dev.vidHex}:${dev.pidHex})` : ''}`,
        });
      },
      () => {
        if (!mounted) return;
        onDeviceChange(null);
        notify({
          kind: 'warn',
          title: 'USB Tool Disconnected',
          detail: 'Programmer unplugged from USB port.',
        });
      },
      (text, level) => {
        if (mounted) setStatus({ level: level ?? 'info', text });
      }
    );

    return () => {
      mounted = false;
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const orderedChips = useMemo(() => {
    const q = chipSearch.trim().toLowerCase();
    const families =
      connectedDevice?.supportedFamilies && connectedDevice.supportedFamilies.length > 0
        ? connectedDevice.supportedFamilies
        : connectedDevice?.programmerId
          ? PROGRAMMERS.find((p) => p.id === connectedDevice.programmerId)?.families ?? []
          : [];

    const filtered = ALL_CHIPS.filter((c) => {
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.vendor.toLowerCase().includes(q) ||
        c.interfaceType.toLowerCase().includes(q)
      );
    });

    if (families.length === 0) return filtered;
    const compatible = filtered.filter((c) => families.includes(c.family));
    const others = filtered.filter((c) => !families.includes(c.family));
    return [...compatible, ...others];
  }, [chipSearch, connectedDevice?.programmerId, connectedDevice?.supportedFamilies]);

  const handleDetectOtg = async () => {
    try {
      setIsBusy(true);
      setStatus({
        level: 'info',
        text: 'Scanning USB port... Select your programmer in the browser popup.',
      });
      const dev = await hardwareTransport.connectWebUsb(setLog, false);
      onDeviceChange(dev);
      const matchedChip = autoSelectChipForDevice(dev);
      notify({
        kind: 'ic-detected',
        title: `USB Tool Detected · ${matchedChip.name}`,
        detail: `${dev.name}${dev.vidHex ? ` (${dev.vidHex}:${dev.pidHex})` : ''}${dev.targetVoltage ? ` · ${dev.targetVoltage}` : ''}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to detect USB tool.';
      setStatus({ level: 'error', text: msg });
      notify({ kind: 'burn-fail', title: 'USB Detection Failed', detail: msg, flashScreen: false });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadBridgeScript = async () => {
    const saved = await saveTextToDevice(
      generateWindowsBridgeScript(),
      'mesburn-bridge.mjs',
      'text/javascript;charset=utf-8'
    );
    notify({
      kind: 'firmware-parsed',
      title: 'Saved mesburn-bridge.mjs',
      detail: `${saved} · Run on Windows PC: npm install ws && node mesburn-bridge.mjs`,
    });
  };

  const handleConnectBridge = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? bridgeUrl).trim() || 'ws://127.0.0.1:8765';
    try {
      setIsBusy(true);
      setBridgeUrl(targetUrl);
      saveBridgeUrl(targetUrl);
      const dev = await hardwareTransport.connectBridge(targetUrl, setLog);
      onDeviceChange(dev);
      setShowBridgeInput(false);
      notify({
        kind: 'ic-detected',
        title: 'PC Bridge Connected',
        detail: `${dev.name} · Ready for ${selectedChip.name} (${selectedChip.desktopTool})`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect Windows PC Bridge.';
      setStatus({ level: 'error', text: msg });
      notify({ kind: 'burn-fail', title: 'PC Bridge Connection Failed', detail: msg, flashScreen: false });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnect = async () => {
    await hardwareTransport.disconnect();
    onDeviceChange(null);
    setStatus({ level: 'idle', text: '' });
  };

  const handleUploadFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setStatus({ level: 'info', text: `Loading ${file.name}...` });
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      const parsed = await parseFirmwareFile(file, selectedChip, DEFAULT_DES_KEY);
      onFirmwareChange(parsed, rawBytes);

      const effectiveChip = parsed.meg?.matchedChip ?? selectedChip;
      if (parsed.meg?.matchedChip && parsed.meg.matchedChip.id !== selectedChip.id) {
        onSelectChipId(parsed.meg.matchedChip.id);
        notify({
          kind: 'ic-detected',
          title: `IC Auto-Detected: ${parsed.meg.matchedChip.name}`,
          detail: `Matched from ${file.name} header`,
        });
      }

      if (parsed.meg && parsed.meg.burnQuota !== null) {
        getOrCreateQuotaEntry({
          packageKey: parsed.meg.packageKey,
          fileName: file.name,
          chipName: effectiveChip.name,
          createdTimestamp: parsed.meg.createdTimestampMs ?? Date.now(),
          maxCount: parsed.meg.burnQuota,
          expiryDays: parsed.meg.expiryDays ?? 36000,
        });
      }

      if (parsed.meg?.isExpired) {
        setStatus({
          level: 'warn',
          text: `Loaded ${file.name}, but this .MEG package is expired.`,
        });
        notify({
          kind: 'warn',
          title: 'Firmware Package Expired',
          detail: `${file.name} · ${parsed.primaryChecksum}`,
        });
      } else {
        setStatus({
          level: 'success',
          text: `Loaded ${file.name} (${formatBytes(parsed.binary.length)} · ${parsed.primaryChecksum})`,
        });
        notify({
          kind: 'firmware-parsed',
          title: 'Firmware Parsed & Verified',
          detail: `${file.name} · ${formatBytes(parsed.binary.length)} · ${parsed.primaryChecksum}`,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to read software file.';
      setStatus({ level: 'error', text: msg });
      notify({ kind: 'burn-fail', title: 'Firmware Parse Failed', detail: msg, flashScreen: false });
    }
  };

  const toBase64 = (bytes: Uint8Array): string => {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  };

  const handleRead = async () => {
    // If no local USB tool, use PC Chrome's connected USB tool over Wi-Fi WebConnect
    if (!connectedDevice && remoteToolPeer?.tool?.connected) {
      const reqId = `read-${Date.now()}`;
      pendingRemoteReqIdRef.current = reqId;
      setIsBusy(true);
      setProgress(10);
      setStatus({
        level: 'info',
        text: `Sending READ command to ${remoteToolPeer.deviceLabel} (${remoteToolPeer.tool.toolName})...`,
      });
      const sent = webConnectClient.sendRemoteExec({
        requestId: reqId,
        action: 'read',
        chipName: selectedChip.name,
        targetPeerId: remoteToolPeer.id,
      });
      if (!sent) {
        pendingRemoteReqIdRef.current = null;
        setIsBusy(false);
        setStatus({ level: 'error', text: 'WebConnect link dropped. Reconnect Wi-Fi session.' });
      }
      return;
    }

    if (!connectedDevice) {
      setStatus({
        level: 'warn',
        text: 'Detect your USB programmer first (or connect via Wi-Fi WebConnect to PC Chrome).',
      });
      return;
    }

    const t0 = performance.now();
    setIsBusy(true);
    setProgress(5);

    try {
      if (connectedDevice.transport === 'WEBUSB') {
        const plan = hardwareTransport.getDirectOtgPlan(selectedChip);
        if (plan.readSupported) {
          const bytes = await hardwareTransport.readChipDirectOtg(selectedChip, setProgress, setLog);
          const elapsed = Math.round(performance.now() - t0);
          onReadbackChange(bytes);
          appendBurnRecord({
            chipName: selectedChip.name,
            family: selectedChip.family,
            action: 'READ',
            transport: 'WEBUSB',
            fileName: `${selectedChip.name}_read.bin`,
            checksumSummary: `${bytes.length} B read (${plan.modeLabel})`,
            status: 'PASS',
            durationMs: elapsed,
          });
          onRecordAdded();
          notify({
            kind: 'burn-pass',
            title: `Read Complete · ${selectedChip.name}`,
            detail: `${formatBytes(bytes.length)} read via Phone OTG in ${elapsed} ms`,
          });
        } else if (plan.supported && plan.burnSupported) {
          setProgress(0);
          const msg = `${plan.modeLabel} supports direct Burn on phone, but ROM bootloader does not support full flash Readback. Upload your firmware in Step 3 and tap Burn.`;
          setStatus({ level: 'warn', text: msg });
          notify({ kind: 'warn', title: 'Burn-Only Bootloader Mode', detail: msg, flashScreen: false });
        } else {
          setProgress(0);
          const msg =
            plan.reason ||
            `${selectedChip.name} is not supported directly by ${connectedDevice.name} on USB-OTG.`;
          setStatus({ level: 'warn', text: msg });
          notify({
            kind: 'warn',
            title: plan.mismatch ? 'Programmer & IC Mismatch' : 'Direct OTG Unsupported',
            detail: msg,
            flashScreen: false,
          });
        }
      } else if (connectedDevice.transport === 'PC_BRIDGE') {
        const res = await hardwareTransport.runBridgeCommand(
          {
            action: 'READ',
            chipName: selectedChip.name,
            family: selectedChip.family,
            desktopTool: selectedChip.desktopTool,
            flashBytes: selectedChip.flashBytes,
          },
          setProgress,
          setLog
        );
        const elapsed = Math.round(performance.now() - t0);
        if (!res.success) {
          setProgress(0);
        }
        if (res.success && res.readbackBase64) {
          try {
            onReadbackChange(base64ToUint8(res.readbackBase64));
          } catch {
            // ignore base64 decode error
          }
        }
        setStatus({ level: res.success ? 'success' : 'error', text: res.message });
        appendBurnRecord({
          chipName: selectedChip.name,
          family: selectedChip.family,
          action: 'READ',
          transport: 'PC_BRIDGE',
          fileName: `${selectedChip.name}_read.bin`,
          checksumSummary: res.checksum || 'Bridge Read',
          status: res.success ? 'PASS' : 'FAIL',
          durationMs: elapsed,
          note: res.message,
        });
        onRecordAdded();
        notify({
          kind: res.success ? 'burn-pass' : 'burn-fail',
          title: res.success ? `Read PASS · ${selectedChip.name}` : `Read FAIL · ${selectedChip.name}`,
          detail: res.checksum ? `${res.checksum} · ${elapsed} ms` : res.message,
        });
      } else {
        setProgress(0);
        if (!isMobilePhone) setShowBridgeInput(true);
        const msg = `Connect a compatible USB-OTG programmer in Step 1 to read ${selectedChip.name}.`;
        setStatus({ level: 'warn', text: msg });
        notify({ kind: 'warn', title: 'USB-OTG Tool Needed', detail: msg, flashScreen: false });
      }
    } catch (err) {
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'Read failed.';
      setStatus({ level: 'error', text: msg });
      notify({ kind: 'burn-fail', title: `Read Error · ${selectedChip.name}`, detail: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleBurn = async () => {
    if (!firmware) {
      setStatus({ level: 'warn', text: 'Upload a software file first.' });
      notify({ kind: 'warn', title: 'No Firmware Loaded', detail: 'Upload a software file before burning.' });
      return;
    }
    if (firmware.meg?.isExpired) {
      setStatus({ level: 'error', text: 'Cannot burn: this .MEG firmware package has expired.' });
      notify({ kind: 'burn-fail', title: 'Burn Blocked · Package Expired', detail: firmware.fileName });
      return;
    }

    // Remote burn via paired PC Chrome's USB programmer over Wi-Fi WebConnect
    if (!connectedDevice && remoteToolPeer?.tool?.connected) {
      const reqId = `burn-${Date.now()}`;
      pendingRemoteReqIdRef.current = reqId;
      setIsBusy(true);
      setProgress(10);
      setStatus({
        level: 'info',
        text: `Sending BURN command to ${remoteToolPeer.deviceLabel} (${remoteToolPeer.tool.toolName})...`,
      });
      const payloadBytes = firmware.xmlText
        ? new TextEncoder().encode(firmware.xmlText)
        : firmware.binary;
      const sent = webConnectClient.sendRemoteExec({
        requestId: reqId,
        action: 'burn',
        chipName: selectedChip.name,
        targetPeerId: remoteToolPeer.id,
        fileName: firmware.fileName,
        firmwareBytes: payloadBytes,
      });
      if (!sent) {
        pendingRemoteReqIdRef.current = null;
        setIsBusy(false);
        setStatus({ level: 'error', text: 'WebConnect link dropped. Reconnect Wi-Fi session.' });
      }
      return;
    }

    if (!connectedDevice) {
      setStatus({
        level: 'warn',
        text: 'Detect your programmer tool first (or link PC Chrome via Wi-Fi WebConnect).',
      });
      notify({ kind: 'warn', title: 'No Programmer Detected', detail: 'Connect your USB tool or link PC Chrome via WebConnect.' });
      return;
    }

    const t0 = performance.now();
    setIsBusy(true);
    setProgress(5);

    try {
      if (connectedDevice.transport === 'WEBUSB') {
        const plan = hardwareTransport.getDirectOtgPlan(selectedChip);
        if (plan.burnSupported) {
          const res = await hardwareTransport.burnChipDirectOtg(
            selectedChip,
            firmware.binary,
            setProgress,
            setLog
          );
          const elapsed = Math.round(performance.now() - t0);
          if (res.readback && res.readback.length > 0) {
            onReadbackChange(res.readback);
          }

          if (res.verified && firmware.meg) {
            consumeQuotaBurn(firmware.meg.packageKey);
          }

          appendBurnRecord({
            chipName: selectedChip.name,
            family: selectedChip.family,
            action: 'BURN_VERIFY',
            transport: 'WEBUSB',
            fileName: firmware.fileName,
            checksumSummary: firmware.primaryChecksum,
            status: res.verified ? 'PASS' : 'FAIL',
            durationMs: elapsed,
            note: res.verified ? `${plan.modeLabel} Burn & Verify PASS` : `${res.mismatchCount} mismatches`,
          });
          onRecordAdded();
          notify({
            kind: res.verified ? 'burn-pass' : 'burn-fail',
            title: res.verified
              ? `BURN PASS · ${selectedChip.name}`
              : `BURN VERIFY FAIL · ${selectedChip.name}`,
            detail: res.verified
              ? `${firmware.primaryChecksum} · verified in ${elapsed} ms`
              : `${res.mismatchCount} byte mismatch(es) detected`,
          });
        } else if (plan.supported && plan.readSupported) {
          setProgress(0);
          const msg = `${plan.modeLabel} currently supports direct Readback on ${selectedChip.name}. For direct Phone OTG flashing, use an ST-LINK or USB-UART bootloader adapter.`;
          setStatus({ level: 'warn', text: msg });
          notify({ kind: 'warn', title: 'Read-Only Direct Mode', detail: msg, flashScreen: false });
        } else {
          setProgress(0);
          const msg =
            plan.reason ||
            `${selectedChip.name} is not supported directly by ${connectedDevice.name} on USB-OTG.`;
          setStatus({ level: 'warn', text: msg });
          notify({
            kind: 'warn',
            title: plan.mismatch ? 'Programmer & IC Mismatch' : 'Direct OTG Unsupported',
            detail: msg,
            flashScreen: false,
          });
        }
      } else if (connectedDevice.transport === 'PC_BRIDGE') {
        const res = await hardwareTransport.runBridgeCommand(
          {
            action: 'BURN_VERIFY',
            chipName: selectedChip.name,
            family: selectedChip.family,
            desktopTool: selectedChip.desktopTool,
            flashBytes: selectedChip.flashBytes,
            fileName: firmware.fileName,
            firmwareBase64: toBase64(
              firmware.xmlText ? new TextEncoder().encode(firmware.xmlText) : firmware.binary
            ),
          },
          setProgress,
          setLog
        );
        const elapsed = Math.round(performance.now() - t0);
        if (!res.success) {
          setProgress(0);
        }
        if (res.success && firmware.meg) {
          consumeQuotaBurn(firmware.meg.packageKey);
        }
        setStatus({ level: res.success ? 'success' : 'error', text: res.message });
        appendBurnRecord({
          chipName: selectedChip.name,
          family: selectedChip.family,
          action: 'BURN_VERIFY',
          transport: 'PC_BRIDGE',
          fileName: firmware.fileName,
          checksumSummary: res.checksum || firmware.primaryChecksum,
          status: res.success ? 'PASS' : 'FAIL',
          durationMs: elapsed,
          note: res.message,
        });
        onRecordAdded();
        notify({
          kind: res.success ? 'burn-pass' : 'burn-fail',
          title: res.success
            ? `BURN PASS · ${selectedChip.name}`
            : `BURN FAIL · ${selectedChip.name}`,
          detail: res.success
            ? `${res.checksum || firmware.primaryChecksum} · ${elapsed} ms`
            : res.message,
        });
      } else {
        setProgress(0);
        if (!isMobilePhone) setShowBridgeInput(true);
        const msg = `Connect a compatible USB-OTG programmer in Step 1 to burn ${selectedChip.name}.`;
        setStatus({ level: 'warn', text: msg });
        notify({ kind: 'warn', title: 'USB-OTG Tool Needed', detail: msg, flashScreen: false });
      }
    } catch (err) {
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'Burn failed.';
      setStatus({ level: 'error', text: msg });
      notify({ kind: 'burn-fail', title: `BURN FAILED · ${selectedChip.name}`, detail: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDownloadReadback = async () => {
    if (!readbackBuffer) return;
    const saved = await saveBytesToDevice(readbackBuffer, `${selectedChip.name}_readback.bin`);
    notify({
      kind: 'burn-pass',
      title: 'Readback Saved',
      detail: saved,
    });
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-5 sm:py-8 space-y-4">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            {t.quickTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.quickSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={onOpenAdvanced}
          className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {t.openAdvanced}
        </button>
      </div>

      {/* Compact Wi-Fi WebConnect Status Strip */}
      <button
        type="button"
        onClick={onOpenWebConnect}
        className={`w-full px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
          webConnectEnabled
            ? 'bg-teal-50/80 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/80'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Wifi
            className={`w-4 h-4 shrink-0 ${
              webConnectEnabled
                ? 'text-teal-600 dark:text-teal-400'
                : 'text-slate-400 dark:text-slate-500'
            }`}
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {webConnectEnabled
                ? remoteToolPeer?.tool?.connected
                  ? `WebConnect ON · ${remoteToolPeer.deviceLabel} USB Ready`
                  : webConnectPeersCount > 0
                    ? `WebConnect ON · ${webConnectPeersCount} device(s) connected`
                    : webConnectUrl
                      ? `WebConnect ON · Open ${webConnectUrl} in PC Chrome`
                      : 'WebConnect ON · Connect to Wi-Fi and tap to view IP'
                : 'Wi-Fi WebConnect is OFF — Tap to open IP in PC Chrome'}
            </div>
          </div>
        </div>
        <span
          className={`text-[11px] font-mono font-semibold shrink-0 ${
            webConnectEnabled
              ? 'text-teal-700 dark:text-teal-300'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {webConnectEnabled ? 'MANAGE' : 'TURN ON'}
        </span>
      </button>

      {/* Main Single-Column Simple Burner Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 shadow-2xs overflow-hidden">
        {/* STEP 1: Detect Tool Type via USB-OTG or PC Chrome USB */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-teal-600 text-white text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                1
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.stepDetectTool}
              </span>
            </div>
            {!connectedDevice && (
              <button
                type="button"
                onClick={() => setShowBridgeInput((v) => !v)}
                className="text-xs text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 font-medium cursor-pointer"
              >
                {showBridgeInput ? 'Use USB-OTG' : 'Use PC Bridge'}
              </button>
            )}
          </div>

          {connectedDevice ? (
            <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 px-3.5 py-3 space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Usb className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-emerald-950 dark:text-emerald-100 truncate">
                      {connectedDevice.name}
                    </div>
                    <div className="text-xs font-mono text-emerald-800 dark:text-emerald-300 mt-0.5 break-all">
                      {connectedDevice.vidHex
                        ? `VID:PID ${connectedDevice.vidHex}:${connectedDevice.pidHex}`
                        : connectedDevice.transport}
                      {connectedDevice.toolCategory ? ` · ${connectedDevice.toolCategory}` : ''}
                    </div>
                    {connectedDevice.details && (
                      <div className="text-[11px] text-emerald-800/90 dark:text-emerald-300/80 mt-0.5">
                        {connectedDevice.details}
                        {connectedDevice.serialNumber ? ` · SN ${connectedDevice.serialNumber}` : ''}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {connectedDevice.transport === 'WEBUSB' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={handleDetectOtg}
                      className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-xs font-medium text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 cursor-pointer"
                      title="Re-scan USB"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-700 text-xs font-medium text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/60 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    <span>{t.disconnect}</span>
                  </button>
                </div>
              </div>

              {/* Direct Phone USB-OTG status / mismatch helper (PC-free first!) */}
              {connectedDevice.transport === 'WEBUSB' && directOtgPlan && (
                directOtgPlan.supported ? (
                  <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/70 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-emerald-950 dark:text-emerald-100">
                        {directOtgPlan.modeLabel}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-800 dark:text-emerald-300">
                        {directOtgPlan.readSupported && directOtgPlan.burnSupported
                          ? 'Direct Read + Burn · No PC'
                          : directOtgPlan.burnSupported
                            ? 'Direct Burn · No PC'
                            : 'Direct Read · No PC'}
                      </span>
                    </div>
                    {directOtgPlan.wiringHint && (
                      <div className="text-[11px] text-emerald-900/90 dark:text-emerald-200/85 leading-relaxed">
                        {directOtgPlan.wiringHint}
                      </div>
                    )}
                  </div>
                ) : directOtgPlan.mismatch ? (
                  <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/70 space-y-2">
                    <div className="rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/80 px-3 py-2 text-[11px] text-amber-950 dark:text-amber-200 leading-relaxed">
                      {directOtgPlan.reason}
                    </div>
                    {directOtgPlan.suggestedChipId && (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectChipId(directOtgPlan.suggestedChipId!);
                          setStatus({ level: 'idle', text: '' });
                        }}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Cpu className="w-3.5 h-3.5" />
                        <span>Switch IC to {directOtgPlan.suggestedChipId}</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-800/70 space-y-2">
                    <div className="text-[11px] text-emerald-950/90 dark:text-emerald-200/90 leading-relaxed">
                      {directOtgPlan.reason}
                    </div>
                    {!isMobilePhone && (
                      <>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleDownloadBridgeScript}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white dark:bg-slate-800 border border-emerald-300 dark:border-emerald-700 text-xs font-medium text-emerald-900 dark:text-emerald-200 hover:bg-emerald-100/70 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Download mesburn-bridge.mjs</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConnectBridge()}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-teal-700 hover:bg-teal-600 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Server className="w-3.5 h-3.5" />
                            <span>Connect PC Bridge</span>
                          </button>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                          <input
                            type="text"
                            value={bridgeUrl}
                            onChange={(e) => setBridgeUrl(e.target.value)}
                            placeholder="ws://127.0.0.1:8765"
                            className="w-full sm:flex-1 h-10 px-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-white/90 dark:bg-slate-900 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                          />
                          <code className="text-[10px] font-mono text-emerald-900/80 dark:text-emerald-300/80 whitespace-nowrap">
                            npm i ws &amp;&amp; node mesburn-bridge.mjs
                          </code>
                        </div>
                      </>
                    )}
                  </div>
                )
              )}
            </div>
          ) : remoteToolPeer?.tool?.connected ? (
            <div className="rounded-xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 px-3.5 py-3 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5 min-w-0">
                  <Laptop className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-teal-950 dark:text-teal-100 truncate">
                      {remoteToolPeer.tool.toolName}
                    </div>
                    <div className="text-xs text-teal-800 dark:text-teal-300 mt-0.5">
                      Via {remoteToolPeer.deviceLabel} (Wi-Fi WebConnect)
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleDetectOtg}
                  className="text-xs font-medium text-teal-700 dark:text-teal-300 hover:underline shrink-0 cursor-pointer"
                >
                  Use Local USB
                </button>
              </div>
            </div>
          ) : showBridgeInput ? (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="ws://127.0.0.1:8765"
                  className="w-full sm:flex-1 h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleConnectBridge()}
                  className="inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Server className="w-4 h-4" />
                  <span>Connect Bridge</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={handleDownloadBridgeScript}
                  className="inline-flex items-center gap-1 font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download mesburn-bridge.mjs (all 12 IC families)</span>
                </button>
                <code className="font-mono text-[10px]">npm i ws &amp;&amp; node mesburn-bridge.mjs</code>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleDetectOtg}
                className="w-full h-11 px-4 rounded-xl bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 text-white dark:text-slate-900 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Usb className="w-4 h-4 text-teal-400 dark:text-teal-600" />
                <span>{isBusy ? 'Detecting USB Tool...' : t.detectToolBtn}</span>
              </button>
              {!otgCaps.hasWebUsb && !otgCaps.isSecureContext && otgCaps.origin.startsWith('http://') ? (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 p-3 text-xs text-amber-950 dark:text-amber-200 space-y-2">
                  <div className="font-semibold">
                    Enable PC Chrome USB Access for {otgCaps.origin} (One-Time Setup)
                  </div>
                  <p className="text-[11px] leading-relaxed text-amber-900/90 dark:text-amber-200/85">
                    Chrome hides USB devices on plain <code className="font-mono">http://</code> Wi-Fi IPs until you whitelist this IP once:
                  </p>
                  <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-amber-900 dark:text-amber-200/90">
                    <li>
                      Paste this in a new PC Chrome tab and set it to <strong>Enabled</strong>:
                      <div className="mt-1 flex items-center gap-1.5">
                        <code className="flex-1 px-2 py-1 rounded bg-white/90 dark:bg-slate-900 border border-amber-200 dark:border-amber-800 font-mono text-[10px] truncate select-all">
                          chrome://flags/#unsafely-treat-insecure-origin-as-secure
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText('chrome://flags/#unsafely-treat-insecure-origin-as-secure');
                            setCopiedFlag('flag');
                            window.setTimeout(() => setCopiedFlag(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-amber-700 hover:bg-amber-600 text-white text-[10px] font-medium shrink-0 cursor-pointer"
                        >
                          {copiedFlag === 'flag' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedFlag === 'flag' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </li>
                    <li>
                      Paste your phone&apos;s IP origin into the text box below that flag, then click <strong>Relaunch</strong>:
                      <div className="mt-1 flex items-center gap-1.5">
                        <code className="flex-1 px-2 py-1 rounded bg-white/90 dark:bg-slate-900 border border-amber-200 dark:border-amber-800 font-mono text-[10px] truncate select-all">
                          {otgCaps.origin}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(otgCaps.origin);
                            setCopiedFlag('origin');
                            window.setTimeout(() => setCopiedFlag(null), 1800);
                          }}
                          className="inline-flex items-center gap-1 h-6 px-2 rounded bg-amber-700 hover:bg-amber-600 text-white text-[10px] font-medium shrink-0 cursor-pointer"
                        >
                          {copiedFlag === 'origin' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedFlag === 'origin' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </li>
                  </ol>
                </div>
              ) : (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  {otgCaps.hasWebUsb
                    ? 'Plug your USB programmer into this device (PC USB or Android USB-OTG) and tap Detect — or turn ON WebConnect to use a PC Chrome USB tool over Wi-Fi.'
                    : otgCaps.isIos
                      ? 'iPhone Safari does not allow direct USB-OTG. Turn ON Wi-Fi WebConnect above and open the IP address in PC Chrome to use the PC USB tool.'
                      : 'WebUSB requires Desktop Chrome/Edge or the MES Burn Android APK.'}
                </p>
              )}
            </div>
          )}
        </div>

        {/* STEP 2: Select IC */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-teal-600 text-white text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                2
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.stepSelectIc}
              </span>
            </div>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              {formatBytes(selectedChip.flashBytes)} · {selectedChip.interfaceType}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setChipOpen((v) => !v)}
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Cpu className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedChip.name}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 truncate hidden sm:inline">
                ({selectedChip.vendor})
              </span>
            </div>
            <span className="text-xs font-medium text-teal-700 dark:text-teal-400 shrink-0">
              {chipOpen ? 'Close' : 'Change'}
            </span>
          </button>

          {chipOpen && (
            <div className="space-y-2 pt-1">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chipSearch}
                  onChange={(e) => setChipSearch(e.target.value)}
                  placeholder="Type IC model (e.g. 24C16, STM8S003F3, R5F100FL)..."
                  className="w-full h-10 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  autoFocus
                />
                {chipSearch && (
                  <button
                    type="button"
                    onClick={() => setChipSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {orderedChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => {
                      onSelectChipId(chip.id);
                      setChipOpen(false);
                      setChipSearch('');
                    }}
                    className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer ${
                      chip.id === selectedChip.id ? 'bg-teal-50/70 dark:bg-teal-950/50' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {chip.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {chip.vendor} · {chip.interfaceType}
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      {formatBytes(chip.flashBytes)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* STEP 3: Upload Software File */}
        <div className="p-4 sm:p-5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-slate-900 dark:bg-teal-600 text-white text-[11px] font-mono font-semibold flex items-center justify-center shrink-0">
                3
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.stepUploadFile}
              </span>
            </div>
            {firmware && (
              <span className="font-mono text-xs text-teal-700 dark:text-teal-400 tabular-nums">
                {firmware.primaryChecksum}
              </span>
            )}
          </div>

          <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-4 cursor-pointer bg-slate-50/60 dark:bg-slate-800/50 transition-colors">
            <input
              type="file"
              accept=".meg,.mec,.hex,.bin,.s19,.mot,.xml,.out,.prj,.socprj"
              className="sr-only"
              onChange={(e) => handleUploadFile(e.target.files?.[0])}
            />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                  {firmware ? firmware.fileName : t.uploadPrompt}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                  {firmware
                    ? `${formatBytes(firmware.binary.length)} ready · ${
                        firmware.meg ? 'DES-CBC Decrypted' : firmware.extension.toUpperCase()
                      }`
                    : '.MEG, .MEC, .HEX, .BIN, .S19, .XML'}
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 shrink-0">
                <FileUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>{firmware ? 'Change' : 'Upload'}</span>
              </span>
            </div>
          </label>
        </div>

        {/* STEP 4: Read & Burn Actions */}
        <div className="p-4 sm:p-5 space-y-3 bg-slate-50/40 dark:bg-slate-900/60">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleRead}
              className="h-12 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-900 dark:text-slate-100 text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Download className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>{t.readChip}</span>
            </button>

            <button
              type="button"
              disabled={isBusy || !firmware}
              onClick={handleBurn}
              className="h-12 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.burnBtn}</span>
            </button>
          </div>

          {(isBusy || progress > 0) && (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{isBusy ? 'Running...' : 'Completed'}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-200"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
            </div>
          )}

          {status.text && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs flex items-start gap-2 border ${
                status.level === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : status.level === 'error'
                    ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                    : status.level === 'warn'
                      ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              {status.level === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    status.level === 'error'
                      ? 'text-red-600 dark:text-red-400'
                      : status.level === 'warn'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-400'
                  }`}
                />
              )}
              <span className="leading-relaxed">{status.text}</span>
            </div>
          )}

          {readbackBuffer && readbackBuffer.length > 0 && (
            <div className="flex items-center justify-between gap-2 pt-1 text-xs">
              <span className="text-slate-600 dark:text-slate-400 font-mono tabular-nums">
                Readback buffer: {formatBytes(readbackBuffer.length)}
              </span>
              <button
                type="button"
                onClick={handleDownloadReadback}
                className="font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer"
              >
                Save .BIN
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
