import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileKey2,
  Layers,
  Lock,
  Upload,
  AlertCircle,
} from 'lucide-react';
import { ALL_CHIPS, formatBytes } from '../data/chips';
import {
  DEFAULT_DES_KEY,
  buildEncryptedMegPackage,
  mergeMegAndBinToMec,
  renesasSub16,
  sum16Byte,
  type MecMergeResult,
} from '../lib/firmwareEngine';
import { appendBurnRecord } from '../lib/storage';
import type { Translations } from '../lib/i18n';
import { useToast } from './ToastProvider';

interface MecMergerViewProps {
  t: Translations;
  onRecordAdded: () => void;
}

export function MecMergerView({ t, onRecordAdded }: MecMergerViewProps) {
  const { notify } = useToast();
  const [subTab, setSubTab] = useState<'mecmerge' | 'packager'>('mecmerge');

  // Mecmerge V1.1 (.MEG + .BIN -> .MEC) state
  const [desKey, setDesKey] = useState(DEFAULT_DES_KEY);
  const [megFile, setMegFile] = useState<{ name: string; content: string; size: number } | null>(null);
  const [binFile, setBinFile] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [mergeResult, setMergeResult] = useState<MecMergeResult | null>(null);
  const [mergeError, setMergeError] = useState<string | null>(null);

  // .MEG Packager state
  const [pkgChip, setPkgChip] = useState('R5F100FL');
  const [pkgQuota, setPkgQuota] = useState('1000');
  const [pkgExpiry, setPkgExpiry] = useState('36000');
  const [csm7, setCsm7] = useState('AB38');
  const [csm6, setCsm6] = useState('E9D3');
  const [csm5, setCsm5] = useState('D8FF');
  const [csm4, setCsm4] = useState('EBEE');
  const [pkgSource, setPkgSource] = useState<{
    name: string;
    isText: boolean;
    text?: string;
    bytes?: Uint8Array;
    size: number;
  } | null>(null);
  const [pkgSuccess, setPkgSuccess] = useState<string | null>(null);
  const [pkgError, setPkgError] = useState<string | null>(null);

  const handleSelectMeg = async (file: File | undefined) => {
    if (!file) return;
    setMergeError(null);
    setMergeResult(null);
    const content = await file.text();
    setMegFile({ name: file.name, content, size: file.size });
  };

  const handleSelectBin = async (file: File | undefined) => {
    if (!file) return;
    setMergeError(null);
    setMergeResult(null);
    const bytes = new Uint8Array(await file.arrayBuffer());
    setBinFile({ name: file.name, bytes });
  };

  const binPreviewStats = binFile
    ? (() => {
        const padded = new Uint8Array(4096);
        padded.fill(0xff);
        padded.set(binFile.bytes.subarray(0, Math.min(binFile.bytes.length, 4096)));
        return {
          binSum: sum16Byte(binFile.bytes).toString(16).toUpperCase().padStart(4, '0'),
          inEeSub16: renesasSub16(padded).toString(16).toUpperCase().padStart(4, '0'),
        };
      })()
    : null;

  const downloadTextFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleMerge = () => {
    if (!megFile || !binFile) return;
    const t0 = performance.now();
    try {
      setMergeError(null);
      const res = mergeMegAndBinToMec({
        megContent: megFile.content,
        megFileName: megFile.name,
        binData: binFile.bytes,
        binFileName: binFile.name,
        desKey,
      });
      setMergeResult(res);
      downloadTextFile(res.mecContent, res.outputFileName);
      appendBurnRecord({
        chipName: 'Renesas RL78 (.MEC)',
        family: 'RENESAS_RL78_RA',
        action: 'MECMERGE',
        transport: 'OFFLINE',
        fileName: res.outputFileName,
        checksumSummary: `InEE 0x${res.inEeSub16Hex} · Bin 0x${res.binChecksumHex}`,
        status: 'PASS',
        durationMs: Math.round(performance.now() - t0),
        note: `Merged ${megFile.name} + ${binFile.name} (${res.binSize}B -> 4KB @ 0x000F:1000)`,
      });
      onRecordAdded();
      notify({
        kind: 'burn-pass',
        title: 'Mecmerge .MEC Generated',
        detail: `InEE 0x${res.inEeSub16Hex} · BinCksum 0x${res.binChecksumHex}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to merge .MEG and .BIN';
      setMergeError(msg);
      notify({ kind: 'burn-fail', title: 'Mecmerge Failed', detail: msg });
    }
  };

  const handleSelectPackageSource = async (file: File | undefined) => {
    if (!file) return;
    setPkgError(null);
    setPkgSuccess(null);
    const ext = ('.' + (file.name.split('.').pop() ?? '')).toLowerCase();
    const isText = ['.hex', '.s19', '.mot', '.xml', '.txt'].includes(ext);
    if (isText) {
      const text = await file.text();
      setPkgSource({ name: file.name, isText: true, text, size: file.size });
    } else {
      const bytes = new Uint8Array(await file.arrayBuffer());
      setPkgSource({ name: file.name, isText: false, bytes, size: file.size });
    }
  };

  const handleBuildMeg = () => {
    if (!pkgSource) return;
    try {
      setPkgError(null);
      const payload = pkgSource.isText ? pkgSource.text ?? '' : pkgSource.bytes ?? new Uint8Array();
      const megOut = buildEncryptedMegPackage({
        chipName: pkgChip,
        burnQuota: Number(pkgQuota) || 1000,
        expiryDays: Number(pkgExpiry) || 36000,
        csmKeys: [csm7, csm6, csm5, csm4],
        payloadTextOrBin: payload,
        desKey,
      });
      const outName = `${pkgSource.name.replace(/\.[^.]+$/, '')}_${pkgChip}.meg`;
      downloadTextFile(megOut, outName);
      setPkgSuccess(`Encrypted ${outName} downloaded (DES-CBC, key "${desKey}").`);
      notify({
        kind: 'firmware-parsed',
        title: 'Encrypted .MEG Packaged',
        detail: `${outName} · Target ${pkgChip}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Encryption failed';
      setPkgError(msg);
      notify({ kind: 'burn-fail', title: 'Encryption Failed', detail: msg });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            {subTab === 'mecmerge' ? t.mecMergerTitle : t.megPackagerTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {subTab === 'mecmerge'
              ? 'Merges encrypted Renesas .MEG firmware with 4 KB InEE .BIN (0x000F:1000–1FFF) offline on phone or desktop.'
              : 'Wraps raw .HEX, .BIN, .S19, or .XML firmware into a MES Burn V2.6 DES-CBC encrypted .MEG package.'}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 self-start">
          <button
            type="button"
            onClick={() => setSubTab('mecmerge')}
            className={`px-3 h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === 'mecmerge'
                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Mecmerge (.MEC)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('packager')}
            className={`px-3 h-9 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              subTab === 'packager'
                ? 'bg-slate-900 dark:bg-teal-600 text-white'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            .MEG Packager
          </button>
        </div>
      </div>

      {/* Shared DES key bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <FileKey2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
          <div>
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{t.desKey}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              DES-CBC (Key = IV = ASCII 8 bytes, PKCS7). Default MES Burn key is 32310564.
            </div>
          </div>
        </div>
        <input
          type="text"
          maxLength={8}
          value={desKey}
          onChange={(e) => setDesKey(e.target.value)}
          className="h-10 w-full sm:w-40 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
        />
      </div>

      {subTab === 'mecmerge' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* .MEG input */}
            <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-4 cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-800/50">
              <input
                type="file"
                accept=".meg,.MEG"
                className="sr-only"
                onChange={(e) => handleSelectMeg(e.target.files?.[0])}
              />
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <FileCode2 className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    1. Application .MEG File
                  </div>
                  {megFile ? (
                    <div className="mt-1">
                      <div className="text-xs font-mono text-teal-700 dark:text-teal-400 truncate">
                        {megFile.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {formatBytes(megFile.size)} loaded
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Tap to select encrypted Renesas application .MEG file
                    </p>
                  )}
                </div>
                <Upload className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </div>
            </label>

            {/* .BIN input */}
            <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-4 cursor-pointer transition-colors bg-slate-50/50 dark:bg-slate-800/50">
              <input
                type="file"
                accept=".bin,.BIN"
                className="sr-only"
                onChange={(e) => handleSelectBin(e.target.files?.[0])}
              />
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                  <Layers className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    2. Internal EEPROM .BIN File
                  </div>
                  {binFile ? (
                    <div className="mt-1">
                      <div className="text-xs font-mono text-teal-700 dark:text-teal-400 truncate">
                        {binFile.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {formatBytes(binFile.bytes.length)} · padded to 4096 B (0xFF)
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Tap to select EEPROM parameter .BIN (≤ 4096 bytes)
                    </p>
                  )}
                </div>
                <Upload className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
              </div>
            </label>
          </div>

          {binPreviewStats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-100 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">InEE SUB16 (4KB Padded)</div>
                <div className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  0x{binPreviewStats.inEeSub16}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Raw BinCksum</div>
                <div className="text-base font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums mt-0.5">
                  0x{binPreviewStats.binSum}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Target HEX Segment</div>
                <div className="text-sm font-mono text-slate-700 dark:text-slate-300 tabular-nums mt-1">
                  0x000F:1000–1FFF
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Record Layout</div>
                <div className="text-sm font-mono text-slate-700 dark:text-slate-300 tabular-nums mt-1">
                  128 × 32B Intel HEX
                </div>
              </div>
            </div>
          )}

          {mergeError && (
            <div className="flex items-start gap-2 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{mergeError}</span>
            </div>
          )}

          {mergeResult && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    Merged .MEC Ready
                  </div>
                  <div className="text-xs font-mono text-emerald-800 dark:text-emerald-300 break-all mt-0.5">
                    {mergeResult.outputFileName}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => downloadTextFile(mergeResult.mecContent, mergeResult.outputFileName)}
                className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Again
              </button>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!megFile || !binFile}
              onClick={handleMerge}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-sm font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Layers className="w-4 h-4" />
              <span>{t.mergeNow}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Target MCU Header
              </label>
              <select
                value={pkgChip}
                onChange={(e) => setPkgChip(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
              >
                {ALL_CHIPS.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.vendor})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Burn Quota Count
              </label>
              <input
                type="number"
                min={1}
                value={pkgQuota}
                onChange={(e) => setPkgQuota(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Validity Days (36000 = Unlimited)
              </label>
              <input
                type="number"
                min={1}
                value={pkgExpiry}
                onChange={(e) => setPkgExpiry(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-sm text-slate-900 dark:text-slate-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              TI DSP CSM Unlock Keys (Header Lines 4–7)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Key7', val: csm7, set: setCsm7 },
                { label: 'Key6', val: csm6, set: setCsm6 },
                { label: 'Key5', val: csm5, set: setCsm5 },
                { label: 'Key4', val: csm4, set: setCsm4 },
              ].map((k) => (
                <div
                  key={k.label}
                  className="flex items-center border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden bg-white dark:bg-slate-800"
                >
                  <span className="px-2.5 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-700 h-9 flex items-center">
                    {k.label}
                  </span>
                  <input
                    type="text"
                    maxLength={8}
                    value={k.val}
                    onChange={(e) => k.set(e.target.value.toUpperCase())}
                    className="w-full h-9 px-2.5 font-mono text-xs text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          <label className="block border border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-400 rounded-xl p-4 cursor-pointer bg-slate-50/50 dark:bg-slate-800/50 transition-colors">
            <input
              type="file"
              accept=".hex,.bin,.s19,.mot,.xml,.out"
              className="sr-only"
              onChange={(e) => handleSelectPackageSource(e.target.files?.[0])}
            />
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {pkgSource ? pkgSource.name : 'Select Raw Firmware (.HEX, .BIN, .S19, .XML)'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {pkgSource
                    ? `${formatBytes(pkgSource.size)} · ${pkgSource.isText ? 'Text/HEX payload' : 'Base64 binary payload'}`
                    : 'Will be line-by-line DES-CBC encrypted with timestamp & quota header'}
                </div>
              </div>
              <Upload className="w-4 h-4 text-slate-400 shrink-0" />
            </div>
          </label>

          {pkgError && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
              {pkgError}
            </div>
          )}
          {pkgSuccess && (
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{pkgSuccess}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={!pkgSource}
              onClick={handleBuildMeg}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-sm font-medium whitespace-nowrap transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <Lock className="w-4 h-4" />
              <span>{t.packageMeg}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
