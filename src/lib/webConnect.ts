export interface RemoteToolSnapshot {
  connected: boolean;
  toolName: string;
  transport: string;
  vendorId?: number;
  productId?: number;
  detail?: string;
  driverHint?: string;
}

export interface WebConnectPeer {
  id: string;
  role: 'pc' | 'phone';
  deviceLabel: string;
  joinedAt: number;
  tool: RemoteToolSnapshot | null;
}

export interface WebConnectSharedFirmware {
  fileName: string;
  sizeBytes: number;
  base64: string;
  chipName?: string;
  uploadedBy: string;
  updatedAt: number;
}

export interface WebConnectNetworkInfo {
  lanIps: string[];
  port: number;
  activeRooms: number;
  hostname?: string;
  isNativeAndroidServer?: boolean;
  serverRunning?: boolean;
}

export interface RemoteExecRequest {
  requestId: string;
  action: 'read' | 'burn';
  chipName: string;
  fromPeerId: string;
  fromLabel: string;
  fileName?: string;
  firmwareBase64?: string;
}

export interface RemoteProgressEvent {
  requestId: string;
  pct: number;
  stage: string;
  fromPeerId: string;
}

export interface RemoteResultEvent {
  requestId: string;
  action: 'read' | 'burn';
  ok: boolean;
  message: string;
  durationMs: number;
  dataBase64?: string;
  checksumHex?: string;
  fromPeerId?: string;
}

export type WebConnectStatus = 'off' | 'connecting' | 'connected' | 'reconnecting' | 'error';

interface NativeWebConnectPlugin {
  start(options?: { port?: number }): Promise<{ running: boolean; port: number; lanIps: string[] }>;
  stop(): Promise<{ running: boolean }>;
  getInfo(): Promise<{ running: boolean; port: number; lanIps: string[] }>;
}

function getNativeWebConnectPlugin(): NativeWebConnectPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: { WebConnectServer?: NativeWebConnectPlugin };
      };
    }
  ).Capacitor;
  if (cap?.Plugins?.WebConnectServer) {
    return cap.Plugins.WebConnectServer;
  }
  return null;
}

export function isNativeAndroidApk(): boolean {
  return getNativeWebConnectPlugin() !== null;
}

export function isPrivateLanHostname(hostname: string): boolean {
  return (
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

export function isLocalhostHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '::1';
}

export function isLocalOnlyHost(hostname: string): boolean {
  const clean = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  return isPrivateLanHostname(clean) || isLocalhostHostname(clean);
}

export function isOpenedViaLanIp(): boolean {
  if (typeof window === 'undefined') return false;
  return isPrivateLanHostname(window.location.hostname);
}

export function detectLocalDeviceProfile(): { role: 'pc' | 'phone'; label: string } {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  if (isMobile) {
    if (/Android/i.test(ua)) return { role: 'phone', label: 'Android Phone' };
    if (/iPhone/i.test(ua)) return { role: 'phone', label: 'iPhone' };
    if (/iPad/i.test(ua)) return { role: 'phone', label: 'iPad' };
    return { role: 'phone', label: 'Mobile Device' };
  }
  const browser = /Edg\//i.test(ua)
    ? 'Edge'
    : /Chrome\//i.test(ua)
      ? 'Chrome'
      : /Firefox\//i.test(ua)
        ? 'Firefox'
        : 'Browser';
  const os = /Windows/i.test(ua)
    ? 'Windows PC'
    : /Mac OS X/i.test(ua)
      ? 'Mac'
      : /Linux/i.test(ua)
        ? 'Linux PC'
        : 'PC';
  return { role: 'pc', label: `${os} (${browser})` };
}

export function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function startNativeWebConnectServer(
  port = 8080
): Promise<WebConnectNetworkInfo | null> {
  const plugin = getNativeWebConnectPlugin();
  if (!plugin) return null;
  try {
    const res = await plugin.start({ port });
    return {
      lanIps: Array.isArray(res.lanIps) ? res.lanIps : [],
      port: typeof res.port === 'number' ? res.port : port,
      activeRooms: 1,
      hostname: 'Android',
      isNativeAndroidServer: true,
      serverRunning: Boolean(res.running),
    };
  } catch {
    return {
      lanIps: [],
      port,
      activeRooms: 0,
      hostname: 'Android',
      isNativeAndroidServer: true,
      serverRunning: false,
    };
  }
}

export async function stopNativeWebConnectServer(): Promise<void> {
  const plugin = getNativeWebConnectPlugin();
  if (!plugin) return;
  try {
    await plugin.stop();
  } catch {
    // ignore stop errors
  }
}

export async function fetchWebConnectNetworkInfo(): Promise<WebConnectNetworkInfo> {
  const plugin = getNativeWebConnectPlugin();
  if (plugin) {
    try {
      const res = await plugin.getInfo();
      return {
        lanIps: Array.isArray(res.lanIps) ? res.lanIps : [],
        port: typeof res.port === 'number' ? res.port : 8080,
        activeRooms: res.running ? 1 : 0,
        hostname: 'Android',
        isNativeAndroidServer: true,
        serverRunning: Boolean(res.running),
      };
    } catch {
      return {
        lanIps: [],
        port: 8080,
        activeRooms: 0,
        hostname: 'Android',
        isNativeAndroidServer: true,
        serverRunning: false,
      };
    }
  }

  // Never call any external/internet server — only query local LAN IP or localhost
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  if (!isLocalOnlyHost(currentHost)) {
    return {
      lanIps: [],
      port: 8080,
      activeRooms: 0,
      isNativeAndroidServer: false,
      serverRunning: false,
    };
  }

  try {
    const res = await fetch('/api/webconnect/info', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as Partial<WebConnectNetworkInfo>;
    const serverIps = Array.isArray(data.lanIps)
      ? data.lanIps.filter(
          (x): x is string => typeof x === 'string' && isPrivateLanHostname(x)
        )
      : [];
    if (serverIps.length === 0 && isPrivateLanHostname(currentHost)) {
      serverIps.push(currentHost);
    }
    return {
      lanIps: serverIps,
      port: typeof data.port === 'number' ? data.port : Number(window.location.port) || 3000,
      activeRooms: typeof data.activeRooms === 'number' ? data.activeRooms : 0,
      hostname: typeof data.hostname === 'string' ? data.hostname : undefined,
      isNativeAndroidServer: false,
      serverRunning: true,
    };
  } catch {
    return {
      lanIps: isPrivateLanHostname(currentHost) ? [currentHost] : [],
      port: Number(window.location.port) || 3000,
      activeRooms: 0,
      isNativeAndroidServer: false,
      serverRunning: false,
    };
  }
}

export function buildWebConnectUrls(
  info: WebConnectNetworkInfo | null
): {
  primaryLanUrl: string | null;
  allLanUrls: string[];
  remoteOriginUrl: string | null;
} {
  const port = info?.port || (typeof window !== 'undefined' ? Number(window.location.port) : 0) || 8080;
  const allLanUrls = (info?.lanIps ?? [])
    .filter((ip) => isPrivateLanHostname(ip))
    .map((ip) => `http://${ip}:${port}`);
  return {
    primaryLanUrl: allLanUrls[0] ?? null,
    allLanUrls,
    // Strictly offline local Wi-Fi only — never advertise external/cloud server URLs
    remoteOriginUrl: null,
  };
}

export interface WebConnectHandlers {
  onStatusChange?: (status: WebConnectStatus, error?: string) => void;
  onPeersChange?: (peers: WebConnectPeer[], selfId: string | null) => void;
  onRemoteIcSelect?: (chipName: string) => void;
  onRemoteFirmwareSync?: (fw: WebConnectSharedFirmware) => void;
  onRemoteExec?: (req: RemoteExecRequest) => void;
  onRemoteProgress?: (evt: RemoteProgressEvent) => void;
  onRemoteResult?: (evt: RemoteResultEvent) => void;
}

export class WebConnectClient {
  private ws: WebSocket | null = null;
  private wsUrlOverride: string | null = null;
  private handlers: WebConnectHandlers = {};
  private shouldReconnect = false;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private reconnectAttempts = 0;
  private selfId: string | null = null;
  private lastTool: RemoteToolSnapshot | null = null;
  private deviceProfile = detectLocalDeviceProfile();

  setHandlers(handlers: WebConnectHandlers): void {
    this.handlers = handlers;
  }

  getDeviceProfile(): { role: 'pc' | 'phone'; label: string } {
    return this.deviceProfile;
  }

  getSelfId(): string | null {
    return this.selfId;
  }

  connect(initialTool: RemoteToolSnapshot | null = null, wsUrlOverride: string | null = null): void {
    this.disconnect();
    this.lastTool = initialTool;
    this.wsUrlOverride = wsUrlOverride;
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.openSocket();
  }

  disconnect(): void {
    this.shouldReconnect = false;
    this.wsUrlOverride = null;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onopen = null;
        this.ws.onmessage = null;
        this.ws.onclose = null;
        this.ws.onerror = null;
        this.ws.close();
      } catch {
        // ignore close errors
      }
      this.ws = null;
    }
    this.selfId = null;
    this.handlers.onPeersChange?.([], null);
    this.handlers.onStatusChange?.('off');
  }

  private openSocket(): void {
    if (!this.shouldReconnect) return;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = this.wsUrlOverride || `${proto}//${window.location.host}/ws/webconnect`;

    // Hard offline-only security guard: never connect to any remote/internet server
    try {
      const parsed = new URL(wsUrl);
      if (!isLocalOnlyHost(parsed.hostname)) {
        this.shouldReconnect = false;
        this.handlers.onStatusChange?.('off');
        return;
      }
    } catch {
      this.shouldReconnect = false;
      this.handlers.onStatusChange?.('off');
      return;
    }

    this.handlers.onStatusChange?.(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    try {
      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempts = 0;
        this.sendRaw({
          type: 'join',
          roomCode: 'LAN',
          role: this.deviceProfile.role,
          deviceLabel: this.deviceProfile.label,
          tool: this.lastTool,
        });
        this.handlers.onStatusChange?.('connected');

        if (this.pingTimer !== null) window.clearInterval(this.pingTimer);
        this.pingTimer = window.setInterval(() => {
          this.sendRaw({ type: 'ping' });
        }, 20000);
      };

      ws.onmessage = (event) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(String(event.data));
        } catch {
          return;
        }
        const type = typeof msg.type === 'string' ? msg.type : '';

        if (type === 'room:state') {
          this.selfId = typeof msg.selfId === 'string' ? msg.selfId : null;
          const peers = Array.isArray(msg.peers) ? (msg.peers as WebConnectPeer[]) : [];
          this.handlers.onPeersChange?.(peers, this.selfId);
          if (typeof msg.selectedChipName === 'string' && msg.selectedChipName) {
            this.handlers.onRemoteIcSelect?.(msg.selectedChipName);
          }
          if (msg.firmware && typeof msg.firmware === 'object') {
            this.handlers.onRemoteFirmwareSync?.(msg.firmware as WebConnectSharedFirmware);
          }
          return;
        }

        if (type === 'room:peers') {
          const peers = Array.isArray(msg.peers) ? (msg.peers as WebConnectPeer[]) : [];
          this.handlers.onPeersChange?.(peers, this.selfId);
          return;
        }

        if (type === 'ic:select' && typeof msg.chipName === 'string') {
          this.handlers.onRemoteIcSelect?.(msg.chipName);
          return;
        }

        if (type === 'firmware:sync' && msg.firmware && typeof msg.firmware === 'object') {
          this.handlers.onRemoteFirmwareSync?.(msg.firmware as WebConnectSharedFirmware);
          return;
        }

        if (type === 'remote:exec') {
          this.handlers.onRemoteExec?.({
            requestId: String(msg.requestId ?? ''),
            action: msg.action === 'burn' ? 'burn' : 'read',
            chipName: String(msg.chipName ?? ''),
            fromPeerId: String(msg.fromPeerId ?? ''),
            fromLabel: String(msg.fromLabel ?? 'Remote Device'),
            fileName: typeof msg.fileName === 'string' ? msg.fileName : undefined,
            firmwareBase64: typeof msg.firmwareBase64 === 'string' ? msg.firmwareBase64 : undefined,
          });
          return;
        }

        if (type === 'remote:progress') {
          this.handlers.onRemoteProgress?.({
            requestId: String(msg.requestId ?? ''),
            pct: typeof msg.pct === 'number' ? msg.pct : 0,
            stage: String(msg.stage ?? ''),
            fromPeerId: String(msg.fromPeerId ?? ''),
          });
          return;
        }

        if (type === 'remote:result') {
          this.handlers.onRemoteResult?.({
            requestId: String(msg.requestId ?? ''),
            action: msg.action === 'burn' ? 'burn' : 'read',
            ok: Boolean(msg.ok),
            message: String(msg.message ?? ''),
            durationMs: typeof msg.durationMs === 'number' ? msg.durationMs : 0,
            dataBase64: typeof msg.dataBase64 === 'string' ? msg.dataBase64 : undefined,
            checksumHex: typeof msg.checksumHex === 'string' ? msg.checksumHex : undefined,
            fromPeerId: typeof msg.fromPeerId === 'string' ? msg.fromPeerId : undefined,
          });
          return;
        }

        if (type === 'error' && typeof msg.message === 'string') {
          this.handlers.onStatusChange?.('error', msg.message);
        }
      };

      ws.onclose = () => {
        if (this.pingTimer !== null) {
          window.clearInterval(this.pingTimer);
          this.pingTimer = null;
        }
        if (this.shouldReconnect) {
          this.reconnectAttempts += 1;
          const delay = Math.min(1000 * Math.pow(1.6, this.reconnectAttempts - 1), 8000);
          this.handlers.onStatusChange?.('reconnecting');
          this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
        } else {
          this.handlers.onStatusChange?.('off');
        }
      };

      ws.onerror = () => {
        // onclose will trigger reconnect
      };
    } catch (err) {
      this.handlers.onStatusChange?.('error', err instanceof Error ? err.message : 'WebSocket failed');
    }
  }

  private sendRaw(payload: unknown): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return false;
    this.ws.send(JSON.stringify(payload));
    return true;
  }

  publishTool(tool: RemoteToolSnapshot | null): void {
    this.lastTool = tool;
    this.sendRaw({ type: 'tool:update', tool });
  }

  syncIcSelection(chipName: string): void {
    this.sendRaw({ type: 'ic:select', chipName });
  }

  syncFirmware(fileName: string, rawBytes: Uint8Array, chipName?: string): boolean {
    if (rawBytes.length > 2 * 1024 * 1024) return false;
    return this.sendRaw({
      type: 'firmware:sync',
      fileName,
      sizeBytes: rawBytes.length,
      base64: uint8ToBase64(rawBytes),
      chipName,
    });
  }

  sendRemoteExec(params: {
    requestId: string;
    action: 'read' | 'burn';
    chipName: string;
    targetPeerId?: string;
    fileName?: string;
    firmwareBytes?: Uint8Array;
  }): boolean {
    return this.sendRaw({
      type: 'remote:exec',
      requestId: params.requestId,
      action: params.action,
      chipName: params.chipName,
      targetPeerId: params.targetPeerId,
      fileName: params.fileName,
      firmwareBase64: params.firmwareBytes ? uint8ToBase64(params.firmwareBytes) : undefined,
    });
  }

  sendRemoteProgress(requestId: string, toPeerId: string, pct: number, stage: string): void {
    this.sendRaw({
      type: 'remote:progress',
      requestId,
      toPeerId,
      pct,
      stage,
    });
  }

  sendRemoteResult(payload: {
    requestId: string;
    toPeerId: string;
    action: 'read' | 'burn';
    ok: boolean;
    message: string;
    durationMs: number;
    dataBytes?: Uint8Array;
    checksumHex?: string;
  }): void {
    this.sendRaw({
      type: 'remote:result',
      requestId: payload.requestId,
      toPeerId: payload.toPeerId,
      action: payload.action,
      ok: payload.ok,
      message: payload.message,
      durationMs: payload.durationMs,
      dataBase64: payload.dataBytes ? uint8ToBase64(payload.dataBytes) : undefined,
      checksumHex: payload.checksumHex,
    });
  }
}

export const webConnectClient = new WebConnectClient();
