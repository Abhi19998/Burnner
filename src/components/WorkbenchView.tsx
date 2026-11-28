import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  Eraser,
  FileCheck2,
  FileUp,
  Fingerprint,
  KeyRound,
  LockOpen,
  Play,
  Plug,
  RefreshCw,
  Search,
  Server,
  Terminal,
  Unplug,
  Usb,
  X,
  XCircle,
} from 'lucide-react';
import {
  ALL_CHIPS,
  CHIP_FAMILIES,
  formatBytes,
  getFamilyMeta,
  type ChipFamilyId,
  type ChipSpec,
} from '../data/chips';
import {
  DEFAULT_DES_KEY,
  compareReadbackBytes,
  formatHexDump,
  parseFirmwareFile,
  type ParsedFirmware,
  type ReadbackDiffResult,
} from '../lib/firmwareEngine';
import { hardwareTransport, type ConnectedDevice } from '../lib/hardwareTransport';
import { saveBytesToDevice } from '../lib/fileDownload';
import {
  appendBurnRecord,
  checkClockRollback,
  consumeQuotaBurn,
  getOrCreateQuotaEntry,
  loadBridgeUrl,
  saveBridgeUrl,
  type QuotaEntry,
} from '../lib/storage';
import type { Translations } from '../lib/i18n';
import { base64ToUint8 } from '../lib/webConnect';
import { useToast } from './ToastProvider';

interface ConsoleEntry {
  id: string;
  time: string;
  level: 'info' | 'success' | 'warn' | 'error';
  text: string;
}

interface WorkbenchViewProps {
  t: Translations;
  selectedChipId: string;
  onSelectChipId: (id: string) => void;
  connectedDevice: ConnectedDevice | null;
  onDeviceChange: (dev: ConnectedDevice | null) => void;
  firmware: ParsedFirmware | null;
  onFirmwareChange: (fw: ParsedFirmware | null) => void;
  readbackBuffer: Uint8Array | null;
  onReadbackChange: (buf: Uint8Array | null) => void;
  onRecordAdded: () => void;
  onOpenCompat: () => void;
}

export function WorkbenchView({
  t,
  selectedChipId,
  onSelectChipId,
  connectedDevice,
  onDeviceChange,
  firmware,
  onFirmwareChange: setFirmware,
  readbackBuffer,
  onReadbackChange: setReadbackBuffer,
  onRecordAdded,
  onOpenCompat,
}: WorkbenchViewProps) {
  const { notify } = useToast();
  const [familyFilter, setFamilyFilter] = useState<'ALL' | ChipFamilyId>('ALL');
  const [chipQuery, setChipQuery] = useState('');
  const [showChipDropdown, setShowChipDropdown] = useState(false);

  const [desKey, setDesKey] = useState(DEFAULT_DES_KEY);
  const [quotaEntry, setQuotaEntry] = useState<QuotaEntry | null>(null);
  const [readbackDiff, setReadbackDiff] = useState<ReadbackDiffResult | null>(null);
  const [proTiming, setProTiming] = useState(false);

  const [transportTab, setTransportTab] = useState<'WEBUSB' | 'WEBSERIAL' | 'PC_BRIDGE'>('WEBUSB');
  const [bridgeUrl, setBridgeUrl] = useState(() => loadBridgeUrl());
  const [serialBaud, setSerialBaud] = useState(115200);

  const [isBusy, setIsBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [clockWarning, setClockWarning] = useState(false);

  const [inspectorTab, setInspectorTab] = useState<'console' | 'hex'>('console');
  const [hexSource, setHexSource] = useState<'firmware' | 'readback'>('firmware');
  const [hexOffset, setHexOffset] = useState(0);

  const [showPinModal, setShowPinModal] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [logs, setLogs] = useState<ConsoleEntry[]>([
    {
      id: 'init',
      time: new Date().toLocaleTimeString(),
      level: 'info',
      text: 'MES Burn Mobile & Web ready. 111 MCU/EEPROM profiles loaded. Select a target IC and firmware package to begin.',
    },
  ]);

  const consoleEndRef = useRef<HTMLDivElement | null>(null);

  const selectedChip: ChipSpec = useMemo(
    () => ALL_CHIPS.find((c) => c.id === selectedChipId) ?? ALL_CHIPS[5], // default 24C16
    [selectedChipId]
  );
  const familyMeta = useMemo(() => getFamilyMeta(selectedChip.family), [selectedChip.family]);

  useEffect(() => {
    const check = checkClockRollback();
    if (check.rolledBack) {
      setClockWarning(true);
    }
  }, []);

  const addLog = (text: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    setLogs((prev) => [
      ...prev.slice(-250),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        time: new Date().toLocaleTimeString(),
        level,
        text,
      },
    ]);
  };

  useEffect(() => {
    consoleEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const filteredChips = useMemo(() => {
    const q = chipQuery.trim().toLowerCase();
    return ALL_CHIPS.filter((c) => {
      if (familyFilter !== 'ALL' && c.family !== familyFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.vendor.toLowerCase().includes(q) ||
        c.interfaceType.toLowerCase().includes(q)
      );
    });
  }, [familyFilter, chipQuery]);

  const handleLoadFirmware = async (file: File | undefined) => {
    if (!file) return;
    setReadbackDiff(null);
    try {
      addLog(`Loading firmware: ${file.name} (${formatBytes(file.size)})...`, 'info');
      const parsed = await parseFirmwareFile(file, selectedChip, desKey);
      setFirmware(parsed);
      setHexSource('firmware');
      setHexOffset(0);

      if (parsed.meg?.matchedChip && parsed.meg.matchedChip.id !== selectedChip.id) {
        onSelectChipId(parsed.meg.matchedChip.id);
        addLog(`Auto-selected target IC ${parsed.meg.matchedChip.name} from .MEG package header.`, 'success');
        notify({
          kind: 'ic-detected',
          title: `IC Auto-Detected: ${parsed.meg.matchedChip.name}`,
          detail: `From ${file.name} header`,
        });
      }

      if (parsed.meg && parsed.meg.burnQuota !== null) {
        const entry = getOrCreateQuotaEntry({
          packageKey: parsed.meg.packageKey,
          fileName: file.name,
          chipName: parsed.meg.matchedChip?.name ?? selectedChip.name,
          createdTimestamp: parsed.meg.createdTimestampMs ?? Date.now(),
          maxCount: parsed.meg.burnQuota,
          expiryDays: parsed.meg.expiryDays ?? 36000,
        });
        setQuotaEntry(entry);
        addLog(
          `DES-CBC decrypted (${parsed.meg.isMecMerged ? '.MEC merged' : '.MEG package'}). Quota: ${entry.usedCount}/${entry.maxCount}.`,
          'success'
        );
      } else {
        setQuotaEntry(null);
      }

      addLog(
        `Parsed ${formatBytes(parsed.binary.length)} · ${parsed.primaryChecksum} · SHA-256 ${parsed.sha256.slice(0, 12)}...`,
        'success'
      );
      notify({
        kind: parsed.meg?.isExpired ? 'warn' : 'firmware-parsed',
        title: parsed.meg?.isExpired ? 'Firmware Package Expired' : 'Firmware Parsed & Checksummed',
        detail: `${file.name} · ${formatBytes(parsed.binary.length)} · ${parsed.primaryChecksum}`,
      });
      for (const w of parsed.warnings) {
        addLog(w, 'warn');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to parse firmware file.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: 'Firmware Parse Failed', detail: msg, flashScreen: false });
    }
  };

  const handleCompareReadbackFile = async (file: File | undefined) => {
    if (!file || !firmware) return;
    const t0 = performance.now();
    try {
      addLog(`Comparing readback file ${file.name} against loaded firmware...`, 'info');
      const parsedReadback = await parseFirmwareFile(file, selectedChip, desKey);
      setReadbackBuffer(parsedReadback.binary);
      const diff = await compareReadbackBytes(firmware.binary, parsedReadback.binary);
      setReadbackDiff(diff);

      if (diff.matched) {
        addLog(`Automated verification PASS: 100% byte-for-byte match (${diff.compareLength} bytes).`, 'success');
        notify({
          kind: 'burn-pass',
          title: `Readback Verify PASS · ${selectedChip.name}`,
          detail: `100% match across ${formatBytes(diff.compareLength)}`,
        });
      } else {
        addLog(
          `Automated verification FAIL: ${diff.mismatchCount} byte difference(s) found. First @ 0x${(
            diff.firstMismatches[0]?.address ?? 0
          )
            .toString(16)
            .toUpperCase()}.`,
          'error'
        );
        notify({
          kind: 'burn-fail',
          title: `Readback Verify FAIL · ${selectedChip.name}`,
          detail: `${diff.mismatchCount} byte mismatch(es) found`,
        });
      }

      appendBurnRecord({
        chipName: selectedChip.name,
        family: selectedChip.family,
        action: 'VERIFY_FILE',
        transport: 'OFFLINE',
        fileName: `${firmware.fileName} vs ${file.name}`,
        checksumSummary: firmware.primaryChecksum,
        status: diff.matched ? 'PASS' : 'FAIL',
        durationMs: Math.round(performance.now() - t0),
        note: diff.matched ? '100% SHA-256 & byte match' : `${diff.mismatchCount} mismatches`,
      });
      onRecordAdded();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Readback comparison failed.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: 'Readback Compare Failed', detail: msg });
    }
  };

  const handleConnect = async () => {
    try {
      setIsBusy(true);
      let dev: ConnectedDevice;
      if (transportTab === 'WEBUSB') {
        dev = await hardwareTransport.connectWebUsb(addLog);
      } else if (transportTab === 'WEBSERIAL') {
        dev = await hardwareTransport.connectWebSerial(serialBaud, addLog);
      } else {
        saveBridgeUrl(bridgeUrl);
        dev = await hardwareTransport.connectBridge(bridgeUrl, addLog);
      }
      onDeviceChange(dev);
      notify({
        kind: 'ic-detected',
        title: `Hardware Detected: ${dev.name}`,
        detail: dev.vidHex ? `VID:PID ${dev.vidHex}:${dev.pidHex} · ${dev.details ?? dev.transport}` : dev.details ?? dev.transport,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Connection failed.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: 'Hardware Detection Failed', detail: msg, flashScreen: false });
    } finally {
      setIsBusy(false);
    }
  };

  const handleDisconnect = async () => {
    await hardwareTransport.disconnect();
    onDeviceChange(null);
    addLog('Disconnected from hardware programmer.', 'info');
  };

  const toBase64 = (bytes: Uint8Array): string => {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  };

  const checkQuotaGuard = (): boolean => {
    if (clockWarning) {
      addLog('System clock rollback detected. Flashing encrypted .MEG packages is blocked.', 'error');
      return false;
    }
    if (firmware?.meg?.isExpired) {
      addLog('Firmware package is expired and cannot be flashed.', 'error');
      return false;
    }
    if (quotaEntry && quotaEntry.usedCount >= quotaEntry.maxCount) {
      addLog(`Burn quota exhausted (${quotaEntry.usedCount}/${quotaEntry.maxCount}).`, 'error');
      return false;
    }
    return true;
  };

  const handleBurnAndVerify = async () => {
    if (!firmware) {
      addLog('Load a firmware file before starting Burn & Verify.', 'warn');
      return;
    }
    if (!checkQuotaGuard()) return;
    if (!connectedDevice) {
      addLog(
        selectedChip.family === 'EEPROM'
          ? 'Connect CH341A via WebUSB (OTG) or connect Windows PC Bridge first.'
          : `${selectedChip.name} requires Windows PC Bridge (${selectedChip.desktopTool}). Connect Bridge or use Compare Readback File for offline verification.`,
        'warn'
      );
      return;
    }

    const t0 = performance.now();
    setIsBusy(true);
    setProgress(5);
    setInspectorTab('console');

    try {
      if (connectedDevice.transport === 'WEBUSB') {
        const plan = hardwareTransport.getDirectOtgPlan(selectedChip);
        if (plan.burnSupported) {
          const res = await hardwareTransport.burnChipDirectOtg(
            selectedChip,
            firmware.binary,
            setProgress,
            addLog
          );
          if (res.readback && res.readback.length > 0) {
            setReadbackBuffer(res.readback);
            const compareLen = Math.min(firmware.binary.length, res.readback.length, selectedChip.flashBytes);
            const diff = await compareReadbackBytes(
              firmware.binary.subarray(0, compareLen),
              res.readback.subarray(0, compareLen)
            );
            setReadbackDiff(diff);
          }

          if (res.verified && quotaEntry) {
            const updated = consumeQuotaBurn(quotaEntry.packageKey);
            if (updated) setQuotaEntry(updated);
          }

          const elapsed = Math.round(performance.now() - t0);
          appendBurnRecord({
            chipName: selectedChip.name,
            family: selectedChip.family,
            action: 'BURN_VERIFY',
            transport: 'WEBUSB',
            fileName: firmware.fileName,
            checksumSummary: firmware.primaryChecksum,
            status: res.verified ? 'PASS' : 'FAIL',
            durationMs: elapsed,
            note: res.verified ? `${plan.modeLabel} write + verify PASS` : `${res.mismatchCount} mismatches`,
          });
          onRecordAdded();
          notify({
            kind: res.verified ? 'burn-pass' : 'burn-fail',
            title: res.verified
              ? `BURN PASS · ${selectedChip.name}`
              : `BURN VERIFY FAIL · ${selectedChip.name}`,
            detail: res.verified
              ? `${firmware.primaryChecksum} · verified in ${elapsed} ms`
              : `${res.mismatchCount} byte mismatch(es)`,
          });
        } else {
          setProgress(0);
          const msg =
            plan.reason ||
            `${plan.modeLabel} does not support direct USB-OTG Burn for ${selectedChip.name}.`;
          addLog(msg, 'warn');
          notify({
            kind: 'warn',
            title: plan.mismatch ? 'Programmer & IC Mismatch' : 'Direct OTG Burn Unsupported',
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
            proTiming,
          },
          setProgress,
          addLog
        );
        const elapsed = Math.round(performance.now() - t0);
        if (!res.success) setProgress(0);

        if (res.success && quotaEntry) {
          const updated = consumeQuotaBurn(quotaEntry.packageKey);
          if (updated) setQuotaEntry(updated);
        }

        addLog(res.message, res.success ? 'success' : 'error');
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
        const msg = `Connect a compatible USB-OTG programmer (CH341A, ST-LINK, CMSIS-DAP, or USB-UART) to flash ${selectedChip.name} directly.`;
        addLog(msg, 'warn');
        notify({ kind: 'warn', title: 'USB-OTG Tool Required', detail: msg, flashScreen: false });
      }
    } catch (err) {
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'Burn & Verify failed.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: `BURN FAILED · ${selectedChip.name}`, detail: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleReadChip = async () => {
    if (!connectedDevice) {
      addLog('Connect CH341A (WebUSB) or Windows PC Bridge to read from IC.', 'warn');
      return;
    }
    const t0 = performance.now();
    setIsBusy(true);
    setProgress(5);
    try {
      if (connectedDevice.transport === 'WEBUSB') {
        const plan = hardwareTransport.getDirectOtgPlan(selectedChip);
        if (plan.readSupported) {
          const bytes = await hardwareTransport.readChipDirectOtg(selectedChip, setProgress, addLog);
          const elapsed = Math.round(performance.now() - t0);
          setReadbackBuffer(bytes);
          setHexSource('readback');
          setHexOffset(0);
          setInspectorTab('hex');

          if (firmware) {
            const diff = await compareReadbackBytes(firmware.binary, bytes);
            setReadbackDiff(diff);
          }
          appendBurnRecord({
            chipName: selectedChip.name,
            family: selectedChip.family,
            action: 'READ',
            transport: 'WEBUSB',
            fileName: `${selectedChip.name}_readback.bin`,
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
        } else {
          setProgress(0);
          const msg =
            plan.supported && plan.burnSupported
              ? `${plan.modeLabel} supports Burn mode only; ROM bootloader does not allow full flash Readback.`
              : plan.reason || `${plan.modeLabel} does not support direct USB-OTG Read for ${selectedChip.name}.`;
          addLog(msg, 'warn');
          notify({ kind: 'warn', title: 'Direct OTG Read Unavailable', detail: msg, flashScreen: false });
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
          addLog
        );
        if (!res.success) setProgress(0);
        if (res.success && res.readbackBase64) {
          try {
            const bytes = base64ToUint8(res.readbackBase64);
            setReadbackBuffer(bytes);
            setHexSource('readback');
            setHexOffset(0);
            if (firmware) {
              const diff = await compareReadbackBytes(firmware.binary, bytes);
              setReadbackDiff(diff);
            }
          } catch {
            // ignore decode error
          }
        }
        addLog(res.message, res.success ? 'success' : 'error');
        notify({
          kind: res.success ? 'burn-pass' : 'burn-fail',
          title: res.success ? `Read PASS · ${selectedChip.name}` : `Read FAIL · ${selectedChip.name}`,
          detail: res.checksum || res.message,
        });
      } else {
        setProgress(0);
        addLog(`Connect a compatible USB-OTG programmer to read ${selectedChip.name}.`, 'warn');
      }
    } catch (err) {
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'Read failed.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: `Read Failed · ${selectedChip.name}`, detail: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleEraseChip = async () => {
    if (!connectedDevice) {
      addLog('Connect CH341A (WebUSB) or Windows PC Bridge to erase chip.', 'warn');
      return;
    }
    const t0 = performance.now();
    setIsBusy(true);
    setProgress(5);
    try {
      if (connectedDevice.transport === 'WEBUSB' && selectedChip.family === 'EEPROM') {
        await hardwareTransport.eraseEepromDirect(selectedChip, setProgress, addLog);
        const elapsed = Math.round(performance.now() - t0);
        appendBurnRecord({
          chipName: selectedChip.name,
          family: selectedChip.family,
          action: 'ERASE',
          transport: 'WEBUSB',
          fileName: '0xFF Blank',
          checksumSummary: 'Blank Verified',
          status: 'PASS',
          durationMs: elapsed,
        });
        onRecordAdded();
        notify({
          kind: 'burn-pass',
          title: `Erase Verified · ${selectedChip.name}`,
          detail: `All bytes erased to 0xFF in ${elapsed} ms`,
        });
      } else if (connectedDevice.transport === 'PC_BRIDGE') {
        const res = await hardwareTransport.runBridgeCommand(
          {
            action: 'ERASE',
            chipName: selectedChip.name,
            family: selectedChip.family,
            desktopTool: selectedChip.desktopTool,
            flashBytes: selectedChip.flashBytes,
          },
          setProgress,
          addLog
        );
        if (!res.success) setProgress(0);
        addLog(res.message, res.success ? 'success' : 'error');
        notify({
          kind: res.success ? 'burn-pass' : 'burn-fail',
          title: res.success ? `Erase PASS · ${selectedChip.name}` : `Erase FAIL · ${selectedChip.name}`,
          detail: res.message,
        });
      } else {
        setProgress(0);
        addLog(`Switch to PC Bridge to erase ${selectedChip.name}.`, 'warn');
      }
    } catch (err) {
      setProgress(0);
      const msg = err instanceof Error ? err.message : 'Erase failed.';
      addLog(msg, 'error');
      notify({ kind: 'burn-fail', title: `Erase Failed · ${selectedChip.name}`, detail: msg });
    } finally {
      setIsBusy(false);
    }
  };

  const handleReadUid = async () => {
    if (!connectedDevice || connectedDevice.transport !== 'PC_BRIDGE') {
      addLog(
        `Reading STM8 12-byte UID @ 0x${(selectedChip.uidAddress ?? 0x4865).toString(16).toUpperCase()} requires Windows PC Bridge (HaplSwim.dll).`,
        'warn'
      );
      return;
    }
    setIsBusy(true);
    try {
      const res = await hardwareTransport.runBridgeCommand(
        {
          action: 'READ_UID',
          chipName: selectedChip.name,
          family: selectedChip.family,
          desktopTool: selectedChip.desktopTool,
        },
        setProgress,
        addLog
      );
      addLog(res.uid ? `STM8 UID: ${res.uid}` : res.message, res.success ? 'success' : 'error');
    } catch (err) {
      addLog(err instanceof Error ? err.message : 'Read UID failed.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleUnlockSubmit = async () => {
    if (pinInput.trim() !== '9499') {
      setPinError('Invalid protection unlock PIN (MES Burn Password.cs requires 9499).');
      return;
    }
    setShowPinModal(false);
    setPinInput('');
    setPinError(null);
    if (!connectedDevice || connectedDevice.transport !== 'PC_BRIDGE') {
      addLog(
        `Unlock PIN verified (9499). Connect Windows PC Bridge to write CleanOption.bin / CSM unlock to ${selectedChip.name}.`,
        'warn'
      );
      return;
    }
    setIsBusy(true);
    try {
      const res = await hardwareTransport.runBridgeCommand(
        {
          action: 'UNLOCK',
          chipName: selectedChip.name,
          family: selectedChip.family,
          desktopTool: selectedChip.desktopTool,
          unlockPin: '9499',
        },
        setProgress,
        addLog
      );
      addLog(res.message, res.success ? 'success' : 'error');
    } catch (err) {
      addLog(err instanceof Error ? err.message : 'Unlock failed.', 'error');
    } finally {
      setIsBusy(false);
    }
  };

  const handleExportBinary = async () => {
    const activeBytes = hexSource === 'readback' ? readbackBuffer : firmware?.binary;
    if (!activeBytes || activeBytes.length === 0) return;
    const saved = await saveBytesToDevice(activeBytes, `${selectedChip.name}_${hexSource}.bin`);
    notify({ kind: 'burn-pass', title: 'Saved Binary', detail: saved });
  };

  const activeHexBytes = hexSource === 'readback' ? readbackBuffer : firmware?.binary ?? null;
  const hexRows = useMemo(
    () =>
      activeHexBytes
        ? formatHexDump(
            activeHexBytes,
            hexSource === 'firmware' ? firmware?.baseAddress ?? 0 : 0,
            hexOffset,
            512
          )
        : [],
    [activeHexBytes, hexSource, firmware?.baseAddress, hexOffset]
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-5">
      {clockWarning && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 px-4 py-3 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
          <span>
            System clock rollback detected compared to previous session. Encrypted .MEG quota burning is paused
            until device time is corrected.
          </span>
        </div>
      )}

      {/* Main 2-column desktop / stacked mobile layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT COLUMN (7 cols on lg): Target IC + Hardware Connection + Firmware Package */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Target IC Selector */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.chipSelector}</h2>
              </div>
              <button
                type="button"
                onClick={onOpenCompat}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 whitespace-nowrap cursor-pointer"
              >
                111 ICs · View Matrix
              </button>
            </div>

            {/* Horizontal scrollable family filter strip */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
              <button
                type="button"
                onClick={() => {
                  setFamilyFilter('ALL');
                  setShowChipDropdown(true);
                }}
                className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  familyFilter === 'ALL'
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.allFamilies}
              </button>
              {CHIP_FAMILIES.map((fam) => (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => {
                    setFamilyFilter(fam.id);
                    setShowChipDropdown(true);
                  }}
                  className={`h-8 px-2.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    familyFilter === fam.id
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {fam.shortLabel}
                </button>
              ))}
            </div>

            {/* Searchable Chip Picker */}
            <div className="relative">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={chipQuery}
                  onFocus={() => setShowChipDropdown(true)}
                  onChange={(e) => {
                    setChipQuery(e.target.value);
                    setShowChipDropdown(true);
                  }}
                  placeholder={t.searchChips}
                  className="w-full h-11 pl-9 pr-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-slate-800 focus:ring-2 focus:ring-teal-500"
                />
                {chipQuery && (
                  <button
                    type="button"
                    onClick={() => setChipQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {showChipDropdown && (
                <div className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 shadow-sm">
                  {filteredChips.length === 0 ? (
                    <div className="p-3 text-xs text-slate-500 dark:text-slate-400 text-center">No matching chips</div>
                  ) : (
                    filteredChips.map((chip) => {
                      const active = chip.id === selectedChip.id;
                      return (
                        <button
                          key={chip.id}
                          type="button"
                          onClick={() => {
                            onSelectChipId(chip.id);
                            setShowChipDropdown(false);
                            setChipQuery('');
                            addLog(`Selected target IC: ${chip.name} (${chip.interfaceType})`, 'info');
                          }}
                          className={`w-full px-3.5 py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                            active ? 'bg-teal-50/70 dark:bg-teal-950/50' : ''
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {chip.name}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {chip.vendor} · {chip.interfaceType} · {formatBytes(chip.flashBytes)}
                            </div>
                          </div>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                            {chip.supportMode === 'direct-webusb' ? 'Direct WebUSB' : chip.desktopTool}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Active Target Spec Summary */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-baseline justify-between gap-y-1.5 gap-x-4">
              <div>
                <span className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {selectedChip.name}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                  {selectedChip.vendor} · {selectedChip.interfaceType} · {formatBytes(selectedChip.flashBytes)}
                  {selectedChip.dataFlashBytes ? ` + ${formatBytes(selectedChip.dataFlashBytes)} DataFlash` : ''}
                </span>
              </div>
              <div className="text-xs font-mono text-teal-700 dark:text-teal-400">
                {selectedChip.supportMode === 'direct-webusb'
                  ? 'Direct Phone OTG & WebUSB Ready'
                  : `Bridge Tool: ${selectedChip.desktopTool}`}
              </div>
            </div>
            {(selectedChip.notes || familyMeta.phoneDirectNote) && (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {selectedChip.notes ? `${selectedChip.notes}. ` : ''}
                {familyMeta.phoneDirectNote}
              </p>
            )}
          </section>

          {/* 2. Hardware Transport Bar */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Usb className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Hardware Interface</h2>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                {(
                  [
                    { id: 'WEBUSB', label: t.connectWebUsb },
                    { id: 'WEBSERIAL', label: t.connectWebSerial },
                    { id: 'PC_BRIDGE', label: t.connectBridge },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTransportTab(tab.id)}
                    className={`px-2.5 h-8 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      transportTab === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {transportTab === 'PC_BRIDGE' && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={bridgeUrl}
                  onChange={(e) => setBridgeUrl(e.target.value)}
                  placeholder="ws://192.168.1.100:8765"
                  className="w-full sm:flex-1 h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={onOpenCompat}
                  className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Bridge Setup Guide
                </button>
              </div>
            )}

            {transportTab === 'WEBSERIAL' && (
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs text-slate-600 dark:text-slate-300">Baud Rate:</label>
                <select
                  value={serialBaud}
                  onChange={(e) => setSerialBaud(Number(e.target.value))}
                  className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 font-mono text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {[9600, 57600, 115200, 230400, 500000, 1000000].map((b) => (
                    <option key={b} value={b}>
                      {b} bps
                    </option>
                  ))}
                </select>
                {connectedDevice?.transport === 'WEBSERIAL' && (
                  <button
                    type="button"
                    onClick={() => hardwareTransport.pulseSerialReset(addLog).catch((e) => addLog(String(e), 'error'))}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Pulse DTR/RTS Reset
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="text-xs text-slate-600 dark:text-slate-300 min-w-0">
                {connectedDevice ? (
                  <div>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {connectedDevice.name}
                    </span>
                    {connectedDevice.vidHex && (
                      <span className="font-mono text-slate-500 dark:text-slate-400 ml-1.5">
                        ({connectedDevice.vidHex}:{connectedDevice.pidHex})
                      </span>
                    )}
                    {connectedDevice.details && (
                      <div className="text-slate-500 dark:text-slate-400 font-mono mt-0.5 truncate">
                        {connectedDevice.details}
                      </div>
                    )}
                  </div>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    {transportTab === 'WEBUSB'
                      ? 'Plug in CH341A, ST-LINK V2, or CMSIS-DAP via USB or Android OTG.'
                      : transportTab === 'WEBSERIAL'
                        ? 'Connect EZ-CUBE, MesDown, or UART bootloader serial adapter.'
                        : 'Connect to Windows PC running mesburn-bridge.mjs over local Wi-Fi.'}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {connectedDevice ? (
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    <Unplug className="w-3.5 h-3.5" />
                    <span>{t.disconnect}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={handleConnect}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-lg bg-slate-900 dark:bg-teal-600 hover:bg-slate-800 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    {transportTab === 'PC_BRIDGE' ? (
                      <Server className="w-3.5 h-3.5" />
                    ) : (
                      <Plug className="w-3.5 h-3.5" />
                    )}
                    <span>
                      Connect{' '}
                      {transportTab === 'WEBUSB'
                        ? 'WebUSB'
                        : transportTab === 'WEBSERIAL'
                          ? 'WebSerial'
                          : 'PC Bridge'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* 3. Firmware Package Loader & Automated Verification */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.firmwareLoader}</h2>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-500 dark:text-slate-400" htmlFor="des-key-wb">
                  DES Key:
                </label>
                <input
                  id="des-key-wb"
                  type="text"
                  maxLength={8}
                  value={desKey}
                  onChange={(e) => setDesKey(e.target.value)}
                  className="h-8 w-24 px-2 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-4 cursor-pointer bg-slate-50/50 dark:bg-slate-800/50 transition-colors">
              <input
                type="file"
                accept=".meg,.mec,.hex,.bin,.s19,.mot,.xml,.out,.prj,.socprj"
                className="sr-only"
                onChange={(e) => handleLoadFirmware(e.target.files?.[0])}
              />
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {firmware ? firmware.fileName : t.dropFirmware}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {firmware
                      ? `${formatBytes(firmware.binary.length)} decoded · SHA-256 ${firmware.sha256.slice(0, 16)}...`
                      : `Accepted for ${selectedChip.name}: ${selectedChip.acceptedExtensions.join(', ')}`}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0">
                  <FileUp className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>{firmware ? 'Replace' : 'Browse'}</span>
                </span>
              </div>
            </label>

            {firmware && (
              <>
                {/* .MEG / .MEC Decrypted Header Details */}
                {firmware.meg && (
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Package Type</div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                        {firmware.meg.isMecMerged ? 'Merged .MEC' : firmware.meg.isLegacyV22 ? '.MEG V2.2' : 'Encrypted .MEG'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Burn Quota</div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                        {quotaEntry
                          ? `${quotaEntry.usedCount} / ${quotaEntry.maxCount}`
                          : firmware.meg.burnQuota ?? 'Unlimited'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">Validity</div>
                      <div
                        className={`font-mono font-semibold tabular-nums mt-0.5 ${
                          firmware.meg.isExpired
                            ? 'text-red-600 dark:text-red-400'
                            : firmware.meg.expiringSoon
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {firmware.meg.expiryDays === null || firmware.meg.expiryDays >= 36000
                          ? 'Unlimited'
                          : firmware.meg.isExpired
                            ? 'Expired'
                            : `${firmware.meg.daysRemaining}d left`}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">CSM Unlock Keys</div>
                      <div className="font-mono text-slate-800 dark:text-slate-200 truncate mt-0.5">
                        {firmware.meg.csmKeys.length > 0 ? firmware.meg.csmKeys.join(' ') : 'None'}
                      </div>
                    </div>
                  </div>
                )}

                {/* Checksum Grid */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {t.checksumSummary}
                    </span>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 cursor-pointer">
                      <input
                        type="file"
                        accept=".bin,.hex,.s19,.meg,.mec"
                        className="sr-only"
                        onChange={(e) => handleCompareReadbackFile(e.target.files?.[0])}
                      />
                      <FileCheck2 className="w-3.5 h-3.5" />
                      <span>{t.compareReadback}</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {firmware.checksums.map((cs) => (
                      <div
                        key={cs.label}
                        className="rounded-lg bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700 px-3 py-2"
                      >
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{cs.label}</div>
                        <div className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                          {cs.value}
                        </div>
                        {cs.sublabel && (
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {cs.sublabel}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Automated Readback Diff Verification Result */}
                {readbackDiff && (
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-start gap-2.5 ${
                      readbackDiff.matched
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                        : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                    }`}
                  >
                    {readbackDiff.matched ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold">
                        {readbackDiff.matched
                          ? `Verification PASS — 100% match across ${readbackDiff.compareLength} bytes`
                          : `Verification FAIL — ${readbackDiff.mismatchCount} byte mismatch(es)`}
                      </div>
                      {!readbackDiff.matched && readbackDiff.firstMismatches.length > 0 && (
                        <div className="font-mono text-[11px] mt-1">
                          First diffs:{' '}
                          {readbackDiff.firstMismatches
                            .slice(0, 4)
                            .map(
                              (m) =>
                                `0x${m.address.toString(16).toUpperCase()}(exp ${m.expected
                                  .toString(16)
                                  .padStart(2, '0')} != got ${m.actual.toString(16).padStart(2, '0')})`
                            )
                            .join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN (5 cols on lg): Actions + Progress + Console / Hex Dump */}
        <div className="lg:col-span-5 space-y-5">
          {/* Primary Operations Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Flashing Operations</h2>
              {selectedChip.supportsProTiming && (
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={proTiming}
                    onChange={(e) => setProTiming(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-teal-600 focus:ring-teal-500"
                  />
                  <span>{t.proTiming}</span>
                </label>
              )}
            </div>

            {/* Primary CTA */}
            <button
              type="button"
              disabled={isBusy || !firmware}
              onClick={handleBurnAndVerify}
              className="w-full h-12 rounded-lg bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {isBusy ? `Working (${progress}%)...` : `${t.burnAndVerify} · ${selectedChip.name}`}
              </span>
            </button>

            {/* Progress Bar */}
            {(isBusy || progress > 0) && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>Progress</span>
                  <span>{progress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-teal-600 dark:bg-teal-500 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                  />
                </div>
              </div>
            )}

            {/* Secondary Hardware Actions */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={handleReadChip}
                className="h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>{t.readChip}</span>
              </button>

              <button
                type="button"
                disabled={isBusy}
                onClick={handleEraseChip}
                className="h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                <span>{t.eraseChip}</span>
              </button>

              {selectedChip.supportsUid && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={handleReadUid}
                  className="h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Fingerprint className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>{t.readUid}</span>
                </button>
              )}

              {selectedChip.supportsUnprotect && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setPinError(null);
                    setShowPinModal(true);
                  }}
                  className="h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <LockOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>{t.unlockChip}</span>
                </button>
              )}
            </div>
          </section>

          {/* Operation Console & Hex Inspector */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/50">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setInspectorTab('console')}
                  className={`px-2.5 h-7 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    inspectorTab === 'console'
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  <span>{t.consoleTitle}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectorTab('hex')}
                  className={`px-2.5 h-7 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                    inspectorTab === 'hex'
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.hexInspector}
                </button>
              </div>

              {inspectorTab === 'console' ? (
                <button
                  type="button"
                  onClick={() => setLogs([])}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                >
                  {t.clearLog}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!activeHexBytes}
                  onClick={handleExportBinary}
                  className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 dark:hover:text-teal-300 disabled:opacity-40 cursor-pointer"
                >
                  {t.exportBin}
                </button>
              )}
            </div>

            {inspectorTab === 'console' ? (
              <div className="bg-slate-950 text-slate-200 font-mono text-[11px] leading-relaxed p-3.5 h-72 sm:h-80 overflow-y-auto space-y-1.5">
                {logs.length === 0 ? (
                  <div className="text-slate-500">Console cleared.</div>
                ) : (
                  logs.map((entry) => (
                    <div key={entry.id} className="flex gap-2 break-words">
                      <span className="text-slate-500 shrink-0 tabular-nums">{entry.time}</span>
                      <span
                        className={
                          entry.level === 'success'
                            ? 'text-emerald-400'
                            : entry.level === 'warn'
                              ? 'text-amber-300'
                              : entry.level === 'error'
                                ? 'text-rose-400'
                                : 'text-slate-200'
                        }
                      >
                        {entry.text}
                      </span>
                    </div>
                  ))
                )}
                <div ref={consoleEndRef} />
              </div>
            ) : (
              <div className="p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setHexSource('firmware');
                        setHexOffset(0);
                      }}
                      className={`font-medium cursor-pointer ${
                        hexSource === 'firmware'
                          ? 'text-teal-700 dark:text-teal-400 underline'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Firmware ({firmware ? formatBytes(firmware.binary.length) : '0 B'})
                    </button>
                    <span className="text-slate-300 dark:text-slate-600">·</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHexSource('readback');
                        setHexOffset(0);
                      }}
                      className={`font-medium cursor-pointer ${
                        hexSource === 'readback'
                          ? 'text-teal-700 dark:text-teal-400 underline'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      Readback ({readbackBuffer ? formatBytes(readbackBuffer.length) : '0 B'})
                    </button>
                  </div>

                  {activeHexBytes && activeHexBytes.length > 512 && (
                    <div className="flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                      <button
                        type="button"
                        disabled={hexOffset === 0}
                        onClick={() => setHexOffset((o) => Math.max(0, o - 512))}
                        className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        Prev
                      </button>
                      <span className="text-slate-500 dark:text-slate-400">
                        0x{hexOffset.toString(16).toUpperCase()}
                      </span>
                      <button
                        type="button"
                        disabled={hexOffset + 512 >= activeHexBytes.length}
                        onClick={() => setHexOffset((o) => o + 512)}
                        className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>

                {hexRows.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                    Load a firmware file or read from a chip to inspect memory bytes.
                  </div>
                ) : (
                  <div className="bg-slate-950 text-slate-200 rounded-lg p-3 h-64 overflow-auto font-mono text-[10.5px] leading-5 tabular-nums">
                    {hexRows.map((row) => (
                      <div key={row.addr} className="whitespace-pre">
                        <span className="text-teal-400">{row.addr}</span>
                        {'  '}
                        <span className="text-slate-200">{row.hex}</span>
                        {'  '}
                        <span className="text-slate-500">{row.ascii}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Protection Unlock PIN Modal */}
      {showPinModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Unlock Readout Protection
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Enter the MES Burn engineer unlock PIN to clear readout protection on{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{selectedChip.name}</span>.
            </p>
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleUnlockSubmit()}
              placeholder="Enter unlock PIN (9499)"
              className="w-full h-11 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-sm tracking-widest focus:outline-none focus:ring-2 focus:ring-teal-500"
              autoFocus
            />
            {pinError && <div className="text-xs text-red-600 dark:text-red-400">{pinError}</div>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="flex-1 h-10 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUnlockSubmit}
                className="flex-1 h-10 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium cursor-pointer"
              >
                Verify & Unlock
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
