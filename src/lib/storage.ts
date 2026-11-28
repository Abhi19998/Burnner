export interface QuotaEntry {
  packageKey: string;
  fileName: string;
  chipName: string;
  createdTimestamp: number;
  maxCount: number;
  usedCount: number;
  expiryDays: number;
  lastBurnAt: number;
}

export interface BurnRecord {
  id: string;
  timestamp: number;
  chipName: string;
  family: string;
  action: 'BURN_VERIFY' | 'READ' | 'VERIFY_FILE' | 'ERASE' | 'UNLOCK' | 'READ_UID' | 'MECMERGE';
  transport: 'WEBUSB' | 'WEBSERIAL' | 'PC_BRIDGE' | 'OFFLINE';
  fileName: string;
  checksumSummary: string;
  status: 'PASS' | 'FAIL';
  durationMs: number;
  note?: string;
}

const QUOTA_KEY = 'mesburn_quota_ledger_v1';
const HISTORY_KEY = 'mesburn_burn_history_v1';
const LAST_SEEN_TIME_KEY = 'mesburn_last_clock_v1';
const BRIDGE_URL_KEY = 'mesburn_bridge_url_v1';
const LANG_KEY = 'mesburn_lang_v1';

export function checkClockRollback(): { rolledBack: boolean; lastSeenMs: number } {
  const now = Date.now();
  const raw = localStorage.getItem(LAST_SEEN_TIME_KEY);
  const lastSeen = raw ? Number(raw) : 0;
  // Allow 5 minutes tolerance for NTP drift
  if (lastSeen > 0 && now + 5 * 60 * 1000 < lastSeen) {
    return { rolledBack: true, lastSeenMs: lastSeen };
  }
  localStorage.setItem(LAST_SEEN_TIME_KEY, String(Math.max(now, lastSeen)));
  return { rolledBack: false, lastSeenMs: Math.max(now, lastSeen) };
}

export function loadQuotaLedger(): QuotaEntry[] {
  try {
    const raw = localStorage.getItem(QUOTA_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveQuotaLedger(entries: QuotaEntry[]): void {
  localStorage.setItem(QUOTA_KEY, JSON.stringify(entries));
}

export function getOrCreateQuotaEntry(params: {
  packageKey: string;
  fileName: string;
  chipName: string;
  createdTimestamp: number;
  maxCount: number;
  expiryDays: number;
}): QuotaEntry {
  const ledger = loadQuotaLedger();
  const existing = ledger.find((e) => e.packageKey === params.packageKey);
  if (existing) {
    return existing;
  }
  const created: QuotaEntry = {
    packageKey: params.packageKey,
    fileName: params.fileName,
    chipName: params.chipName,
    createdTimestamp: params.createdTimestamp,
    maxCount: params.maxCount,
    usedCount: 0,
    expiryDays: params.expiryDays,
    lastBurnAt: 0,
  };
  ledger.unshift(created);
  saveQuotaLedger(ledger);
  return created;
}

export function consumeQuotaBurn(packageKey: string): QuotaEntry | null {
  const ledger = loadQuotaLedger();
  const idx = ledger.findIndex((e) => e.packageKey === packageKey);
  if (idx === -1) return null;
  ledger[idx] = {
    ...ledger[idx],
    usedCount: ledger[idx].usedCount + 1,
    lastBurnAt: Date.now(),
  };
  saveQuotaLedger(ledger);
  return ledger[idx];
}

export function deleteQuotaEntry(packageKey: string): QuotaEntry[] {
  const next = loadQuotaLedger().filter((e) => e.packageKey !== packageKey);
  saveQuotaLedger(next);
  return next;
}

export function loadBurnHistory(): BurnRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendBurnRecord(record: Omit<BurnRecord, 'id' | 'timestamp'>): BurnRecord {
  const history = loadBurnHistory();
  const entry: BurnRecord = {
    ...record,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  const next = [entry, ...history].slice(0, 500);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return entry;
}

export function clearBurnHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}

export function exportHistoryToCsv(records: BurnRecord[]): string {
  const headers = [
    'Timestamp',
    'Chip',
    'Family',
    'Action',
    'Transport',
    'File',
    'Checksum',
    'Status',
    'DurationMs',
    'Note',
  ];
  const escapeCsv = (val: string | number | undefined) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const rows = records.map((r) =>
    [
      new Date(r.timestamp).toISOString(),
      r.chipName,
      r.family,
      r.action,
      r.transport,
      r.fileName,
      r.checksumSummary,
      r.status,
      r.durationMs,
      r.note ?? '',
    ]
      .map(escapeCsv)
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export function loadBridgeUrl(): string {
  return localStorage.getItem(BRIDGE_URL_KEY) || 'ws://192.168.1.100:8765';
}

export function saveBridgeUrl(url: string): void {
  localStorage.setItem(BRIDGE_URL_KEY, url);
}

export type AppLang = 'en' | 'zh';
export type AppTheme = 'light' | 'dark';

const THEME_KEY = 'mesburn_theme_v1';
const WEBCONNECT_CODE_KEY = 'mesburn_webconnect_code_v1';
const WEBCONNECT_ENABLED_KEY = 'mesburn_webconnect_enabled_v1';

export function loadLanguage(): AppLang {
  const v = localStorage.getItem(LANG_KEY);
  return v === 'zh' ? 'zh' : 'en';
}

export function saveLanguage(lang: AppLang): void {
  localStorage.setItem(LANG_KEY, lang);
}

export function loadTheme(): AppTheme {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'light';
}

export function saveTheme(theme: AppTheme): void {
  localStorage.setItem(THEME_KEY, theme);
}

export function generateWebConnectCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function loadWebConnectCode(): string {
  const existing = localStorage.getItem(WEBCONNECT_CODE_KEY);
  if (existing && /^[A-Z0-9]{4,8}$/.test(existing)) {
    return existing;
  }
  const fresh = generateWebConnectCode();
  localStorage.setItem(WEBCONNECT_CODE_KEY, fresh);
  return fresh;
}

export function saveWebConnectCode(code: string): void {
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (clean.length >= 4) {
    localStorage.setItem(WEBCONNECT_CODE_KEY, clean);
  }
}

export function loadWebConnectEnabled(): boolean {
  return localStorage.getItem(WEBCONNECT_ENABLED_KEY) === '1';
}

export function saveWebConnectEnabled(enabled: boolean): void {
  localStorage.setItem(WEBCONNECT_ENABLED_KEY, enabled ? '1' : '0');
}

