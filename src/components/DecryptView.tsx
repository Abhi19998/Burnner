import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  FileKey2,
  KeyRound,
  RotateCcw,
  Save,
  Sparkles,
  Unlock,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { ALL_CHIPS, formatBytes, type ChipSpec } from '../data/chips';
import {
  DEFAULT_DES_KEY,
  autoDetectDecryptFile,
  bytesToIntelHex,
  bytesToMotorolaS19,
  decryptAnyFile,
  formatHexDump,
  rememberDecryptKey,
  suggestDecryptedSaveFormats,
  type DecryptAlgorithm,
  type DecryptKeyFormat,
  type DecryptPadding,
  type DecryptedFileResult,
  type ParsedFirmware,
  type SaveFormatKind,
} from '../lib/firmwareEngine';
import { saveBytesToDevice, saveTextToDevice } from '../lib/fileDownload';
import type { Translations } from '../lib/i18n';
import { useToast } from './ToastProvider';

interface DecryptViewProps {
  t: Translations;
  selectedChipId: string;
  onSendToBurn: (firmware: ParsedFirmware, chipId?: string) => void;
}

type DecryptModeOption = 'AUTO' | DecryptAlgorithm;

const ALGORITHM_OPTIONS: Array<{
  id: DecryptModeOption;
  label: string;
  hint: string;
}> = [
  {
    id: 'AUTO',
    label: 'Auto-Detect Method & Key (Recommended)',
    hint: 'Automatically detects MES Burn DES-CBC (.MEG/.MEC) & DES key, OpenSSL AES, whole-file DES/AES, 1-byte XOR, or Base64.',
  },
  {
    id: 'MES_DES_LINES',
    label: 'MES Burn DES-CBC (.MEG / .MEC)',
    hint: 'Line-by-line DES-CBC used by MES Burn packages (default key: 32310564).',
  },
  {
    id: 'AES_CBC',
    label: 'AES-128 / AES-256 (CBC)',
    hint: 'Whole-file AES-CBC for raw binary, Base64, or OpenSSL Salted__ encrypted files.',
  },
  {
    id: 'AES_ECB',
    label: 'AES-128 / AES-256 (ECB)',
    hint: 'Whole-file AES-ECB block decryption (no IV required).',
  },
  {
    id: 'DES_CBC_RAW',
    label: 'DES-CBC (Whole File)',
    hint: 'Standard single-DES CBC decryption on raw binary or Base64 ciphertext.',
  },
  {
    id: 'TRIPLE_DES_CBC',
    label: 'Triple DES / 3DES (CBC)',
    hint: '3DES-CBC decryption with 16/24-byte key or passphrase.',
  },
  {
    id: 'XOR_KEY',
    label: 'XOR Stream (Hex / Text Key)',
    hint: 'Repeats a byte/hex or ASCII key across every byte of any firmware or binary file.',
  },
  {
    id: 'BASE64_DECODE',
    label: 'Base64 Decode',
    hint: 'Decodes Base64-encoded text files back into raw binary or readable text.',
  },
];

function getAlgoShortName(algo: DecryptAlgorithm): string {
  switch (algo) {
    case 'MES_DES_LINES':
      return 'MES Burn DES-CBC (.MEG/.MEC)';
    case 'AES_CBC':
      return 'AES-CBC';
    case 'AES_ECB':
      return 'AES-ECB';
    case 'DES_CBC_RAW':
      return 'DES-CBC (Whole File)';
    case 'TRIPLE_DES_CBC':
      return '3DES-CBC';
    case 'XOR_KEY':
      return 'XOR Stream';
    case 'BASE64_DECODE':
      return 'Base64 Decode';
  }
}

export function DecryptView({ t, selectedChipId, onSendToBurn }: DecryptViewProps) {
  const { notify } = useToast();
  const [mode, setMode] = useState<DecryptModeOption>('AUTO');
  const [key, setKey] = useState('');
  const [keyFormat, setKeyFormat] = useState<DecryptKeyFormat>('utf8');
  const [iv, setIv] = useState('');
  const [padding, setPadding] = useState<DecryptPadding>('pkcs7');
  const [inputEncoding, setInputEncoding] = useState<'auto' | 'raw' | 'base64'>('auto');

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [result, setResult] = useState<DecryptedFileResult | null>(null);
  const [detectedInfo, setDetectedInfo] = useState<{
    algorithm: DecryptAlgorithm;
    key: string;
    keyFormat: DecryptKeyFormat;
    summary: string;
  } | null>(null);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [selectedSaveFormat, setSelectedSaveFormat] = useState<SaveFormatKind>('bin');
  const [saveFileName, setSaveFileName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const [previewTab, setPreviewTab] = useState<'text' | 'hex'>('text');
  const [hexOffset, setHexOffset] = useState(0);
  const [copiedText, setCopiedText] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const formatInfo = useMemo(
    () => (result ? suggestDecryptedSaveFormats(result) : null),
    [result]
  );

  const recommendedFormat = useMemo(
    () => formatInfo?.suggestions.find((s) => s.recommended) ?? formatInfo?.suggestions[0] ?? null,
    [formatInfo]
  );

  const fallbackChip: ChipSpec = useMemo(
    () => ALL_CHIPS.find((c) => c.id === selectedChipId) ?? ALL_CHIPS[5],
    [selectedChipId]
  );

  const activeAlgoMeta = useMemo(
    () => ALGORITHM_OPTIONS.find((a) => a.id === mode) ?? ALGORITHM_OPTIONS[0],
    [mode]
  );

  const runDecrypt = async (
    file: File,
    overrides?: {
      mode?: DecryptModeOption;
      key?: string;
      keyFormat?: DecryptKeyFormat;
      iv?: string;
      padding?: DecryptPadding;
      inputEncoding?: 'auto' | 'raw' | 'base64';
    }
  ) => {
    const activeMode = overrides?.mode ?? mode;
    const useKey = overrides?.key ?? key;
    const useKeyFormat = overrides?.keyFormat ?? keyFormat;
    const useIv = overrides?.iv ?? iv;
    const usePadding = overrides?.padding ?? padding;
    const useInputEncoding = overrides?.inputEncoding ?? inputEncoding;

    setIsDecrypting(true);
    setError(null);
    try {
      if (activeMode === 'AUTO') {
        const auto = await autoDetectDecryptFile(file, fallbackChip, useKey);
        if (auto.matched && auto.result) {
          setResult(auto.result);
          setDetectedInfo({
            algorithm: auto.detectedAlgorithm,
            key: auto.detectedKey,
            keyFormat: auto.detectedKeyFormat,
            summary: auto.detectionSummary,
          });
          setKey(auto.detectedKey);
          setKeyFormat(auto.detectedKeyFormat);
          setSaveFileName(`${auto.result.baseName}_decrypted${auto.result.payloadExtension}`);
          setHexOffset(0);
          setPreviewTab(auto.result.payloadText ? 'text' : 'hex');
          notify({
            kind: 'firmware-parsed',
            title: `Auto-Decrypted ${file.name}`,
            detail: auto.detectionSummary,
          });
        } else {
          // Switch mode selector to the detected container format so the user only needs to enter their private key
          setResult(null);
          setDetectedInfo(null);
          setMode(auto.detectedAlgorithm);
          setKeyFormat(auto.detectedKeyFormat);
          if (auto.detectedKey && !useKey) {
            setKey(auto.detectedKey);
          }
          const msg = auto.suggestedHint || auto.detectionSummary;
          setError(msg);
          notify({ kind: 'warn', title: 'Custom Key Needed', detail: msg });
        }
        return;
      }

      const decrypted = await decryptAnyFile(file, {
        algorithm: activeMode,
        key: useKey,
        keyFormat: useKeyFormat,
        iv: useIv,
        padding: usePadding,
        inputIsBase64: useInputEncoding,
        fallbackChip,
      });
      if (useKey.trim()) {
        rememberDecryptKey(useKey.trim());
      }
      setResult(decrypted);
      setDetectedInfo({
        algorithm: activeMode,
        key: useKey,
        keyFormat: useKeyFormat,
        summary: `Decrypted using ${getAlgoShortName(activeMode)}${useKey ? ` · Key "${useKey}"` : ''}`,
      });
      setSaveFileName(`${decrypted.baseName}_decrypted${decrypted.payloadExtension}`);
      setHexOffset(0);
      setPreviewTab(decrypted.payloadText ? 'text' : 'hex');
      notify({
        kind: 'firmware-parsed',
        title: `Decrypted ${file.name}`,
        detail: `${decrypted.payloadFormat} · ${formatBytes(decrypted.binary.length)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to decrypt file.';
      setResult(null);
      setDetectedInfo(null);
      setError(msg);
      notify({ kind: 'burn-fail', title: 'Decryption Failed', detail: msg, flashScreen: false });
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setSourceFile(file);
    await runDecrypt(file, { mode: 'AUTO' });
    if (mode !== 'AUTO') {
      setMode('AUTO');
    }
  };

  const handleDecryptClick = async () => {
    if (!sourceFile) return;
    await runDecrypt(sourceFile);
  };

  const handleAutoDetectAgain = async () => {
    if (!sourceFile) return;
    setMode('AUTO');
    await runDecrypt(sourceFile, { mode: 'AUTO' });
  };

  const openSaveDialog = (presetFormat?: SaveFormatKind) => {
    if (!result || !formatInfo) return;
    const target =
      (presetFormat ? formatInfo.suggestions.find((s) => s.id === presetFormat) : null) ??
      recommendedFormat ??
      formatInfo.suggestions[0];
    if (!target) return;
    setSelectedSaveFormat(target.id);
    setSaveFileName(target.defaultFileName);
    setSaveModalOpen(true);
  };

  const handleSelectSaveFormat = (formatId: SaveFormatKind) => {
    if (!formatInfo) return;
    const nextOpt = formatInfo.suggestions.find((s) => s.id === formatId);
    if (!nextOpt) return;
    setSelectedSaveFormat(formatId);

    // Keep user's custom base name if they typed one, otherwise use the option's default filename
    const currentTrimmed = saveFileName.trim();
    if (!currentTrimmed || formatId === 'inee_bin' || formatId === 'full_txt') {
      setSaveFileName(nextOpt.defaultFileName);
    } else {
      const stripped = currentTrimmed.replace(/\.[^./\\]+$/, '');
      setSaveFileName(`${stripped}${nextOpt.extension}`);
    }
  };

  const handleConfirmSave = async () => {
    if (!result || !formatInfo) return;
    const chosen =
      formatInfo.suggestions.find((s) => s.id === selectedSaveFormat) ??
      formatInfo.suggestions[0];
    if (!chosen) return;

    const rawName = saveFileName.trim() || chosen.defaultFileName;
    const finalName = rawName.includes('.') ? rawName : `${rawName}${chosen.extension}`;

    setIsSaving(true);
    try {
      let savedLocation: string;
      if (chosen.id === 'hex') {
        const content =
          result.payloadFormat === 'HEX' && result.payloadText
            ? result.payloadText
            : bytesToIntelHex(result.binary, result.baseAddress);
        savedLocation = await saveTextToDevice(content, finalName, chosen.mimeType);
      } else if (chosen.id === 's19') {
        const content =
          result.payloadFormat === 'S19' && result.payloadText
            ? result.payloadText
            : bytesToMotorolaS19(result.binary, result.baseAddress);
        savedLocation = await saveTextToDevice(content, finalName, chosen.mimeType);
      } else if (chosen.id === 'xml' || chosen.id === 'json' || chosen.id === 'csv' || chosen.id === 'txt') {
        const content = result.payloadText ?? result.fullDecryptedText;
        savedLocation = await saveTextToDevice(content, finalName, chosen.mimeType);
      } else if (chosen.id === 'full_txt') {
        savedLocation = await saveTextToDevice(result.fullDecryptedText, finalName, chosen.mimeType);
      } else if (chosen.id === 'inee_bin') {
        const bytes = result.parsed?.meg?.inEeBinBytes ?? new Uint8Array(0);
        savedLocation = await saveBytesToDevice(bytes, finalName, chosen.mimeType);
      } else {
        // bin, elf, pdf, zip, png, jpg -> exact raw decrypted bytes
        savedLocation = await saveBytesToDevice(result.binary, finalName, chosen.mimeType);
      }

      setSaveModalOpen(false);
      notify({
        kind: 'burn-pass',
        title: `Saved as ${chosen.extension.toUpperCase()}`,
        detail: savedLocation,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save file.';
      notify({ kind: 'burn-fail', title: 'Save Failed', detail: msg, flashScreen: false });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyPreview = () => {
    if (!result) return;
    const textToCopy = result.payloadText ?? result.fullDecryptedText;
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
  };

  const handleCopyDetectedKey = () => {
    if (!detectedInfo?.key) return;
    navigator.clipboard?.writeText(detectedInfo.key);
    setCopiedKey(true);
    window.setTimeout(() => setCopiedKey(false), 1800);
  };

  const hexRows = useMemo(
    () =>
      result && result.binary.length > 0
        ? formatHexDump(result.binary, result.baseAddress, hexOffset, 512)
        : [],
    [result, hexOffset]
  );

  const previewLines = useMemo(() => {
    if (!result) return [];
    const src = result.payloadText ?? result.fullDecryptedText;
    return src ? src.split(/\r?\n/).slice(0, 120) : [];
  }, [result]);

  const totalPreviewLines = useMemo(() => {
    if (!result) return 0;
    const src = result.payloadText ?? result.fullDecryptedText;
    return src ? src.split(/\r?\n/).length : 0;
  }, [result]);

  const meg = result?.parsed?.meg ?? null;
  const needsKey = mode !== 'BASE64_DECODE';
  const isSymmetricBlock =
    mode === 'AES_CBC' ||
    mode === 'AES_ECB' ||
    mode === 'DES_CBC_RAW' ||
    mode === 'TRIPLE_DES_CBC';
  const supportsIv =
    mode === 'AES_CBC' || mode === 'DES_CBC_RAW' || mode === 'TRIPLE_DES_CBC';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight flex items-center gap-2">
          <Unlock className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          <span>{t.decryptTitle}</span>
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.decryptSubtitle}</p>
      </div>

      {/* Step 1: Upload + Auto-Detect Cipher & Key Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* File Drop / Picker FIRST so uploading immediately runs Auto-Detect */}
        <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-5 cursor-pointer bg-slate-50/60 dark:bg-slate-800/40 transition-colors">
          <input
            type="file"
            className="sr-only"
            onChange={(e) => handleFileSelected(e.target.files?.[0])}
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/70 flex items-center justify-center shrink-0">
                <FileKey2 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {sourceFile ? sourceFile.name : 'Upload any encrypted file — Auto-Detects Method & Key'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {sourceFile
                    ? `${formatBytes(sourceFile.size)} loaded · 100% offline decryption on your device`
                    : 'Supports .MEG, .MEC, .ENC, .BIN, .HEX, .TXT — automatically identifies DES, AES, XOR, or Base64'}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>{sourceFile ? 'Change File' : 'Upload Any File'}</span>
            </span>
          </div>
        </label>

        {/* Cipher Algorithm Selector + Optional / Manual Key */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Decryption Method</span>
            </label>
            <select
              value={mode}
              onChange={(e) => {
                const next = e.target.value as DecryptModeOption;
                setMode(next);
                if (next === 'MES_DES_LINES' && !key) {
                  setKey(DEFAULT_DES_KEY);
                }
              }}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              {ALGORITHM_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{activeAlgoMeta.hint}</p>
          </div>

          {needsKey && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>
                    {mode === 'AUTO'
                      ? 'Key (Auto-Detected — Optional Hint)'
                      : mode === 'MES_DES_LINES'
                        ? 'DES Key (8-char)'
                        : mode === 'XOR_KEY'
                          ? 'XOR Key'
                          : 'Decryption Key / Passphrase'}
                  </span>
                </label>
                {mode === 'MES_DES_LINES' && key !== DEFAULT_DES_KEY && (
                  <button
                    type="button"
                    onClick={() => setKey(DEFAULT_DES_KEY)}
                    className="inline-flex items-center gap-1 text-[11px] text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Default ({DEFAULT_DES_KEY})</span>
                  </button>
                )}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={mode === 'MES_DES_LINES' ? 8 : 256}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder={
                    mode === 'AUTO'
                      ? 'Leave blank to auto-detect key...'
                      : mode === 'MES_DES_LINES'
                        ? DEFAULT_DES_KEY
                        : keyFormat === 'hex'
                          ? 'e.g. 00 11 22 33...'
                          : 'Enter key or passphrase'
                  }
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {mode !== 'AUTO' && mode !== 'MES_DES_LINES' && (
                  <select
                    value={keyFormat}
                    onChange={(e) => setKeyFormat(e.target.value as DecryptKeyFormat)}
                    className="h-10 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
                    title="Key Encoding"
                  >
                    <option value="utf8">Text</option>
                    <option value="hex">Hex</option>
                    {isSymmetricBlock && <option value="passphrase">Passphrase</option>}
                  </select>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Advanced Symmetric Options (IV / Padding / Input Encoding) */}
        {isSymmetricBlock && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
            {supportsIv && keyFormat !== 'passphrase' && (
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                  IV (optional, defaults to zero / key)
                </label>
                <input
                  type="text"
                  value={iv}
                  onChange={(e) => setIv(e.target.value)}
                  placeholder={keyFormat === 'hex' ? 'Hex IV bytes...' : 'Text IV...'}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Padding
              </label>
              <select
                value={padding}
                onChange={(e) => setPadding(e.target.value as DecryptPadding)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="pkcs7">PKCS7 (Standard)</option>
                <option value="nopadding">No Padding (Raw Binary)</option>
                <option value="zeropadding">Zero Padding</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Input File Encoding
              </label>
              <select
                value={inputEncoding}
                onChange={(e) => setInputEncoding(e.target.value as 'auto' | 'raw' | 'base64')}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="auto">Auto-Detect (Raw or Base64)</option>
                <option value="raw">Raw Binary Ciphertext</option>
                <option value="base64">Base64 Text Ciphertext</option>
              </select>
            </div>
          </div>
        )}

        {sourceFile && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {mode !== 'AUTO' && (
              <button
                type="button"
                disabled={isDecrypting}
                onClick={handleAutoDetectAgain}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Auto-Detect Again</span>
              </button>
            )}
            <button
              type="button"
              disabled={isDecrypting}
              onClick={handleDecryptClick}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>
                {isDecrypting
                  ? 'Detecting & Decrypting...'
                  : mode === 'AUTO'
                    ? 'Auto-Detect & Decrypt'
                    : 'Decrypt File Now'}
              </span>
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-3.5 py-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}
      </section>

      {/* Decrypted Result & Save Section */}
      {result && (
        <>
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Decrypted Successfully
                </h2>
                <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md">
                  {result.payloadFormat} · {formatBytes(result.binary.length)}
                </span>
              </div>
              {detectedInfo?.algorithm === 'MES_DES_LINES' && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {result.decryptedLines.length}/{result.totalLines} lines decoded
                  {result.failedLines > 0 ? ` (${result.failedLines} skipped)` : ''}
                </span>
              )}
            </div>

            {/* Detected Method & Key Banner */}
            {detectedInfo && (
              <div className="rounded-xl bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <span className="inline-flex items-center gap-1 font-semibold text-teal-900 dark:text-teal-200">
                    <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span>Method:</span>
                  </span>
                  <span className="font-mono text-teal-800 dark:text-teal-300">
                    {getAlgoShortName(detectedInfo.algorithm)}
                  </span>
                  {detectedInfo.key && (
                    <>
                      <span className="text-teal-400 dark:text-teal-700">·</span>
                      <span className="font-semibold text-teal-900 dark:text-teal-200">
                        {detectedInfo.algorithm === 'MES_DES_LINES' ? 'DES Key:' : 'Key:'}
                      </span>
                      <code className="font-mono font-semibold px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-900 dark:text-teal-200">
                        {detectedInfo.keyFormat === 'hex'
                          ? `0x${detectedInfo.key}`
                          : detectedInfo.key}
                      </code>
                    </>
                  )}
                </div>
                {detectedInfo.key && (
                  <button
                    type="button"
                    onClick={handleCopyDetectedKey}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-teal-700 dark:text-teal-300 hover:underline shrink-0 cursor-pointer"
                  >
                    {copiedKey ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedKey ? 'Copied Key' : 'Copy Key'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Decrypted .MEG / .MEC Header Metadata Grid */}
            {meg && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Target IC</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 flex items-center gap-1 truncate">
                    <Cpu className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                    <span className="truncate">
                      {meg.matchedChip?.name ?? meg.chipNameRaw ?? 'Generic'}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Package Type</div>
                  <div className="font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {meg.isMecMerged
                      ? 'Merged .MEC'
                      : meg.isLegacyV22
                        ? '.MEG Legacy V2.2'
                        : 'Encrypted .MEG'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Burn Quota</div>
                  <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                    {meg.burnQuota !== null ? meg.burnQuota : 'Unlimited'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Created / Validity</div>
                  <div
                    className={`font-mono font-semibold tabular-nums mt-0.5 ${
                      meg.isExpired
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {meg.createdTimestampMs
                      ? new Date(meg.createdTimestampMs).toLocaleDateString()
                      : 'N/A'}
                    {meg.isExpired
                      ? ' (Expired)'
                      : meg.daysRemaining !== null
                        ? ` (${meg.daysRemaining}d)`
                        : ''}
                  </div>
                </div>
              </div>
            )}

            {/* Checksums & CSM Keys */}
            {(meg?.csmKeys?.length || result.parsed?.checksums?.length) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                {result.parsed?.checksums && result.parsed.checksums.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Calculated Checksums</div>
                    <div className="flex flex-wrap gap-2">
                      {result.parsed.checksums.map((cs) => (
                        <div
                          key={cs.label}
                          className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]"
                        >
                          <span className="text-slate-500 dark:text-slate-400">{cs.label}: </span>
                          <span className="font-semibold text-teal-700 dark:text-teal-300">
                            {cs.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {meg && meg.csmKeys.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-slate-500 dark:text-slate-400">Embedded CSM Keys</div>
                    <div className="font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 break-all">
                      {meg.csmKeys.join(' · ')}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 break-all">
              SHA-256: <span className="text-slate-700 dark:text-slate-300">{result.sha256}</span>
            </div>

            {/* Save File Section (asks format before saving, suggests based on decrypted content) */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                    <span>Save Decrypted File</span>
                    {recommendedFormat && (
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-2 py-0.5 rounded-md">
                        <Sparkles className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                        <span>Suggested: {recommendedFormat.extension.toUpperCase()}</span>
                      </span>
                    )}
                  </div>
                  {formatInfo && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Detected <span className="font-medium text-slate-700 dark:text-slate-300">{formatInfo.detectedLabel}</span> — click Save File to choose or confirm output format ({formatInfo.suggestions.map((s) => s.extension.toUpperCase()).join(', ')}).
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openSaveDialog()}
                    className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save File...</span>
                  </button>

                  {result.parsed && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendToBurn(result.parsed!, result.parsed!.meg?.matchedChip?.id)
                      }
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-teal-700 dark:text-teal-400 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>Load in Quick Burn →</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Decrypted Content Preview (Text / Hex) */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 dark:bg-slate-800/50">
              <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => setPreviewTab('text')}
                  className={`px-3 h-7 rounded-md text-xs font-medium cursor-pointer ${
                    previewTab === 'text'
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Text Preview ({result.payloadFormat})
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewTab('hex')}
                  className={`px-3 h-7 rounded-md text-xs font-medium cursor-pointer ${
                    previewTab === 'hex'
                      ? 'bg-slate-900 dark:bg-teal-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Hex Dump ({formatBytes(result.binary.length)})
                </button>
              </div>

              {previewTab === 'text' ? (
                previewLines.length > 0 && (
                  <button
                    type="button"
                    onClick={handleCopyPreview}
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {copiedText ? (
                      <Check className="w-3.5 h-3.5" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedText ? 'Copied' : 'Copy Text'}</span>
                  </button>
                )
              ) : (
                result.binary.length > 512 && (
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
                      0x{(result.baseAddress + hexOffset).toString(16).toUpperCase()}
                    </span>
                    <button
                      type="button"
                      disabled={hexOffset + 512 >= result.binary.length}
                      onClick={() => setHexOffset((o) => o + 512)}
                      className="px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                )
              )}
            </div>

            {previewTab === 'text' ? (
              <div className="p-3.5 space-y-2">
                {previewLines.length === 0 ? (
                  <div className="h-52 flex items-center justify-center text-xs text-slate-400">
                    Binary output detected — switch to Hex Dump to inspect bytes or click Save File above.
                  </div>
                ) : (
                  <>
                    <pre className="bg-slate-950 text-emerald-300/95 rounded-xl p-3.5 h-72 overflow-auto font-mono text-[11px] leading-5 whitespace-pre">
                      {previewLines.join('\n')}
                    </pre>
                    {totalPreviewLines > 120 && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Showing first 120 of {totalPreviewLines.toLocaleString()} lines. Click Save File above to download the complete decrypted file.
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="p-3.5">
                {hexRows.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-slate-400">
                    No binary bytes available for hex preview.
                  </div>
                ) : (
                  <div className="bg-slate-950 text-slate-200 rounded-xl p-3.5 h-72 overflow-auto font-mono text-[10.5px] leading-5 tabular-nums">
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
        </>
      )}

      {/* Ask File Format Before Save Modal */}
      {saveModalOpen && result && formatInfo && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => !isSaving && setSaveModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Save className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Choose File Format to Save</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Detected content:{' '}
                  <span className="font-semibold text-teal-700 dark:text-teal-300">
                    {formatInfo.detectedLabel}
                  </span>{' '}
                  ({formatInfo.detectedExtension.toUpperCase()})
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setSaveModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Close save dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Format Options List */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Suggested Formats for This Decrypted File
                </div>
                <div className="space-y-2">
                  {formatInfo.suggestions.map((opt) => {
                    const isSelected = selectedSaveFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectSaveFormat(opt.id)}
                        className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer flex items-start gap-3 ${
                          isSelected
                            ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50 ring-1 ring-teal-500/40'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 mt-0.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'border-teal-600 dark:border-teal-400'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {isSelected && (
                            <span className="w-2 h-2 rounded-full bg-teal-600 dark:bg-teal-400" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {opt.label}
                            </span>
                            {opt.recommended && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-teal-600 text-white text-[10px] font-semibold">
                                <Sparkles className="w-2.5 h-2.5" />
                                <span>Suggested</span>
                              </span>
                            )}
                            {opt.isConverted && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-medium">
                                Auto-Convert
                              </span>
                            )}
                            <span className="ml-auto font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              ~{formatBytes(opt.sizeBytes)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {opt.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Editable File Name */}
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Output File Name
                </label>
                <input
                  type="text"
                  value={saveFileName}
                  onChange={(e) => setSaveFileName(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setSaveModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmSave}
                className="inline-flex items-center gap-1.5 h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Saving...'
                    : `Save as ${(
                        formatInfo.suggestions.find((s) => s.id === selectedSaveFormat)
                          ?.extension ?? '.bin'
                      ).toUpperCase()}`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
