import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const mainDir = path.join(androidDir, 'app', 'src', 'main');
const manifestPath = path.join(mainDir, 'AndroidManifest.xml');
const resDir = path.join(mainDir, 'res');
const buildGradlePath = path.join(androidDir, 'app', 'build.gradle');
const javaPkgDir = path.join(mainDir, 'java', 'com', 'mesburn', 'mobile');

if (!fs.existsSync(manifestPath)) {
  console.error('AndroidManifest.xml not found. Run `npx cap add android` first.');
  process.exit(1);
}

// 1. Patch AndroidManifest.xml with LAN Wi-Fi cleartext & USB-OTG Host feature
let manifest = fs.readFileSync(manifestPath, 'utf8');

if (!manifest.includes('android:usesCleartextTraffic')) {
  manifest = manifest.replace(
    '<application',
    '<application\n        android:usesCleartextTraffic="true"'
  );
}

const permissions = [
  '<uses-permission android:name="android.permission.INTERNET" />',
  '<uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />',
  '<uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />',
  '<uses-feature android:name="android.hardware.usb.host" android:required="false" />',
];

for (const tag of permissions) {
  if (!manifest.includes(tag)) {
    manifest = manifest.replace('</manifest>', `    ${tag}\n</manifest>`);
  }
}

// Register USB_DEVICE_ATTACHED intent-filter + device filter XML on MainActivity
// so Android auto-detects and prompts for all 13 USB-OTG programmers when plugged in
if (!manifest.includes('android.hardware.usb.action.USB_DEVICE_ATTACHED')) {
  const usbActivityBlock = `            <intent-filter>
                <action android:name="android.hardware.usb.action.USB_DEVICE_ATTACHED" />
            </intent-filter>
            <meta-data
                android:name="android.hardware.usb.action.USB_DEVICE_ATTACHED"
                android:resource="@xml/usb_device_filter" />
        </activity>`;
  manifest = manifest.replace('</activity>', usbActivityBlock);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

// 1b. Write res/xml/usb_device_filter.xml covering all 13 MES Burn programmers & USB-UART bridges
const xmlDir = path.join(resDir, 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
const usbDeviceFilterXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- Texas Instruments XDS110 (0451:BEF3 / BEF4) & XDS100 -->
    <usb-device vendor-id="1105" />
    <!-- FTDI FT2232 / XDS100v2 / XDS100v3 / OpenOCD / USB-UART (0403) -->
    <usb-device vendor-id="1027" />
    <!-- STMicroelectronics ST-LINK V2 / V2-1 / V3 (0483) -->
    <usb-device vendor-id="1155" />
    <!-- WCH CH341A / CH340 / MesDown / WCH-Link (1A86) -->
    <usb-device vendor-id="6790" />
    <!-- Renesas EZ-CUBE / E2 Lite / EZ-CUBE3 (045B) -->
    <usb-device vendor-id="1115" />
    <!-- SEGGER J-Link (1366) -->
    <usb-device vendor-id="4966" />
    <!-- ARM CMSIS-DAP / DAPLink (0D28) -->
    <usb-device vendor-id="3368" />
    <!-- Eastsoft ES-Link II (30CC) -->
    <usb-device vendor-id="12492" />
    <!-- Fortior FU68xx Writer / SinOne (1B3F) -->
    <usb-device vendor-id="6975" />
    <!-- Silicon Labs CP210x USB-UART (10C4) -->
    <usb-device vendor-id="4292" />
    <!-- Prolific PL2303 USB-UART (067B) -->
    <usb-device vendor-id="1659" />
    <!-- Keil ULINK / CMSIS-DAP (C251) -->
    <usb-device vendor-id="49745" />
    <!-- V-USB / Generic CMSIS-DAP (16C0) -->
    <usb-device vendor-id="5824" />
    <!-- OpenMoko / Black Magic / CMSIS-DAP (1D50) -->
    <usb-device vendor-id="7504" />
</resources>
`;
fs.writeFileSync(path.join(xmlDir, 'usb_device_filter.xml'), usbDeviceFilterXml, 'utf8');
console.log('[APK Config] Patched AndroidManifest.xml + res/xml/usb_device_filter.xml (all 13 USB-OTG programmers).');

// 2. Fix Android status bar overlap (disable fullscreen / edge-to-edge overlap on Android 10-16+)
const valuesDir = path.join(resDir, 'values');
const valuesV35Dir = path.join(resDir, 'values-v35');
fs.mkdirSync(valuesDir, { recursive: true });
fs.mkdirSync(valuesV35Dir, { recursive: true });

const stylesXml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">#0f172a</item>
        <item name="colorPrimaryDark">#0f172a</item>
        <item name="colorAccent">#0d9488</item>
        <item name="android:statusBarColor">#0f172a</item>
        <item name="android:navigationBarColor">#0f172a</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowFullscreen">false</item>
        <item name="android:fitsSystemWindows">true</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:statusBarColor">#0f172a</item>
        <item name="android:navigationBarColor">#0f172a</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowFullscreen">false</item>
        <item name="android:fitsSystemWindows">true</item>
    </style>

    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="android:background">@drawable/splash</item>
        <item name="android:statusBarColor">#0f172a</item>
        <item name="android:navigationBarColor">#0f172a</item>
        <item name="android:windowFullscreen">false</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
    </style>
</resources>
`;

const stylesV35Xml = `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.DayNight.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:statusBarColor">#0f172a</item>
        <item name="android:navigationBarColor">#0f172a</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="android:windowFullscreen">false</item>
        <item name="android:fitsSystemWindows">true</item>
        <item name="android:windowOptOutEdgeToEdgeEnforcement">true</item>
    </style>
</resources>
`;

fs.writeFileSync(path.join(valuesDir, 'styles.xml'), stylesXml, 'utf8');
fs.writeFileSync(path.join(valuesV35Dir, 'styles.xml'), stylesV35Xml, 'utf8');
console.log('[APK Config] Configured non-fullscreen styles.xml + API 35 status bar clearance.');

// 3. Generate native Android embedded HTTP + WebSocket server + Capacitor Plugin + MainActivity
fs.mkdirSync(javaPkgDir, { recursive: true });

const webConnectHttpServerJava = `package com.mesburn.mobile;

import android.content.res.AssetManager;
import android.util.Base64;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class WebConnectHttpServer {
    private static final String TAG = "MESBurnWebConnect";
    private static final String WS_GUID = "258EAFA5-E914-47FA-95CA-C5AB0DC85B11";
    private static final int MAX_WS_PAYLOAD = 4 * 1024 * 1024;
    private static final int MAX_PEERS = 12;

    private static final class PeerSession {
        final String id;
        final Socket socket;
        final OutputStream out;
        final String role;
        final String deviceLabel;
        final long joinedAt;
        volatile JSONObject tool;

        PeerSession(String id, Socket socket, OutputStream out, String role, String deviceLabel, JSONObject tool) {
            this.id = id;
            this.socket = socket;
            this.out = out;
            this.role = role;
            this.deviceLabel = deviceLabel;
            this.joinedAt = System.currentTimeMillis();
            this.tool = tool;
        }

        void sendText(String text) {
            try {
                byte[] payload = text.getBytes(StandardCharsets.UTF_8);
                synchronized (out) {
                    writeWsFrame(out, 0x81, payload);
                }
            } catch (Exception ignored) {
            }
        }

        void sendPong(byte[] payload) {
            try {
                synchronized (out) {
                    writeWsFrame(out, 0x8A, payload);
                }
            } catch (Exception ignored) {
            }
        }
    }

    private final AssetManager assets;
    private volatile ServerSocket serverSocket;
    private volatile boolean running = false;
    private volatile int boundPort = 8080;
    private ExecutorService executor;

    private final ConcurrentHashMap<String, PeerSession> peers = new ConcurrentHashMap<>();
    private volatile String selectedChipName = null;
    private volatile JSONObject sharedFirmware = null;

    public WebConnectHttpServer(AssetManager assets) {
        this.assets = assets;
    }

    public boolean isRunning() {
        return running;
    }

    public int getPort() {
        return boundPort;
    }

    public synchronized int start(int preferredPort) throws IOException {
        if (running && serverSocket != null && !serverSocket.isClosed()) {
            return boundPort;
        }
        IOException lastErr = null;
        ServerSocket sock = null;
        int portToTry = preferredPort > 1024 ? preferredPort : 8080;
        for (int p = portToTry; p <= portToTry + 10; p++) {
            try {
                ServerSocket candidate = new ServerSocket();
                candidate.setReuseAddress(true);
                candidate.bind(new InetSocketAddress("0.0.0.0", p));
                sock = candidate;
                boundPort = p;
                break;
            } catch (IOException e) {
                lastErr = e;
            }
        }
        if (sock == null) {
            throw lastErr != null ? lastErr : new IOException("Unable to bind WebConnect server port");
        }

        serverSocket = sock;
        running = true;
        executor = Executors.newCachedThreadPool();

        final ServerSocket activeSock = sock;
        executor.execute(() -> {
            Log.i(TAG, "WebConnect HTTP/WS server listening on 0.0.0.0:" + boundPort);
            while (running && !activeSock.isClosed()) {
                try {
                    Socket client = activeSock.accept();
                    client.setTcpNoDelay(true);
                    executor.execute(() -> handleClient(client));
                } catch (IOException e) {
                    if (running) {
                        Log.w(TAG, "Accept error: " + e.getMessage());
                    }
                }
            }
        });

        return boundPort;
    }

    public synchronized void stop() {
        running = false;
        for (PeerSession peer : peers.values()) {
            try {
                peer.socket.close();
            } catch (Exception ignored) {
            }
        }
        peers.clear();
        if (serverSocket != null) {
            try {
                serverSocket.close();
            } catch (Exception ignored) {
            }
            serverSocket = null;
        }
        if (executor != null) {
            executor.shutdownNow();
            executor = null;
        }
    }

    public static List<String> getLanIpv4Addresses() {
        List<String[]> candidates = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            if (ifaces != null) {
                while (ifaces.hasMoreElements()) {
                    NetworkInterface iface = ifaces.nextElement();
                    try {
                        if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) continue;
                    } catch (Exception ignored) {
                        continue;
                    }
                    String name = iface.getName() != null ? iface.getName().toLowerCase(Locale.US) : "";
                    // Strictly ignore cellular, VPN, and virtual interfaces — offline local Wi-Fi / Hotspot LAN only
                    if (name.contains("rmnet") || name.contains("ccmni") || name.contains("pdp")
                            || name.contains("tun") || name.contains("ppp") || name.contains("dummy")) {
                        continue;
                    }
                    Enumeration<InetAddress> addrs = iface.getInetAddresses();
                    while (addrs.hasMoreElements()) {
                        InetAddress addr = addrs.nextElement();
                        if (!(addr instanceof Inet4Address) || addr.isLoopbackAddress() || addr.isLinkLocalAddress()) {
                            continue;
                        }
                        String ip = addr.getHostAddress();
                        if (ip == null || ip.startsWith("127.") || ip.startsWith("169.254.")) continue;
                        boolean isPrivateLan = ip.startsWith("192.168.")
                                || ip.startsWith("10.")
                                || ip.matches("^172\\\\.(1[6-9]|2\\\\d|3[0-1])\\\\..*");
                        if (!isPrivateLan) continue;
                        candidates.add(new String[]{name, ip});
                    }
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Failed to enumerate LAN interfaces: " + e.getMessage());
        }

        Collections.sort(candidates, new Comparator<String[]>() {
            private int score(String[] item) {
                String name = item[0];
                String ip = item[1];
                int s = 0;
                // Strongly prefer Wi-Fi / Hotspot / Ethernet over cellular (rmnet/ccmni/pdp)
                if (name.startsWith("wlan") || name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("eth")) {
                    s += 0;
                } else if (name.contains("rmnet") || name.contains("ccmni") || name.contains("pdp") || name.contains("tun")) {
                    s += 50;
                } else {
                    s += 20;
                }
                if (ip.startsWith("192.168.")) s += 0;
                else if (ip.startsWith("10.")) s += 1;
                else if (ip.matches("^172\\\\.(1[6-9]|2\\\\d|3[0-1])\\\\..*")) s += 2;
                else s += 10;
                return s;
            }

            @Override
            public int compare(String[] a, String[] b) {
                return Integer.compare(score(a), score(b));
            }
        });

        List<String> result = new ArrayList<>();
        for (String[] item : candidates) {
            if (!result.contains(item[1])) {
                result.add(item[1]);
            }
        }
        return result;
    }

    private void handleClient(Socket socket) {
        try {
            BufferedInputStream in = new BufferedInputStream(socket.getInputStream(), 16384);
            OutputStream out = socket.getOutputStream();

            String headerBlock = readHttpHeader(in);
            if (headerBlock == null || headerBlock.isEmpty()) {
                socket.close();
                return;
            }

            String[] lines = headerBlock.split("\\r\\n");
            if (lines.length == 0) {
                socket.close();
                return;
            }

            String[] reqParts = lines[0].split(" ");
            if (reqParts.length < 2) {
                socket.close();
                return;
            }

            String method = reqParts[0].toUpperCase(Locale.US);
            String rawTarget = reqParts[1];
            int qIdx = rawTarget.indexOf('?');
            String path = qIdx >= 0 ? rawTarget.substring(0, qIdx) : rawTarget;

            Map<String, String> headers = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int colon = lines[i].indexOf(':');
                if (colon > 0) {
                    headers.put(
                        lines[i].substring(0, colon).trim().toLowerCase(Locale.US),
                        lines[i].substring(colon + 1).trim()
                    );
                }
            }

            // WebSocket upgrade for /ws/webconnect
            String upgrade = headers.get("upgrade");
            if ("/ws/webconnect".equals(path) && upgrade != null && "websocket".equalsIgnoreCase(upgrade)) {
                handleWebSocket(socket, in, out, headers);
                return;
            }

            // CORS preflight
            if ("OPTIONS".equals(method)) {
                writeHttpResponse(out, "204 No Content", "text/plain", new byte[0]);
                socket.close();
                return;
            }

            // API endpoint: /api/webconnect/info
            if ("/api/webconnect/info".equals(path)) {
                JSONObject info = new JSONObject();
                JSONArray ips = new JSONArray();
                for (String ip : getLanIpv4Addresses()) {
                    ips.put(ip);
                }
                info.put("lanIps", ips);
                info.put("port", boundPort);
                info.put("activeRooms", peers.isEmpty() ? 0 : 1);
                info.put("hostname", "Android");
                writeHttpResponse(out, "200 OK", "application/json; charset=utf-8", info.toString().getBytes(StandardCharsets.UTF_8));
                socket.close();
                return;
            }

            // Serve bundled Capacitor web app from assets/public
            serveStaticAsset(out, path);
            socket.close();
        } catch (Exception e) {
            try {
                socket.close();
            } catch (Exception ignored) {
            }
        }
    }

    private void serveStaticAsset(OutputStream out, String rawPath) throws IOException {
        String decoded;
        try {
            decoded = URLDecoder.decode(rawPath, "UTF-8");
        } catch (Exception e) {
            decoded = rawPath;
        }
        if (decoded.contains("..")) {
            writeHttpResponse(out, "400 Bad Request", "text/plain", "Bad path".getBytes(StandardCharsets.UTF_8));
            return;
        }
        String rel = decoded.startsWith("/") ? decoded.substring(1) : decoded;
        if (rel.isEmpty()) {
            rel = "index.html";
        }

        byte[] data = readAssetBytes("public/" + rel);
        String resolvedPath = rel;
        if (data == null && !rel.contains(".")) {
            data = readAssetBytes("public/index.html");
            resolvedPath = "index.html";
        }

        if (data == null) {
            writeHttpResponse(out, "404 Not Found", "text/plain; charset=utf-8", "Not Found".getBytes(StandardCharsets.UTF_8));
            return;
        }

        writeHttpResponse(out, "200 OK", guessMimeType(resolvedPath), data);
    }

    private byte[] readAssetBytes(String assetPath) {
        try (InputStream is = assets.open(assetPath)) {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) {
                bos.write(buf, 0, n);
            }
            return bos.toByteArray();
        } catch (IOException e) {
            return null;
        }
    }

    private static String guessMimeType(String path) {
        String lower = path.toLowerCase(Locale.US);
        if (lower.endsWith(".html")) return "text/html; charset=utf-8";
        if (lower.endsWith(".js") || lower.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (lower.endsWith(".css")) return "text/css; charset=utf-8";
        if (lower.endsWith(".json")) return "application/json; charset=utf-8";
        if (lower.endsWith(".webmanifest")) return "application/manifest+json; charset=utf-8";
        if (lower.endsWith(".svg")) return "image/svg+xml";
        if (lower.endsWith(".png")) return "image/png";
        if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
        if (lower.endsWith(".ico")) return "image/x-icon";
        if (lower.endsWith(".woff2")) return "font/woff2";
        if (lower.endsWith(".woff")) return "font/woff";
        return "application/octet-stream";
    }

    private static void writeHttpResponse(OutputStream out, String status, String contentType, byte[] body) throws IOException {
        StringBuilder sb = new StringBuilder();
        sb.append("HTTP/1.1 ").append(status).append("\\r\\n");
        sb.append("Content-Type: ").append(contentType).append("\\r\\n");
        sb.append("Content-Length: ").append(body.length).append("\\r\\n");
        sb.append("Cache-Control: no-cache\\r\\n");
        sb.append("Access-Control-Allow-Origin: *\\r\\n");
        sb.append("Access-Control-Allow-Methods: GET, POST, OPTIONS\\r\\n");
        sb.append("Access-Control-Allow-Headers: Content-Type\\r\\n");
        sb.append("Connection: close\\r\\n\\r\\n");
        out.write(sb.toString().getBytes(StandardCharsets.US_ASCII));
        if (body.length > 0) {
            out.write(body);
        }
        out.flush();
    }

    private static String readHttpHeader(BufferedInputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int state = 0;
        int total = 0;
        while (total < 16384) {
            int b = in.read();
            if (b == -1) return null;
            bos.write(b);
            total++;
            if (state == 0 && b == '\\r') state = 1;
            else if (state == 1 && b == '\\n') state = 2;
            else if (state == 2 && b == '\\r') state = 3;
            else if (state == 3 && b == '\\n') break;
            else state = (b == '\\r') ? 1 : 0;
        }
        return new String(bos.toByteArray(), StandardCharsets.US_ASCII);
    }

    private void handleWebSocket(Socket socket, BufferedInputStream in, OutputStream out, Map<String, String> headers) throws Exception {
        String wsKey = headers.get("sec-websocket-key");
        if (wsKey == null || wsKey.isEmpty()) {
            writeHttpResponse(out, "400 Bad Request", "text/plain", "Missing Sec-WebSocket-Key".getBytes(StandardCharsets.UTF_8));
            socket.close();
            return;
        }

        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
        byte[] digest = sha1.digest((wsKey + WS_GUID).getBytes(StandardCharsets.US_ASCII));
        String accept = Base64.encodeToString(digest, Base64.NO_WRAP);

        String response =
            "HTTP/1.1 101 Switching Protocols\\r\\n" +
            "Upgrade: websocket\\r\\n" +
            "Connection: Upgrade\\r\\n" +
            "Sec-WebSocket-Accept: " + accept + "\\r\\n\\r\\n";
        out.write(response.getBytes(StandardCharsets.US_ASCII));
        out.flush();

        PeerSession currentPeer = null;
        ByteArrayOutputStream fragBuffer = new ByteArrayOutputStream();
        try {
            while (running && !socket.isClosed()) {
                int b0 = in.read();
                if (b0 == -1) break;
                int b1 = in.read();
                if (b1 == -1) break;

                boolean fin = (b0 & 0x80) != 0;
                int opcode = b0 & 0x0F;
                boolean masked = (b1 & 0x80) != 0;
                long payloadLen = b1 & 0x7F;

                if (payloadLen == 126) {
                    int hi = in.read();
                    int lo = in.read();
                    if (hi == -1 || lo == -1) break;
                    payloadLen = ((hi & 0xFF) << 8) | (lo & 0xFF);
                } else if (payloadLen == 127) {
                    byte[] ext = new byte[8];
                    if (!readFully(in, ext, 0, 8)) break;
                    payloadLen = 0;
                    for (int i = 0; i < 8; i++) {
                        payloadLen = (payloadLen << 8) | (ext[i] & 0xFFL);
                    }
                }

                if (payloadLen < 0 || payloadLen > MAX_WS_PAYLOAD) {
                    break;
                }

                byte[] maskKey = new byte[4];
                if (masked) {
                    if (!readFully(in, maskKey, 0, 4)) break;
                }

                byte[] payload = new byte[(int) payloadLen];
                if (payloadLen > 0 && !readFully(in, payload, 0, (int) payloadLen)) {
                    break;
                }

                if (masked) {
                    for (int i = 0; i < payload.length; i++) {
                        payload[i] = (byte) (payload[i] ^ maskKey[i & 3]);
                    }
                }

                if (opcode == 0x8) {
                    // Close frame
                    break;
                } else if (opcode == 0x9) {
                    // Ping -> Pong
                    if (currentPeer != null) {
                        currentPeer.sendPong(payload);
                    } else {
                        synchronized (out) {
                            writeWsFrame(out, 0x8A, payload);
                        }
                    }
                    continue;
                } else if (opcode == 0xA) {
                    // Pong
                    continue;
                } else if (opcode == 0x1 || opcode == 0x0) {
                    fragBuffer.write(payload);
                    if (!fin) continue;
                    String text = new String(fragBuffer.toByteArray(), StandardCharsets.UTF_8);
                    fragBuffer.reset();
                    currentPeer = handleWsJsonMessage(text, currentPeer, socket, out);
                }
            }
        } catch (Exception ignored) {
        } finally {
            if (currentPeer != null) {
                peers.remove(currentPeer.id);
                broadcastPeers(null);
            }
            try {
                socket.close();
            } catch (Exception ignored) {
            }
        }
    }

    private PeerSession handleWsJsonMessage(String text, PeerSession currentPeer, Socket socket, OutputStream out) {
        try {
            JSONObject msg = new JSONObject(text);
            String type = msg.optString("type", "");

            if ("ping".equals(type)) {
                JSONObject pong = new JSONObject();
                pong.put("type", "pong");
                pong.put("ts", System.currentTimeMillis());
                if (currentPeer != null) currentPeer.sendText(pong.toString());
                else synchronized (out) { writeWsFrame(out, 0x81, pong.toString().getBytes(StandardCharsets.UTF_8)); }
                return currentPeer;
            }

            if ("join".equals(type)) {
                if (currentPeer != null) {
                    peers.remove(currentPeer.id);
                }
                if (peers.size() >= MAX_PEERS) {
                    JSONObject err = new JSONObject();
                    err.put("type", "error");
                    err.put("message", "WebConnect session is full");
                    synchronized (out) { writeWsFrame(out, 0x81, err.toString().getBytes(StandardCharsets.UTF_8)); }
                    return null;
                }

                String role = "pc".equals(msg.optString("role")) ? "pc" : "phone";
                String label = msg.optString("deviceLabel", "").trim();
                if (label.isEmpty()) label = "pc".equals(role) ? "PC Chrome" : "Android Phone";
                JSONObject tool = sanitizeTool(msg.optJSONObject("tool"));
                String peerId = role + "-" + UUID.randomUUID().toString().substring(0, 8);

                PeerSession peer = new PeerSession(peerId, socket, out, role, label, tool);
                peers.put(peerId, peer);

                JSONObject state = new JSONObject();
                state.put("type", "room:state");
                state.put("roomCode", "LAN");
                state.put("selfId", peerId);
                state.put("peers", serializePeers());
                state.put("selectedChipName", selectedChipName != null ? selectedChipName : JSONObject.NULL);
                state.put("firmware", sharedFirmware != null ? sharedFirmware : JSONObject.NULL);
                peer.sendText(state.toString());

                broadcastPeers(peerId);
                return peer;
            }

            if (currentPeer == null) {
                return null;
            }

            if ("tool:update".equals(type)) {
                currentPeer.tool = sanitizeTool(msg.optJSONObject("tool"));
                broadcastPeers(null);
                return currentPeer;
            }

            if ("ic:select".equals(type)) {
                String chipName = msg.optString("chipName", "").trim();
                if (!chipName.isEmpty()) {
                    selectedChipName = chipName;
                    JSONObject outMsg = new JSONObject();
                    outMsg.put("type", "ic:select");
                    outMsg.put("chipName", chipName);
                    outMsg.put("fromPeerId", currentPeer.id);
                    broadcastText(outMsg.toString(), currentPeer.id);
                }
                return currentPeer;
            }

            if ("firmware:sync".equals(type)) {
                String fileName = msg.optString("fileName", "").trim();
                String base64 = msg.optString("base64", "");
                int sizeBytes = msg.optInt("sizeBytes", 0);
                String chipName = msg.optString("chipName", "").trim();
                if (!fileName.isEmpty() && !base64.isEmpty() && base64.length() <= 3000000) {
                    JSONObject fw = new JSONObject();
                    fw.put("fileName", fileName);
                    fw.put("sizeBytes", sizeBytes);
                    fw.put("base64", base64);
                    if (!chipName.isEmpty()) fw.put("chipName", chipName);
                    fw.put("uploadedBy", currentPeer.deviceLabel);
                    fw.put("updatedAt", System.currentTimeMillis());
                    sharedFirmware = fw;

                    JSONObject outMsg = new JSONObject();
                    outMsg.put("type", "firmware:sync");
                    outMsg.put("firmware", fw);
                    outMsg.put("fromPeerId", currentPeer.id);
                    broadcastText(outMsg.toString(), currentPeer.id);
                }
                return currentPeer;
            }

            if ("remote:exec".equals(type)) {
                String requestId = msg.optString("requestId", "").trim();
                String action = "burn".equals(msg.optString("action")) ? "burn" : "read";
                String chipName = msg.optString("chipName", "").trim();
                String targetPeerId = msg.optString("targetPeerId", "").trim();
                if (requestId.isEmpty() || chipName.isEmpty()) return currentPeer;

                PeerSession target = !targetPeerId.isEmpty() ? peers.get(targetPeerId) : null;
                if (target == null) {
                    for (PeerSession p : peers.values()) {
                        if (!p.id.equals(currentPeer.id) && p.tool != null && p.tool.optBoolean("connected", false)) {
                            target = p;
                            break;
                        }
                    }
                }

                if (target == null) {
                    JSONObject fail = new JSONObject();
                    fail.put("type", "remote:result");
                    fail.put("requestId", requestId);
                    fail.put("action", action);
                    fail.put("ok", false);
                    fail.put("message", "No PC USB programmer is currently connected in WebConnect.");
                    fail.put("durationMs", 0);
                    currentPeer.sendText(fail.toString());
                    return currentPeer;
                }

                JSONObject fwd = new JSONObject();
                fwd.put("type", "remote:exec");
                fwd.put("requestId", requestId);
                fwd.put("action", action);
                fwd.put("chipName", chipName);
                fwd.put("fromPeerId", currentPeer.id);
                fwd.put("fromLabel", currentPeer.deviceLabel);
                if (msg.has("fileName")) fwd.put("fileName", msg.optString("fileName", ""));
                if (msg.has("firmwareBase64")) fwd.put("firmwareBase64", msg.optString("firmwareBase64", ""));
                target.sendText(fwd.toString());
                return currentPeer;
            }

            if ("remote:progress".equals(type)) {
                String toPeerId = msg.optString("toPeerId", "").trim();
                JSONObject fwd = new JSONObject();
                fwd.put("type", "remote:progress");
                fwd.put("requestId", msg.optString("requestId", ""));
                fwd.put("pct", msg.optInt("pct", 0));
                fwd.put("stage", msg.optString("stage", ""));
                fwd.put("fromPeerId", currentPeer.id);
                PeerSession target = !toPeerId.isEmpty() ? peers.get(toPeerId) : null;
                if (target != null) target.sendText(fwd.toString());
                else broadcastText(fwd.toString(), currentPeer.id);
                return currentPeer;
            }

            if ("remote:result".equals(type)) {
                String toPeerId = msg.optString("toPeerId", "").trim();
                JSONObject fwd = new JSONObject();
                fwd.put("type", "remote:result");
                fwd.put("requestId", msg.optString("requestId", ""));
                fwd.put("action", "burn".equals(msg.optString("action")) ? "burn" : "read");
                fwd.put("ok", msg.optBoolean("ok", false));
                fwd.put("message", msg.optString("message", ""));
                fwd.put("durationMs", msg.optInt("durationMs", 0));
                if (msg.has("dataBase64")) fwd.put("dataBase64", msg.optString("dataBase64", ""));
                if (msg.has("checksumHex")) fwd.put("checksumHex", msg.optString("checksumHex", ""));
                fwd.put("fromPeerId", currentPeer.id);
                PeerSession target = !toPeerId.isEmpty() ? peers.get(toPeerId) : null;
                if (target != null) target.sendText(fwd.toString());
                else broadcastText(fwd.toString(), currentPeer.id);
            }
        } catch (Exception e) {
            Log.w(TAG, "WS message error: " + e.getMessage());
        }
        return currentPeer;
    }

    private JSONObject sanitizeTool(JSONObject raw) {
        if (raw == null || !raw.optBoolean("connected", false)) {
            return null;
        }
        try {
            JSONObject clean = new JSONObject();
            clean.put("connected", true);
            clean.put("toolName", raw.optString("toolName", "USB Programmer"));
            clean.put("transport", raw.optString("transport", "WEBUSB"));
            if (raw.has("detail")) clean.put("detail", raw.optString("detail", ""));
            if (raw.has("driverHint")) clean.put("driverHint", raw.optString("driverHint", ""));
            return clean;
        } catch (Exception e) {
            return null;
        }
    }

    private JSONArray serializePeers() {
        JSONArray arr = new JSONArray();
        for (PeerSession p : peers.values()) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", p.id);
                o.put("role", p.role);
                o.put("deviceLabel", p.deviceLabel);
                o.put("joinedAt", p.joinedAt);
                o.put("tool", p.tool != null ? p.tool : JSONObject.NULL);
                arr.put(o);
            } catch (Exception ignored) {
            }
        }
        return arr;
    }

    private void broadcastPeers(String excludePeerId) {
        try {
            JSONObject msg = new JSONObject();
            msg.put("type", "room:peers");
            msg.put("peers", serializePeers());
            broadcastText(msg.toString(), excludePeerId);
        } catch (Exception ignored) {
        }
    }

    private void broadcastText(String rawJson, String excludePeerId) {
        for (PeerSession peer : peers.values()) {
            if (excludePeerId != null && excludePeerId.equals(peer.id)) continue;
            peer.sendText(rawJson);
        }
    }

    private static boolean readFully(InputStream in, byte[] buf, int off, int len) throws IOException {
        int read = 0;
        while (read < len) {
            int n = in.read(buf, off + read, len - read);
            if (n == -1) return false;
            read += n;
        }
        return true;
    }

    private static void writeWsFrame(OutputStream out, int firstByte, byte[] payload) throws IOException {
        out.write(firstByte);
        int len = payload.length;
        if (len < 126) {
            out.write(len);
        } else if (len <= 65535) {
            out.write(126);
            out.write((len >> 8) & 0xFF);
            out.write(len & 0xFF);
        } else {
            out.write(127);
            long l = len;
            for (int i = 7; i >= 0; i--) {
                out.write((int) ((l >> (8 * i)) & 0xFF));
            }
        }
        if (len > 0) {
            out.write(payload);
        }
        out.flush();
    }
}
`;

const webConnectPluginJava = `package com.mesburn.mobile;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.List;

@CapacitorPlugin(name = "WebConnectServer")
public class WebConnectPlugin extends Plugin {
    private static WebConnectHttpServer sharedServer;

    private synchronized WebConnectHttpServer getOrCreateServer() {
        if (sharedServer == null) {
            sharedServer = new WebConnectHttpServer(getContext().getAssets());
        }
        return sharedServer;
    }

    public static synchronized void shutdownIfRunning() {
        if (sharedServer != null) {
            sharedServer.stop();
            sharedServer = null;
        }
    }

    private JSObject buildInfoObject(WebConnectHttpServer server) {
        JSArray ips = new JSArray();
        List<String> lanIps = WebConnectHttpServer.getLanIpv4Addresses();
        for (String ip : lanIps) {
            ips.put(ip);
        }
        JSObject ret = new JSObject();
        ret.put("running", server != null && server.isRunning());
        ret.put("port", server != null ? server.getPort() : 8080);
        ret.put("lanIps", ips);
        return ret;
    }

    @PluginMethod
    public void start(PluginCall call) {
        int requestedPort = call.getInt("port", 8080);
        try {
            WebConnectHttpServer server = getOrCreateServer();
            server.start(requestedPort);
            call.resolve(buildInfoObject(server));
        } catch (Exception e) {
            call.reject("Failed to start WebConnect server: " + e.getMessage(), e);
        }
    }

    @PluginMethod
    public void stop(PluginCall call) {
        shutdownIfRunning();
        JSObject ret = new JSObject();
        ret.put("running", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        call.resolve(buildInfoObject(sharedServer));
    }

    @PluginMethod
    public void saveFile(PluginCall call) {
        String rawName = call.getString("fileName", "decrypted.bin");
        String b64 = call.getString("dataBase64", "");
        String mimeType = call.getString("mimeType", "application/octet-stream");
        String safeName = (rawName != null ? rawName : "decrypted.bin")
            .replaceAll("[\\\\\\\\/:*?\\\"<>|]", "_").trim();
        if (safeName.isEmpty()) safeName = "decrypted.bin";

        try {
            byte[] data = Base64.decode(b64, Base64.DEFAULT);
            String savedPath;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentResolver resolver = getContext().getContentResolver();
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, mimeType != null ? mimeType : "application/octet-stream");
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MESBurn");
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri == null) {
                    call.reject("Failed to create file in Downloads/MESBurn.");
                    return;
                }
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        call.reject("Failed to open output stream for Downloads/MESBurn.");
                        return;
                    }
                    out.write(data);
                    out.flush();
                }
                savedPath = "Downloads/MESBurn/" + safeName;
            } else {
                File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), "MESBurn");
                if (!dir.exists()) dir.mkdirs();
                File target = new File(dir, safeName);
                try (FileOutputStream fos = new FileOutputStream(target)) {
                    fos.write(data);
                    fos.flush();
                }
                savedPath = target.getAbsolutePath();
            }
            JSObject ret = new JSObject();
            ret.put("savedPath", savedPath);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save file: " + e.getMessage(), e);
        }
    }
}
`;

const nativeUsbPluginJava = `package com.mesburn.mobile;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.hardware.usb.UsbConstants;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbEndpoint;
import android.hardware.usb.UsbInterface;
import android.hardware.usb.UsbManager;
import android.os.Build;
import android.util.Base64;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Set;

@CapacitorPlugin(name = "NativeUsbOtg")
public class NativeUsbPlugin extends Plugin {
    private static final String ACTION_USB_PERMISSION = "com.mesburn.mobile.USB_PERMISSION";
    private static final Set<Integer> KNOWN_PROGRAMMER_VIDS = new HashSet<>(Arrays.asList(
        0x0451, // TI XDS110 / XDS100
        0x0403, // FTDI XDS100v2/v3 / OpenOCD / UART
        0x0483, // ST-LINK V2 / V2-1 / V3
        0x1A86, // WCH CH341A / CH340 / MesDown / WCH-Link
        0x045B, // Renesas EZ-CUBE / E2 Lite / EZ-CUBE3
        0x1366, // SEGGER J-Link
        0x0D28, // ARM CMSIS-DAP / DAPLink
        0x30CC, // Eastsoft ES-Link II
        0x1B3F, // Fortior FU68xx / SinOne
        0x10C4, // Silicon Labs CP210x
        0x067B, // Prolific PL2303
        0xC251, // Keil ULINK
        0x16C0, // V-USB / CMSIS-DAP
        0x1D50  // OpenMoko / Black Magic
    ));

    private UsbDevice activeDevice;
    private UsbDeviceConnection activeConnection;
    private UsbInterface activeInterface;
    private UsbEndpoint bulkOut;
    private UsbEndpoint bulkIn;
    private UsbInterface uartInterface;
    private UsbEndpoint uartOut;
    private UsbEndpoint uartIn;
    private BroadcastReceiver pendingReceiver;
    private BroadcastReceiver hotplugReceiver;

    private UsbManager getUsbManager() {
        return (UsbManager) getContext().getSystemService(Context.USB_SERVICE);
    }

    private JSObject serializeDevice(UsbManager manager, UsbDevice dev) {
        JSObject item = new JSObject();
        item.put("deviceName", dev.getDeviceName());
        item.put("vendorId", dev.getVendorId());
        item.put("productId", dev.getProductId());
        item.put("manufacturerName", dev.getManufacturerName() != null ? dev.getManufacturerName() : "");
        item.put("productName", dev.getProductName() != null ? dev.getProductName() : "");
        boolean hasPerm = manager != null && manager.hasPermission(dev);
        item.put("hasPermission", hasPerm);
        if (hasPerm) {
            try {
                item.put("serialNumber", dev.getSerialNumber() != null ? dev.getSerialNumber() : "");
            } catch (SecurityException ignored) {
            }
        }
        return item;
    }

    @SuppressWarnings("deprecation")
    private UsbDevice extractUsbDevice(Intent intent) {
        if (intent == null) return null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return intent.getParcelableExtra(UsbManager.EXTRA_DEVICE, UsbDevice.class);
        }
        return intent.getParcelableExtra(UsbManager.EXTRA_DEVICE);
    }

    @Override
    public void load() {
        super.load();
        try {
            Context ctx = getContext();
            if (ctx == null || hotplugReceiver != null) return;

            hotplugReceiver = new BroadcastReceiver() {
                @Override
                public void onReceive(Context context, Intent intent) {
                    if (intent == null) return;
                    String action = intent.getAction();
                    UsbDevice dev = extractUsbDevice(intent);
                    if (dev == null) return;
                    UsbManager manager = getUsbManager();
                    if (UsbManager.ACTION_USB_DEVICE_ATTACHED.equals(action)) {
                        notifyListeners("usbAttached", serializeDevice(manager, dev));
                    } else if (UsbManager.ACTION_USB_DEVICE_DETACHED.equals(action)) {
                        if (activeDevice != null && dev.getDeviceName().equals(activeDevice.getDeviceName())) {
                            closeActive();
                        }
                        notifyListeners("usbDetached", serializeDevice(manager, dev));
                    }
                }
            };

            IntentFilter filter = new IntentFilter();
            filter.addAction(UsbManager.ACTION_USB_DEVICE_ATTACHED);
            filter.addAction(UsbManager.ACTION_USB_DEVICE_DETACHED);
            ContextCompat.registerReceiver(ctx, hotplugReceiver, filter, ContextCompat.RECEIVER_EXPORTED);
        } catch (Throwable ignored) {
            hotplugReceiver = null;
        }
    }

    private synchronized void closeActive() {
        if (activeConnection != null) {
            try {
                if (uartInterface != null && uartInterface != activeInterface) {
                    activeConnection.releaseInterface(uartInterface);
                }
            } catch (Exception ignored) {
            }
            try {
                if (activeInterface != null) {
                    activeConnection.releaseInterface(activeInterface);
                }
            } catch (Exception ignored) {
            }
            try {
                activeConnection.close();
            } catch (Exception ignored) {
            }
        }
        activeConnection = null;
        activeInterface = null;
        activeDevice = null;
        bulkOut = null;
        bulkIn = null;
        uartInterface = null;
        uartOut = null;
        uartIn = null;
    }

    @PluginMethod
    public void listDevices(PluginCall call) {
        UsbManager manager = getUsbManager();
        JSArray list = new JSArray();
        if (manager != null) {
            HashMap<String, UsbDevice> map = manager.getDeviceList();
            for (UsbDevice dev : map.values()) {
                list.put(serializeDevice(manager, dev));
            }
        }
        JSObject ret = new JSObject();
        ret.put("devices", list);
        call.resolve(ret);
    }

    @PluginMethod
    public void connectDevice(PluginCall call) {
        UsbManager manager = getUsbManager();
        if (manager == null) {
            call.reject("Android USB Host service is unavailable on this device.");
            return;
        }
        HashMap<String, UsbDevice> devices = manager.getDeviceList();
        if (devices == null || devices.isEmpty()) {
            call.reject("No USB-OTG device attached. Check your OTG cable and enable OTG in Android settings.");
            return;
        }

        String requestedName = call.getString("deviceName", "");
        UsbDevice target = (requestedName != null && !requestedName.isEmpty())
            ? devices.get(requestedName)
            : null;
        if (target == null) {
            // Prioritize known programmer VIDs over generic hubs/accessories
            for (UsbDevice candidate : devices.values()) {
                if (KNOWN_PROGRAMMER_VIDS.contains(candidate.getVendorId())) {
                    target = candidate;
                    break;
                }
            }
        }
        if (target == null) {
            target = devices.values().iterator().next();
        }

        if (manager.hasPermission(target)) {
            openAndResolve(manager, target, call);
            return;
        }

        final UsbDevice deviceToOpen = target;
        Context ctx = getContext();

        unregisterPendingReceiver();

        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if (!ACTION_USB_PERMISSION.equals(intent.getAction())) return;
                unregisterPendingReceiver();
                boolean granted = intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false);
                if (granted) {
                    openAndResolve(manager, deviceToOpen, call);
                } else {
                    call.reject("USB-OTG permission was denied by user.");
                }
            }
        };
        pendingReceiver = receiver;

        IntentFilter filter = new IntentFilter(ACTION_USB_PERMISSION);
        ContextCompat.registerReceiver(ctx, receiver, filter, ContextCompat.RECEIVER_EXPORTED);

        Intent permIntent = new Intent(ACTION_USB_PERMISSION);
        permIntent.setPackage(ctx.getPackageName());
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            piFlags |= PendingIntent.FLAG_MUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, 0, permIntent, piFlags);
        manager.requestPermission(deviceToOpen, pi);
    }

    private void unregisterPendingReceiver() {
        if (pendingReceiver != null) {
            try {
                getContext().unregisterReceiver(pendingReceiver);
            } catch (Exception ignored) {
            }
            pendingReceiver = null;
        }
    }

    private void unregisterHotplugReceiver() {
        if (hotplugReceiver != null) {
            try {
                getContext().unregisterReceiver(hotplugReceiver);
            } catch (Exception ignored) {
            }
            hotplugReceiver = null;
        }
    }

    private synchronized void openAndResolve(UsbManager manager, UsbDevice dev, PluginCall call) {
        closeActive();
        UsbDeviceConnection conn = null;
        try {
            conn = manager.openDevice(dev);
        } catch (Exception ignored) {
        }

        UsbInterface chosenIface = null;
        UsbEndpoint chosenOut = null;
        UsbEndpoint chosenIn = null;

        // Prefer Vendor-Specific (0xFF) interface with bulk endpoints first
        int bestScore = -1;
        for (int i = 0; i < dev.getInterfaceCount(); i++) {
            UsbInterface iface = dev.getInterface(i);
            UsbEndpoint outEp = null;
            UsbEndpoint inEp = null;
            for (int e = 0; e < iface.getEndpointCount(); e++) {
                UsbEndpoint ep = iface.getEndpoint(e);
                if (ep.getType() == UsbConstants.USB_ENDPOINT_XFER_BULK) {
                    if (ep.getDirection() == UsbConstants.USB_DIR_OUT && outEp == null) outEp = ep;
                    if (ep.getDirection() == UsbConstants.USB_DIR_IN && inEp == null) inEp = ep;
                }
            }
            int score = (iface.getInterfaceClass() == UsbConstants.USB_CLASS_VENDOR_SPEC ? 4 : 0)
                + (outEp != null && inEp != null ? 2 : 0);
            if (score > bestScore) {
                bestScore = score;
                chosenIface = iface;
                chosenOut = outEp;
                chosenIn = inEp;
            }
        }

        boolean claimed = false;
        if (conn != null && chosenIface != null) {
            try {
                claimed = conn.claimInterface(chosenIface, true);
            } catch (Exception ignored) {
                claimed = false;
            }
        }

        activeDevice = dev;
        activeConnection = conn;
        activeInterface = claimed ? chosenIface : null;
        bulkOut = chosenOut;
        bulkIn = chosenIn;

        JSObject ret = serializeDevice(manager, dev);
        ret.put("hasPermission", true);
        ret.put("interfaceClaimed", claimed);
        if (chosenOut != null) ret.put("epOut", chosenOut.getEndpointNumber());
        if (chosenIn != null) ret.put("epIn", chosenIn.getEndpointNumber());
        call.resolve(ret);
    }

    private UsbEndpoint findEndpoint(int requestedNum, int direction) {
        if (activeInterface != null && requestedNum > 0) {
            for (int e = 0; e < activeInterface.getEndpointCount(); e++) {
                UsbEndpoint ep = activeInterface.getEndpoint(e);
                if (ep.getDirection() == direction && ep.getEndpointNumber() == requestedNum) {
                    return ep;
                }
            }
        }
        return direction == UsbConstants.USB_DIR_OUT ? bulkOut : bulkIn;
    }

    @PluginMethod
    public synchronized void transferOut(PluginCall call) {
        if (activeConnection == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        String b64 = call.getString("dataBase64", "");
        int epNum = call.getInt("endpoint", 0);
        UsbEndpoint ep = findEndpoint(epNum, UsbConstants.USB_DIR_OUT);
        if (ep == null) {
            call.reject("No USB bulk OUT endpoint available.");
            return;
        }
        byte[] data = Base64.decode(b64, Base64.DEFAULT);
        int res = activeConnection.bulkTransfer(ep, data, data.length, 2500);
        if (res < 0) {
            call.reject("USB bulk transferOut failed (code " + res + ").");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("transferred", res);
        call.resolve(ret);
    }

    @PluginMethod
    public synchronized void transferIn(PluginCall call) {
        if (activeConnection == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        int length = call.getInt("length", 32);
        int epNum = call.getInt("endpoint", 0);
        UsbEndpoint ep = findEndpoint(epNum, UsbConstants.USB_DIR_IN);
        if (ep == null) {
            call.reject("No USB bulk IN endpoint available.");
            return;
        }
        byte[] buf = new byte[Math.max(1, Math.min(length, 4096))];
        int res = activeConnection.bulkTransfer(ep, buf, buf.length, 2500);
        if (res < 0) {
            call.reject("USB bulk transferIn failed (code " + res + ").");
            return;
        }
        byte[] trimmed = new byte[res];
        System.arraycopy(buf, 0, trimmed, 0, res);
        JSObject ret = new JSObject();
        ret.put("dataBase64", Base64.encodeToString(trimmed, Base64.NO_WRAP));
        ret.put("length", res);
        call.resolve(ret);
    }

    @PluginMethod
    public synchronized void controlTransfer(PluginCall call) {
        if (activeConnection == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        int requestType = call.getInt("requestType", 0);
        int request = call.getInt("request", 0);
        int value = call.getInt("value", 0);
        int index = call.getInt("index", 0);
        int length = call.getInt("length", 0);
        int timeout = call.getInt("timeout", 2000);
        String b64 = call.getString("dataBase64", null);
        byte[] buf = null;
        if (b64 != null && !b64.isEmpty()) {
            buf = Base64.decode(b64, Base64.DEFAULT);
            length = buf.length;
        } else if (length > 0) {
            buf = new byte[Math.min(length, 4096)];
            length = buf.length;
        }
        int res = activeConnection.controlTransfer(requestType, request, value, index, buf, length, timeout);
        if (res < 0) {
            call.reject("USB controlTransfer failed (code " + res + ").");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("transferred", res);
        if (buf != null && (requestType & UsbConstants.USB_DIR_IN) != 0) {
            byte[] trimmed = new byte[Math.min(res, buf.length)];
            System.arraycopy(buf, 0, trimmed, 0, trimmed.length);
            ret.put("dataBase64", Base64.encodeToString(trimmed, Base64.NO_WRAP));
        }
        call.resolve(ret);
    }

    @PluginMethod
    public synchronized void configureUart(PluginCall call) {
        if (activeConnection == null || activeDevice == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        int baudRate = call.getInt("baudRate", 115200);
        int parity = call.getInt("parity", 0); // 0=None, 1=Odd, 2=Even
        int vid = activeDevice.getVendorId();

        // Find CDC-ACM Data interface (0x0A) first for composite probes like TI XDS110 / ST-LINK VCP
        UsbInterface cdcDataIface = null;
        UsbInterface cdcCtrlIface = null;
        for (int i = 0; i < activeDevice.getInterfaceCount(); i++) {
            UsbInterface iface = activeDevice.getInterface(i);
            if (iface.getInterfaceClass() == UsbConstants.USB_CLASS_COMM && cdcCtrlIface == null) {
                cdcCtrlIface = iface;
            }
            if (iface.getInterfaceClass() == UsbConstants.USB_CLASS_CDC_DATA) {
                UsbEndpoint o = null, in = null;
                for (int e = 0; e < iface.getEndpointCount(); e++) {
                    UsbEndpoint ep = iface.getEndpoint(e);
                    if (ep.getType() == UsbConstants.USB_ENDPOINT_XFER_BULK) {
                        if (ep.getDirection() == UsbConstants.USB_DIR_OUT) o = ep;
                        if (ep.getDirection() == UsbConstants.USB_DIR_IN) in = ep;
                    }
                }
                if (o != null && in != null) {
                    cdcDataIface = iface;
                    uartOut = o;
                    uartIn = in;
                    break;
                }
            }
        }

        if (cdcDataIface != null) {
            if (cdcDataIface != activeInterface) {
                activeConnection.claimInterface(cdcDataIface, true);
            }
            uartInterface = cdcDataIface;
            int ctrlIdx = cdcCtrlIface != null ? cdcCtrlIface.getId() : 0;
            byte[] lineCoding = new byte[] {
                (byte) (baudRate & 0xFF),
                (byte) ((baudRate >> 8) & 0xFF),
                (byte) ((baudRate >> 16) & 0xFF),
                (byte) ((baudRate >> 24) & 0xFF),
                0, // 1 stop bit
                (byte) parity,
                8  // 8 data bits
            };
            activeConnection.controlTransfer(0x21, 0x20, 0, ctrlIdx, lineCoding, lineCoding.length, 1500);
            activeConnection.controlTransfer(0x21, 0x22, 0x03, ctrlIdx, null, 0, 1500); // DTR + RTS
        } else {
            // Standalone USB-UART chip (CH340, CP210x, FTDI, PL2303)
            uartInterface = activeInterface;
            uartOut = bulkOut;
            uartIn = bulkIn;
            if (uartOut == null || uartIn == null) {
                call.reject("This USB device does not expose a USB-UART serial interface.");
                return;
            }
            if (vid == 0x1A86) {
                // WCH CH340 / CH341 UART init
                activeConnection.controlTransfer(0x40, 0xA1, 0, 0, null, 0, 1000);
                int factor;
                int divisor;
                if (baudRate == 9600) { factor = 0xB2; divisor = 0x02; }
                else if (baudRate == 38400) { factor = 0x64; divisor = 0x03; }
                else if (baudRate == 57600) { factor = 0x98; divisor = 0x03; }
                else { factor = 0xCC; divisor = 0x03; } // 115200
                int val = ((factor & 0xFF) << 8) | (divisor & 0xFF) | 0x80;
                activeConnection.controlTransfer(0x40, 0x9A, 0x1312, val, null, 0, 1000);
                int lcr = 0xC3 | (parity == 2 ? 0x18 : (parity == 1 ? 0x08 : 0x00));
                activeConnection.controlTransfer(0x40, 0x9A, 0x2518, lcr, null, 0, 1000);
            } else if (vid == 0x10C4) {
                // Silicon Labs CP210x
                activeConnection.controlTransfer(0x41, 0x00, 0x0001, 0, null, 0, 1000); // IFC_ENABLE
                byte[] baudBytes = new byte[] {
                    (byte) (baudRate & 0xFF),
                    (byte) ((baudRate >> 8) & 0xFF),
                    (byte) ((baudRate >> 16) & 0xFF),
                    (byte) ((baudRate >> 24) & 0xFF)
                };
                activeConnection.controlTransfer(0x41, 0x1E, 0, 0, baudBytes, 4, 1000); // SET_BAUDRATE
                int lineCtl = 0x0800 | (parity == 2 ? 0x0020 : (parity == 1 ? 0x0010 : 0x0000));
                activeConnection.controlTransfer(0x41, 0x03, lineCtl, 0, null, 0, 1000); // SET_LINE_CTL
            } else if (vid == 0x0403) {
                // FTDI FT232 / FT2232
                activeConnection.controlTransfer(0x40, 0x00, 0x0000, 0, null, 0, 1000); // RESET
                int div = Math.max(1, 3000000 / Math.max(300, baudRate));
                activeConnection.controlTransfer(0x40, 0x03, div & 0xFFFF, 0, null, 0, 1000); // SET_BAUD
                int dataVal = 8 | (parity == 2 ? (2 << 8) : (parity == 1 ? (1 << 8) : 0));
                activeConnection.controlTransfer(0x40, 0x04, dataVal, 0, null, 0, 1000); // SET_DATA
            } else if (vid == 0x067B) {
                // Prolific PL2303
                byte[] lineCoding = new byte[] {
                    (byte) (baudRate & 0xFF),
                    (byte) ((baudRate >> 8) & 0xFF),
                    (byte) ((baudRate >> 16) & 0xFF),
                    (byte) ((baudRate >> 24) & 0xFF),
                    0, (byte) parity, 8
                };
                activeConnection.controlTransfer(0x21, 0x20, 0, 0, lineCoding, 7, 1000);
            }
        }

        JSObject ret = new JSObject();
        ret.put("configured", true);
        ret.put("baudRate", baudRate);
        ret.put("isCdcAcm", cdcDataIface != null);
        call.resolve(ret);
    }

    @PluginMethod
    public synchronized void uartWrite(PluginCall call) {
        if (activeConnection == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        UsbEndpoint ep = uartOut != null ? uartOut : bulkOut;
        if (ep == null) {
            call.reject("No USB-UART OUT endpoint configured.");
            return;
        }
        String b64 = call.getString("dataBase64", "");
        byte[] data = Base64.decode(b64, Base64.DEFAULT);
        int res = activeConnection.bulkTransfer(ep, data, data.length, 2500);
        if (res < 0) {
            call.reject("USB-UART write failed (code " + res + ").");
            return;
        }
        JSObject ret = new JSObject();
        ret.put("transferred", res);
        call.resolve(ret);
    }

    @PluginMethod
    public synchronized void uartRead(PluginCall call) {
        if (activeConnection == null) {
            call.reject("No active USB-OTG connection.");
            return;
        }
        UsbEndpoint ep = uartIn != null ? uartIn : bulkIn;
        if (ep == null) {
            call.reject("No USB-UART IN endpoint configured.");
            return;
        }
        int length = call.getInt("length", 64);
        int timeout = call.getInt("timeout", 1200);
        byte[] buf = new byte[Math.max(1, Math.min(length + 4, 4096))];
        int res = activeConnection.bulkTransfer(ep, buf, buf.length, timeout);
        if (res <= 0) {
            JSObject empty = new JSObject();
            empty.put("dataBase64", "");
            empty.put("length", 0);
            call.resolve(empty);
            return;
        }
        int start = 0;
        // FTDI bulk packets prepend 2 modem status bytes
        if (activeDevice != null && activeDevice.getVendorId() == 0x0403 && res >= 2) {
            start = 2;
        }
        int payloadLen = Math.max(0, res - start);
        byte[] trimmed = new byte[payloadLen];
        if (payloadLen > 0) {
            System.arraycopy(buf, start, trimmed, 0, payloadLen);
        }
        JSObject ret = new JSObject();
        ret.put("dataBase64", Base64.encodeToString(trimmed, Base64.NO_WRAP));
        ret.put("length", payloadLen);
        call.resolve(ret);
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        unregisterPendingReceiver();
        closeActive();
        JSObject ret = new JSObject();
        ret.put("disconnected", true);
        call.resolve(ret);
    }

    @Override
    protected void handleOnDestroy() {
        unregisterPendingReceiver();
        unregisterHotplugReceiver();
        closeActive();
        super.handleOnDestroy();
    }
}
`;

const mainActivityJava = `package com.mesburn.mobile;

import android.graphics.Color;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(WebConnectPlugin.class);
        registerPlugin(NativeUsbPlugin.class);
        super.onCreate(savedInstanceState);

        // Ensure app never runs fullscreen or overlaps the phone status bar / navigation bar
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        WindowCompat.setDecorFitsSystemWindows(getWindow(), true);
        getWindow().setStatusBarColor(Color.parseColor("#0f172a"));
        getWindow().setNavigationBarColor(Color.parseColor("#0f172a"));

        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(false);
            controller.setAppearanceLightNavigationBars(false);
        }

        View content = findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(Color.parseColor("#0f172a"));
            ViewCompat.setOnApplyWindowInsetsListener(content, (v, windowInsets) -> {
                Insets bars = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
                );
                v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(content);
        }
    }

    @Override
    public void onDestroy() {
        WebConnectPlugin.shutdownIfRunning();
        super.onDestroy();
    }
}
`;

fs.writeFileSync(path.join(javaPkgDir, 'WebConnectHttpServer.java'), webConnectHttpServerJava, 'utf8');
fs.writeFileSync(path.join(javaPkgDir, 'WebConnectPlugin.java'), webConnectPluginJava, 'utf8');
fs.writeFileSync(path.join(javaPkgDir, 'NativeUsbPlugin.java'), nativeUsbPluginJava, 'utf8');
fs.writeFileSync(path.join(javaPkgDir, 'MainActivity.java'), mainActivityJava, 'utf8');
console.log('[APK Config] Installed native Android WebConnect HTTP/WS server + NativeUsbPlugin + MainActivity status bar insets.');

// 4. Copy MES Burn PNG icons into Android mipmap launcher folders
const icon512 = path.join(rootDir, 'public', 'pwa-512x512.png');
const icon192 = path.join(rootDir, 'public', 'pwa-192x192.png');
const iconMaskable = path.join(rootDir, 'public', 'pwa-maskable-512x512.png');

const mipmapTargets = [
  { dir: 'mipmap-mdpi', src: icon192 },
  { dir: 'mipmap-hdpi', src: icon192 },
  { dir: 'mipmap-xhdpi', src: icon192 },
  { dir: 'mipmap-xxhdpi', src: icon512 },
  { dir: 'mipmap-xxxhdpi', src: icon512 },
];

for (const target of mipmapTargets) {
  const destDir = path.join(resDir, target.dir);
  if (!fs.existsSync(destDir) || !fs.existsSync(target.src)) continue;
  fs.copyFileSync(target.src, path.join(destDir, 'ic_launcher.png'));
  fs.copyFileSync(target.src, path.join(destDir, 'ic_launcher_round.png'));
  if (fs.existsSync(iconMaskable)) {
    fs.copyFileSync(iconMaskable, path.join(destDir, 'ic_launcher_foreground.png'));
  }
}
console.log('[APK Config] Copied MES Burn launcher icons into Android mipmap resources.');

// 5. Stamp build number from GitHub Actions run number when present
if (fs.existsSync(buildGradlePath)) {
  const runNum = Number(process.env.GITHUB_RUN_NUMBER) || 1;
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${runNum}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "2.6.${runNum}"`);
  fs.writeFileSync(buildGradlePath, gradle, 'utf8');
  console.log(`[APK Config] Set Android versionCode=${runNum}, versionName="2.6.${runNum}".`);
}
