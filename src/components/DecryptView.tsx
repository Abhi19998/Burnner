import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  FileCode2,
  FileKey2,
  FileText,
  KeyRound,
  RotateCcw,
  Save,
  Unlock,
  Upload,
  Zap,
} from 'lucide-react';
import { ALL_CHIPS, formatBytes, type ChipSpec } from '../data/chips';
import {
  DEFAULT_DES_KEY,
  decryptAnyFile,
  formatHexDump,
  type DecryptAlgorithm,
  type DecryptKeyFormat,
  type DecryptPadding,
  type DecryptedFileResult,
  type ParsedFirmware,
} from '../lib/firmwareEngine';
import { saveBytesToDevice, saveTextToDevice } from '../lib/fileDownload';
import type { Translations } from '../lib/i18n';
import { useToast } from './ToastProvider';

interface DecryptViewProps {
  t: Translations;
  selectedChipId: string;
  onSendToBurn: (firmware: ParsedFirmware, chipId?: string) => void;
}

const ALGORITHM_OPTIONS: Array<{
  id: DecryptAlgorithm;
  label: string;
  hint: string;
}> = [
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

export function DecryptView({ t, selectedChipId, onSendToBurn }: DecryptViewProps) {
  const { notify } = useToast();
  const [algorithm, setAlgorithm] = useState<DecryptAlgorithm>('MES_DES_LINES');
  const [key, setKey] = useState(DEFAULT_DES_KEY);
  const [keyFormat, setKeyFormat] = useState<DecryptKeyFormat>('utf8');
  const [iv, setIv] = useState('');
  const [padding, setPadding] = useState<DecryptPadding>('pkcs7');
  const [inputEncoding, setInputEncoding] = useState<'auto' | 'raw' | 'base64'>('auto');

  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [result, setResult] = useState<DecryptedFileResult | null>(null);
  const [saveFileName, setSaveFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDecrypting, setIsDecrypting] = useState(false);

  const [previewTab, setPreviewTab] = useState<'text' | 'hex'>('text');
  const [hexOffset, setHexOffset] = useState(0);
  const [copiedText, setCopiedText] = useState(false);

  const fallbackChip: ChipSpec = useMemo(
    () => ALL_CHIPS.find((c) => c.id === selectedChipId) ?? ALL_CHIPS[5],
    [selectedChipId]
  );

  const activeAlgoMeta = useMemo(
    () => ALGORITHM_OPTIONS.find((a) => a.id === algorithm) ?? ALGORITHM_OPTIONS[0],
    [algorithm]
  );

  const runDecrypt = async (
    file: File,
    overrides?: {
      algorithm?: DecryptAlgorithm;
      key?: string;
      keyFormat?: DecryptKeyFormat;
      iv?: string;
      padding?: DecryptPadding;
      inputEncoding?: 'auto' | 'raw' | 'base64';
    }
  ) => {
    const algo = overrides?.algorithm ?? algorithm;
    const useKey = overrides?.key ?? key;
    const useKeyFormat = overrides?.keyFormat ?? keyFormat;
    const useIv = overrides?.iv ?? iv;
    const usePadding = overrides?.padding ?? padding;
    const useInputEncoding = overrides?.inputEncoding ?? inputEncoding;

    setIsDecrypting(true);
    setError(null);
    try {
      const decrypted = await decryptAnyFile(file, {
        algorithm: algo,
        key: useKey,
        keyFormat: useKeyFormat,
        iv: useIv,
        padding: usePadding,
        inputIsBase64: useInputEncoding,
        fallbackChip,
      });
      setResult(decrypted);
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
      setError(msg);
      notify({ kind: 'burn-fail', title: 'Decryption Failed', detail: msg, flashScreen: false });
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setSourceFile(file);
    const ext = ('.' + (file.name.split('.').pop() ?? '')).toLowerCase();
    // Auto-select MES_DES_LINES when uploading .meg / .mec
    if ((ext === '.meg' || ext === '.mec') && algorithm !== 'MES_DES_LINES') {
      setAlgorithm('MES_DES_LINES');
      const nextKey = key || DEFAULT_DES_KEY;
      setKey(nextKey);
      await runDecrypt(file, { algorithm: 'MES_DES_LINES', key: nextKey });
      return;
    }
    await runDecrypt(file);
  };

  const handleDecryptClick = async () => {
    if (!sourceFile) return;
    await runDecrypt(sourceFile);
  };

  const handleSaveCustomOutput = async () => {
    if (!result) return;
    const finalName =
      saveFileName.trim() || `${result.baseName}_decrypted${result.payloadExtension}`;
    const lower = finalName.toLowerCase();
    let savedLocation: string;
    if (
      result.payloadText &&
      (lower.endsWith('.hex') ||
        lower.endsWith('.s19') ||
        lower.endsWith('.mot') ||
        lower.endsWith('.xml') ||
        lower.endsWith('.txt') ||
        lower.endsWith('.json') ||
        lower.endsWith('.csv'))
    ) {
      savedLocation = await saveTextToDevice(result.payloadText, finalName);
    } else {
      savedLocation = await saveBytesToDevice(result.binary, finalName);
    }
    notify({
      kind: 'burn-pass',
      title: 'Saved Decrypted File',
      detail: savedLocation,
    });
  };

  const handleDownloadPayloadText = async () => {
    if (!result || !result.payloadText) return;
    const saved = await saveTextToDevice(
      result.payloadText,
      `${result.baseName}_decrypted${result.payloadExtension}`
    );
    notify({ kind: 'burn-pass', title: 'Saved Decrypted File', detail: saved });
  };

  const handleDownloadBinary = async () => {
    if (!result || result.binary.length === 0) return;
    const saved = await saveBytesToDevice(result.binary, `${result.baseName}_decrypted.bin`);
    notify({ kind: 'burn-pass', title: 'Saved Decrypted Binary', detail: saved });
  };

  const handleDownloadInEeBin = async () => {
    const bytes = result?.parsed?.meg?.inEeBinBytes;
    if (!result || !bytes || bytes.length === 0) return;
    const name = result.parsed?.meg?.inEeBinName || `${result.baseName}_InEE.bin`;
    const safeName = name.toLowerCase().endsWith('.bin') ? name : `${name}.bin`;
    const saved = await saveBytesToDevice(bytes, safeName);
    notify({ kind: 'burn-pass', title: 'Saved InEE Binary', detail: saved });
  };

  const handleDownloadFullText = async () => {
    if (!result || !result.fullDecryptedText) return;
    const saved = await saveTextToDevice(
      result.fullDecryptedText,
      `${result.baseName}_decrypted_full.txt`
    );
    notify({ kind: 'burn-pass', title: 'Saved Full Decrypted Text', detail: saved });
  };

  const handleCopyPreview = () => {
    if (!result) return;
    const textToCopy = result.payloadText ?? result.fullDecryptedText;
    if (!textToCopy) return;
    navigator.clipboard?.writeText(textToCopy);
    setCopiedText(true);
    window.setTimeout(() => setCopiedText(false), 1800);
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
  const needsKey = algorithm !== 'BASE64_DECODE';
  const isSymmetricBlock =
    algorithm === 'AES_CBC' ||
    algorithm === 'AES_ECB' ||
    algorithm === 'DES_CBC_RAW' ||
    algorithm === 'TRIPLE_DES_CBC';
  const supportsIv =
    algorithm === 'AES_CBC' || algorithm === 'DES_CBC_RAW' || algorithm === 'TRIPLE_DES_CBC';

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

      {/* Step 1: Cipher Settings & File Upload Card */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
        {/* Cipher Algorithm Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>Decryption Mode / Cipher</span>
            </label>
            <select
              value={algorithm}
              onChange={(e) => {
                const next = e.target.value as DecryptAlgorithm;
                setAlgorithm(next);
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
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {algorithm === 'MES_DES_LINES'
                    ? 'DES Key (8-char)'
                    : algorithm === 'XOR_KEY'
                      ? 'XOR Key'
                      : 'Decryption Key / Passphrase'}
                </label>
                {algorithm === 'MES_DES_LINES' && key !== DEFAULT_DES_KEY && (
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
                  maxLength={algorithm === 'MES_DES_LINES' ? 8 : 256}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder={
                    algorithm === 'MES_DES_LINES'
                      ? DEFAULT_DES_KEY
                      : keyFormat === 'hex'
                        ? 'e.g. 00 11 22 33 44 55 66 77...'
                        : 'Enter key or passphrase'
                  }
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {algorithm !== 'MES_DES_LINES' && (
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

        {/* File Drop / Picker */}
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
                  {sourceFile ? sourceFile.name : 'Select any encrypted file to decrypt'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {sourceFile
                    ? `${formatBytes(sourceFile.size)} loaded · 100% offline decryption on your device`
                    : 'Supports .MEG, .MEC, .ENC, .BIN, .HEX, .TXT, or any encrypted binary/text file'}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0">
              <Upload className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              <span>{sourceFile ? 'Change File' : 'Upload Any File'}</span>
            </span>
          </div>
        </label>

        {sourceFile && (
          <div className="flex justify-end">
            <button
              type="button"
              disabled={isDecrypting}
              onClick={handleDecryptClick}
              className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>{isDecrypting ? 'Decrypting...' : 'Decrypt File Now'}</span>
            </button>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-3 text-xs text-red-800 dark:text-red-200 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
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
              {algorithm === 'MES_DES_LINES' && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {result.decryptedLines.length}/{result.totalLines} lines decoded
                  {result.failedLines > 0 ? ` (${result.failedLines} skipped)` : ''}
                </span>
              )}
            </div>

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

            {/* Save File As Bar */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Save Decrypted File
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={saveFileName}
                  onChange={(e) => setSaveFileName(e.target.value)}
                  placeholder="output_decrypted.bin"
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomOutput}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 dark:hover:bg-teal-500 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>Save File</span>
                </button>
              </div>

              {/* Quick Format Exports */}
              <div className="flex flex-wrap gap-2">
                {result.payloadText && (
                  <button
                    type="button"
                    onClick={handleDownloadPayloadText}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                    <span>Save {result.payloadExtension.toUpperCase()}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={result.binary.length === 0}
                  onClick={handleDownloadBinary}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-800 dark:text-slate-100 text-xs font-medium cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Save .BIN ({formatBytes(result.binary.length)})</span>
                </button>

                {meg?.inEeBinBytes && meg.inEeBinBytes.length > 0 && (
                  <button
                    type="button"
                    onClick={handleDownloadInEeBin}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-teal-300 dark:border-teal-700 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/50 text-teal-900 dark:text-teal-200 text-xs font-medium cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Save InEE .BIN ({formatBytes(meg.inEeBinBytes.length)})</span>
                  </button>
                )}

                {result.fullDecryptedText && (
                  <button
                    type="button"
                    onClick={handleDownloadFullText}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Save Full .TXT</span>
                  </button>
                )}

                {result.parsed && (
                  <button
                    type="button"
                    onClick={() =>
                      onSendToBurn(result.parsed!, result.parsed!.meg?.matchedChip?.id)
                    }
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-teal-700 dark:text-teal-400 text-xs font-semibold cursor-pointer ml-auto"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Load in Quick Burn →</span>
                  </button>
                )}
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
    </div>
  );
}
