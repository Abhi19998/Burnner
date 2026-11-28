import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DEFAULT_ROOM_CODE = 'LAN';
const MAX_PEERS_PER_ROOM = 12;
const MAX_PAYLOAD_BYTES = 4 * 1024 * 1024; // 4 MB cap for firmware sync

export interface RemoteToolSnapshot {
  connected: boolean;
  toolName: string;
  transport: string;
  vendorId?: number;
  productId?: number;
  detail?: string;
  driverHint?: string;
}

interface RoomPeer {
  id: string;
  ws: WebSocket;
  role: 'pc' | 'phone';
  deviceLabel: string;
  joinedAt: number;
  tool: RemoteToolSnapshot | null;
}

interface SharedFirmwareState {
  fileName: string;
  sizeBytes: number;
  base64: string;
  chipName?: string;
  uploadedBy: string;
  updatedAt: number;
}

interface WebConnectRoom {
  code: string;
  peers: Map<string, RoomPeer>;
  selectedChipName: string | null;
  firmware: SharedFirmwareState | null;
  updatedAt: number;
}

const rooms = new Map<string, WebConnectRoom>();

function getLanIPv4Addresses(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const list of Object.values(interfaces)) {
    if (!list) continue;
    for (const info of list) {
      if (info.family === 'IPv4' && !info.internal) {
        // Ignore APIPA link-local addresses (169.254.x.x) which are not routable on Wi-Fi LAN
        if (info.address.startsWith('169.254.')) continue;
        ips.push(info.address);
      }
    }
  }
  // Prefer private RFC1918 LAN addresses first (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  ips.sort((a, b) => {
    const score = (ip: string) => {
      if (ip.startsWith('192.168.')) return 0;
      if (ip.startsWith('10.')) return 1;
      if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 2;
      return 3;
    };
    return score(a) - score(b);
  });
  return ips;
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function serializePeers(room: WebConnectRoom) {
  return Array.from(room.peers.values()).map((p) => ({
    id: p.id,
    role: p.role,
    deviceLabel: p.deviceLabel,
    joinedAt: p.joinedAt,
    tool: p.tool,
  }));
}

function broadcastToRoom(room: WebConnectRoom, payload: unknown, excludePeerId?: string): void {
  const raw = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (excludePeerId && peer.id === excludePeerId) continue;
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(raw);
    }
  }
}

function sanitizeString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function sanitizeToolSnapshot(raw: unknown): RemoteToolSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.connected) return null;
  return {
    connected: true,
    toolName: sanitizeString(obj.toolName, 120) || 'USB Programmer',
    transport: sanitizeString(obj.transport, 32) || 'WEBUSB',
    vendorId: typeof obj.vendorId === 'number' ? obj.vendorId : undefined,
    productId: typeof obj.productId === 'number' ? obj.productId : undefined,
    detail: sanitizeString(obj.detail, 200) || undefined,
    driverHint: sanitizeString(obj.driverHint, 120) || undefined,
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Health & LAN WebConnect network info endpoint
  app.get('/api/webconnect/info', (_req, res) => {
    const lanIps = getLanIPv4Addresses();
    res.json({
      lanIps,
      port: PORT,
      activeRooms: rooms.size,
      hostname: os.hostname(),
    });
  });

  const server = http.createServer(app);

  // Isolated WebSocket server ONLY for /ws/webconnect
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES,
  });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = req.url?.split('?')[0] ?? '';
    if (urlPath !== '/ws/webconnect') {
      // Do not touch other upgrade paths
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (ws) => {
    let currentRoom: WebConnectRoom | null = null;
    let currentPeer: RoomPeer | null = null;

    const cleanupPeer = () => {
      if (!currentRoom || !currentPeer) return;
      currentRoom.peers.delete(currentPeer.id);
      if (currentRoom.peers.size === 0) {
        rooms.delete(currentRoom.code);
      } else {
        broadcastToRoom(currentRoom, {
          type: 'room:peers',
          peers: serializePeers(currentRoom),
        });
      }
      currentRoom = null;
      currentPeer = null;
    };

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        const text = typeof data === 'string' ? data : data.toString('utf8');
        const parsed = JSON.parse(text);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
        msg = parsed as Record<string, unknown>;
      } catch {
        safeSend(ws, { type: 'error', message: 'Invalid JSON payload' });
        return;
      }

      const type = typeof msg.type === 'string' ? msg.type : '';

      if (type === 'ping') {
        safeSend(ws, { type: 'pong', ts: Date.now() });
        return;
      }

      if (type === 'join') {
        // Direct LAN auto-connect: no session pairing code required
        const rawCode = DEFAULT_ROOM_CODE;

        // Leave any previous room first
        if (currentRoom && currentPeer) {
          cleanupPeer();
        }

        let room = rooms.get(rawCode);
        if (!room) {
          room = {
            code: rawCode,
            peers: new Map(),
            selectedChipName: null,
            firmware: null,
            updatedAt: Date.now(),
          };
          rooms.set(rawCode, room);
        }

        if (room.peers.size >= MAX_PEERS_PER_ROOM) {
          safeSend(ws, { type: 'error', message: 'WebConnect session is full' });
          return;
        }

        const role: 'pc' | 'phone' = msg.role === 'pc' ? 'pc' : 'phone';
        const deviceLabel =
          sanitizeString(msg.deviceLabel, 64) || (role === 'pc' ? 'PC Chrome' : 'Mobile Device');
        const peerId = `${role}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

        const peer: RoomPeer = {
          id: peerId,
          ws,
          role,
          deviceLabel,
          joinedAt: Date.now(),
          tool: sanitizeToolSnapshot(msg.tool),
        };

        room.peers.set(peerId, peer);
        room.updatedAt = Date.now();
        currentRoom = room;
        currentPeer = peer;

        // Send authoritative full room state to joining peer
        safeSend(ws, {
          type: 'room:state',
          roomCode: room.code,
          selfId: peerId,
          peers: serializePeers(room),
          selectedChipName: room.selectedChipName,
          firmware: room.firmware
            ? {
                fileName: room.firmware.fileName,
                sizeBytes: room.firmware.sizeBytes,
                base64: room.firmware.base64,
                chipName: room.firmware.chipName,
                uploadedBy: room.firmware.uploadedBy,
                updatedAt: room.firmware.updatedAt,
              }
            : null,
        });

        // Notify other peers of updated peer list
        broadcastToRoom(
          room,
          {
            type: 'room:peers',
            peers: serializePeers(room),
          },
          peerId
        );
        return;
      }

      // All subsequent events require an active joined room
      if (!currentRoom || !currentPeer) {
        safeSend(ws, { type: 'error', message: 'Not joined to a WebConnect session' });
        return;
      }

      if (type === 'tool:update') {
        currentPeer.tool = sanitizeToolSnapshot(msg.tool);
        currentRoom.updatedAt = Date.now();
        broadcastToRoom(currentRoom, {
          type: 'room:peers',
          peers: serializePeers(currentRoom),
        });
        return;
      }

      if (type === 'ic:select') {
        const chipName = sanitizeString(msg.chipName, 64);
        if (!chipName) return;
        currentRoom.selectedChipName = chipName;
        currentRoom.updatedAt = Date.now();
        broadcastToRoom(
          currentRoom,
          {
            type: 'ic:select',
            chipName,
            fromPeerId: currentPeer.id,
          },
          currentPeer.id
        );
        return;
      }

      if (type === 'firmware:sync') {
        const fileName = sanitizeString(msg.fileName, 160);
        const base64 = typeof msg.base64 === 'string' ? msg.base64 : '';
        const sizeBytes = typeof msg.sizeBytes === 'number' && msg.sizeBytes >= 0 ? msg.sizeBytes : 0;
        const chipName = sanitizeString(msg.chipName, 64) || undefined;
        // Guard: max ~2.8MB base64 (~2MB binary)
        if (!fileName || !base64 || base64.length > 3_000_000) {
          safeSend(ws, { type: 'error', message: 'Firmware file too large for Wi-Fi sync (max 2 MB)' });
          return;
        }
        const fw: SharedFirmwareState = {
          fileName,
          sizeBytes,
          base64,
          chipName,
          uploadedBy: currentPeer.deviceLabel,
          updatedAt: Date.now(),
        };
        currentRoom.firmware = fw;
        currentRoom.updatedAt = Date.now();
        broadcastToRoom(
          currentRoom,
          {
            type: 'firmware:sync',
            firmware: fw,
            fromPeerId: currentPeer.id,
          },
          currentPeer.id
        );
        return;
      }

      if (type === 'remote:exec') {
        const requestId = sanitizeString(msg.requestId, 64);
        const action = msg.action === 'read' || msg.action === 'burn' ? msg.action : null;
        const chipName = sanitizeString(msg.chipName, 64);
        const targetPeerId = sanitizeString(msg.targetPeerId, 64);
        if (!requestId || !action || !chipName) return;

        // Locate target peer (explicit targetPeerId or first peer with a connected USB tool)
        let targetPeer: RoomPeer | undefined;
        if (targetPeerId && currentRoom.peers.has(targetPeerId)) {
          targetPeer = currentRoom.peers.get(targetPeerId);
        } else {
          targetPeer = Array.from(currentRoom.peers.values()).find(
            (p) => p.id !== currentPeer!.id && p.tool?.connected
          );
        }

        if (!targetPeer) {
          safeSend(ws, {
            type: 'remote:result',
            requestId,
            action,
            ok: false,
            message: 'No PC USB programmer is currently connected in this WebConnect session.',
          });
          return;
        }

        safeSend(targetPeer.ws, {
          type: 'remote:exec',
          requestId,
          action,
          chipName,
          fromPeerId: currentPeer.id,
          fromLabel: currentPeer.deviceLabel,
          fileName: sanitizeString(msg.fileName, 160) || undefined,
          firmwareBase64:
            typeof msg.firmwareBase64 === 'string' && msg.firmwareBase64.length <= 3_000_000
              ? msg.firmwareBase64
              : undefined,
        });
        return;
      }

      if (type === 'remote:progress') {
        const requestId = sanitizeString(msg.requestId, 64);
        const toPeerId = sanitizeString(msg.toPeerId, 64);
        const pct = typeof msg.pct === 'number' ? Math.max(0, Math.min(100, Math.round(msg.pct))) : 0;
        const stage = sanitizeString(msg.stage, 160);
        if (!requestId) return;
        const target = toPeerId ? currentRoom.peers.get(toPeerId) : undefined;
        const payload = { type: 'remote:progress', requestId, pct, stage, fromPeerId: currentPeer.id };
        if (target) {
          safeSend(target.ws, payload);
        } else {
          broadcastToRoom(currentRoom, payload, currentPeer.id);
        }
        return;
      }

      if (type === 'remote:result') {
        const requestId = sanitizeString(msg.requestId, 64);
        const toPeerId = sanitizeString(msg.toPeerId, 64);
        const action = msg.action === 'read' || msg.action === 'burn' ? msg.action : 'read';
        const ok = Boolean(msg.ok);
        const message = sanitizeString(msg.message, 400);
        const durationMs = typeof msg.durationMs === 'number' ? Math.max(0, Math.round(msg.durationMs)) : 0;
        const dataBase64 =
          typeof msg.dataBase64 === 'string' && msg.dataBase64.length <= 3_000_000
            ? msg.dataBase64
            : undefined;
        const checksumHex = sanitizeString(msg.checksumHex, 32) || undefined;
        if (!requestId) return;

        const payload = {
          type: 'remote:result',
          requestId,
          action,
          ok,
          message,
          durationMs,
          dataBase64,
          checksumHex,
          fromPeerId: currentPeer.id,
        };
        const target = toPeerId ? currentRoom.peers.get(toPeerId) : undefined;
        if (target) {
          safeSend(target.ws, payload);
        } else {
          broadcastToRoom(currentRoom, payload, currentPeer.id);
        }
      }
    });

    ws.on('close', cleanupPeer);
    ws.on('error', cleanupPeer);
  });

  // Mount Vite middleware in development, or serve static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });

    // When HMR is disabled (ws: false), Vite 8 still injects /@vite/client which
    // unconditionally opens a WebSocket and throws "WebSocket closed without opened."
    // Serve a WebSocket-free client exporting the exact 5 symbols Vite modules expect.
    const viteClientStub = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`;
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(viteClientStub);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const lanIps = getLanIPv4Addresses();
    console.log(`[MES Burn Server] Listening on http://0.0.0.0:${PORT}`);
    if (lanIps.length > 0) {
      console.log(`[MES Burn WebConnect] LAN URL: http://${lanIps[0]}:${PORT}`);
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start MES Burn server:', err);
  process.exit(1);
});
