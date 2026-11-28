import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileKey2,
  History,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  clearBurnHistory,
  deleteQuotaEntry,
  exportHistoryToCsv,
  loadBurnHistory,
  loadQuotaLedger,
  type BurnRecord,
  type QuotaEntry,
} from '../lib/storage';
import type { Translations } from '../lib/i18n';

interface RecordsViewProps {
  t: Translations;
  refreshTick: number;
}

export function RecordsView({ t, refreshTick }: RecordsViewProps) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PASS' | 'FAIL'>('ALL');
  const [localTick, setLocalTick] = useState(0);

  const records: BurnRecord[] = useMemo(
    () => loadBurnHistory(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshTick, localTick]
  );

  const quotas: QuotaEntry[] = useMemo(
    () => loadQuotaLedger(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [refreshTick, localTick]
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.chipName.toLowerCase().includes(q) ||
        r.fileName.toLowerCase().includes(q) ||
        r.checksumSummary.toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q)
      );
    });
  }, [records, query, statusFilter]);

  const passCount = records.filter((r) => r.status === 'PASS').length;
  const failCount = records.filter((r) => r.status === 'FAIL').length;

  const handleExportCsv = () => {
    const csv = exportHistoryToCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mesburn_records_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleClearHistory = () => {
    clearBurnHistory();
    setLocalTick((x) => x + 1);
  };

  const handleDeleteQuota = (key: string) => {
    deleteQuotaEntry(key);
    setLocalTick((x) => x + 1);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
            {t.recordsTitle}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {records.length} total · {passCount} passed · {failCount} failed · {quotas.length} tracked .MEG
            package(s)
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={filteredRecords.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 text-white text-xs font-medium whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.exportCsv}</span>
          </button>
          <button
            type="button"
            disabled={records.length === 0}
            onClick={handleClearHistory}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t.clearHistory}</span>
          </button>
        </div>
      </div>

      {/* History Log Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by chip, file name, or checksum..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 self-start bg-slate-50 dark:bg-slate-800">
            {(['ALL', 'PASS', 'FAIL'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 h-7 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  statusFilter === st
                    ? 'bg-slate-900 dark:bg-teal-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filteredRecords.length === 0 ? (
          <div className="py-12 px-4 text-center">
            <History className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              No verification or burn records yet
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Load a firmware package in Workbench, run a readback verification, or merge a .MEC file to log
              results here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Target IC</th>
                  <th className="py-2.5 px-4">Operation</th>
                  <th className="py-2.5 px-4">File & Checksum</th>
                  <th className="py-2.5 px-4">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                      {new Date(rec.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {rec.chipName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="text-slate-800 dark:text-slate-200 font-medium">{rec.action}</span>
                      <span className="text-slate-400"> · </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.transport}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-mono text-slate-800 dark:text-slate-200 truncate">{rec.fileName}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {rec.checksumSummary} ({rec.durationMs} ms)
                      </div>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {rec.status === 'PASS' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> FAIL
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Persistent Quota Ledger */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <FileKey2 className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t.quotaLedgerTitle}</h2>
        </div>

        {quotas.length === 0 ? (
          <div className="py-8 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
            No encrypted .MEG / .MEC packages tracked yet. Loading a .MEG/.MEC file automatically registers its
            burn quota and expiry window locally.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Package File</th>
                  <th className="py-2.5 px-4">Target IC</th>
                  <th className="py-2.5 px-4">Used / Quota</th>
                  <th className="py-2.5 px-4">Validity</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {quotas.map((q) => {
                  const remaining = Math.max(0, q.maxCount - q.usedCount);
                  return (
                    <tr key={q.packageKey}>
                      <td className="py-3 px-4 font-mono text-slate-900 dark:text-slate-100 max-w-xs truncate">
                        {q.fileName}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {q.chipName}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            remaining === 0
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : 'text-slate-900 dark:text-slate-100'
                          }
                        >
                          {q.usedCount} / {q.maxCount}
                        </span>
                        <span className="text-slate-400"> ({remaining} left)</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                        {q.expiryDays >= 36000 ? 'Unlimited' : `${q.expiryDays} days`}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteQuota(q.packageKey)}
                          className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 p-1 cursor-pointer"
                          title="Remove from local ledger"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
