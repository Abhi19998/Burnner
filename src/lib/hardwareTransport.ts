import { type ChipSpec, PROGRAMMERS } from '../data/chips';

export type TransportKind = 'NONE' | 'WEBUSB' | 'WEBSERIAL' | 'PC_BRIDGE';

export interface ConnectedDevice {
  transport: TransportKind;
  name: string;
  toolCategory?: string;
  vidHex?: string;
  pidHex?: string;
  serialNumber?: string;
  manufacturerName?: string;
  productName?: string;
  programmerId?: string;
  supportedFamilies?: string[];
  directFlashSupported?: boolean;
  interfaceClaimed?: boolean;
  details?: string;
  firmwareVersion?: string;
  targetVoltage?: string;
}

export interface LogCallback {
  (message: string, level?: 'info' | 'success' | 'warn' | 'error'): void;
}

export interface ProgressCallback {
  (percent: number): void;
}

// CH341A I2C Stream Constants (EPP/MEM/I2C mode, VID 0x1A86 PID 0x5512)
const CH341_EP_OUT = 0x02;
const CH341_EP_IN = 0x02;
const CH341_CMD_I2C_STREAM = 0xaa;
const CH341_CMD_I2C_STM_STA = 0x74;
const CH341_CMD_I2C_STM_STO = 0x75;
const CH341_CMD_I2C_STM_OUT = 0x80;
const CH341_CMD_I2C_STM_IN = 0xc0;
const CH341_CMD_I2C_STM_SET = 0x60;
const CH341_CMD_I2C_STM_END = 0x00;

interface UsbEndpointLike {
  endpointNumber: number;
  direction: 'in' | 'out';
  type: string;
}

interface UsbInterfaceLike {
  interfaceNumber: number;
  claimed?: boolean;
  alternate: {
    interfaceClass: number;
    interfaceSubclass: number;
    interfaceProtocol: number;
    endpoints: UsbEndpointLike[];
  };
}

interface UsbDeviceLike {
  vendorId: number;
  productId: number;
  productName?: string;
  manufacturerName?: string;
  serialNumber?: string;
  opened: boolean;
  configuration: {
    interfaces: UsbInterfaceLike[];
  } | null;
  open(): Promise<void>;
  close(): Promise<void>;
  selectConfiguration(configurationValue: number): Promise<void>;
  claimInterface(interfaceNumber: number): Promise<void>;
  transferOut(endpointNumber: number, data: BufferSource): Promise<{ status: string }>;
  transferIn(
    endpointNumber: number,
    length: number
  ): Promise<{ status: string; data?: DataView }>;
}

interface NavigatorUsbLike {
  requestDevice(opts: { filters: Array<{ vendorId?: number; productId?: number }> }): Promise<UsbDeviceLike>;
  getDevices(): Promise<UsbDeviceLike[]>;
  addEventListener?(type: 'connect' | 'disconnect', listener: (ev: { device: UsbDeviceLike }) => void): void;
  removeEventListener?(type: 'connect' | 'disconnect', listener: (ev: { device: UsbDeviceLike }) => void): void;
}

interface SerialPortLike {
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  setSignals?(signals: { dataTerminalReady?: boolean; requestToSend?: boolean }): Promise<void>;
  getInfo?(): { usbVendorId?: number; usbProductId?: number };
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface NativeUsbDeviceInfo {
  deviceName: string;
  vendorId: number;
  productId: number;
  manufacturerName?: string;
  productName?: string;
  serialNumber?: string;
  hasPermission?: boolean;
  interfaceClaimed?: boolean;
  epOut?: number;
  epIn?: number;
}

interface NativeUsbListenerHandle {
  remove: () => Promise<void> | void;
}

interface NativeUsbOtgPlugin {
  listDevices(): Promise<{ devices: NativeUsbDeviceInfo[] }>;
  connectDevice(options?: { deviceName?: string }): Promise<NativeUsbDeviceInfo>;
  disconnect(): Promise<{ disconnected: boolean }>;
  transferOut(options: { dataBase64: string; endpoint?: number }): Promise<{ transferred: number }>;
  transferIn(options: { length: number; endpoint?: number }): Promise<{ dataBase64: string; length: number }>;
  addListener?(
    eventName: 'usbAttached' | 'usbDetached',
    listenerFunc: (info: NativeUsbDeviceInfo) => void
  ): NativeUsbListenerHandle | Promise<NativeUsbListenerHandle>;
}

function getNativeUsbOtgPlugin(): NativeUsbOtgPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: { Plugins?: { NativeUsbOtg?: NativeUsbOtgPlugin } };
    }
  ).Capacitor;
  return cap?.Plugins?.NativeUsbOtg ?? null;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

function createNativeUsbDeviceAdapter(
  plugin: NativeUsbOtgPlugin,
  info: NativeUsbDeviceInfo
): UsbDeviceLike {
  let isOpened = true;
  return {
    vendorId: info.vendorId,
    productId: info.productId,
    manufacturerName: info.manufacturerName,
    productName: info.productName,
    serialNumber: info.serialNumber,
    get opened() {
      return isOpened;
    },
    configuration: {
      interfaces: [
        {
          interfaceNumber: 0,
          claimed: Boolean(info.interfaceClaimed),
          alternate: {
            interfaceClass: 0xff,
            interfaceSubclass: 0,
            interfaceProtocol: 0,
            endpoints: [
              { endpointNumber: info.epOut ?? 2, direction: 'out', type: 'bulk' },
              { endpointNumber: info.epIn ?? 2, direction: 'in', type: 'bulk' },
            ],
          },
        },
      ],
    },
    async open() {
      isOpened = true;
    },
    async close() {
      isOpened = false;
      await plugin.disconnect();
    },
    async selectConfiguration() {
      // Already configured natively by Android UsbManager
    },
    async claimInterface() {
      if (!info.interfaceClaimed) {
        throw new Error('Native USB interface was not claimed');
      }
    },
    async transferOut(endpointNumber: number, data: BufferSource) {
      const view =
        data instanceof ArrayBuffer
          ? new Uint8Array(data)
          : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      await plugin.transferOut({ dataBase64: bytesToBase64(view), endpoint: endpointNumber });
      return { status: 'ok' };
    },
    async transferIn(endpointNumber: number, length: number) {
      const res = await plugin.transferIn({ length, endpoint: endpointNumber });
      const bytes = res.dataBase64 ? base64ToBytes(res.dataBase64) : new Uint8Array(0);
      return { status: 'ok', data: new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
    },
  };
}

// Extra common OTG programmer & USB-UART bridge revisions beyond the core 13 MES Burn VID/PIDs
const EXTRA_OTG_SIGNATURES: Array<{
  vid: number;
  pid?: number;
  name: string;
  category: string;
  programmerId?: string;
  families: string[];
  directFlash: boolean;
  note: string;
}> = [
  { vid: 0x0483, pid: 0x374b, name: 'ST-LINK/V2-1', category: 'STM8 / STM32 Debugger', programmerId: 'stlink', families: ['STM8', 'STM32'], directFlash: false, note: 'SWIM / SWD + VCP' },
  { vid: 0x0483, pid: 0x374e, name: 'ST-LINK/V3', category: 'STM8 / STM32 Debugger', programmerId: 'stlink', families: ['STM8', 'STM32'], directFlash: false, note: 'High-Speed SWD / SWIM' },
  { vid: 0x0483, pid: 0x374f, name: 'ST-LINK/V3 (Bridge)', category: 'STM8 / STM32 Debugger', programmerId: 'stlink', families: ['STM8', 'STM32'], directFlash: false, note: 'SWD / UART Bridge' },
  { vid: 0x0483, pid: 0x3753, name: 'ST-LINK/V3 Mini', category: 'STM8 / STM32 Debugger', programmerId: 'stlink', families: ['STM8', 'STM32'], directFlash: false, note: 'SWD / VCP' },
  { vid: 0x0451, pid: 0xbef4, name: 'TI XDS110 (DFU Mode)', category: 'TI C2000 Debug Probe', programmerId: 'xds110', families: ['TI_DSP', 'HXS_DSP'], directFlash: false, note: 'cJTAG / JTAG (DSLite.exe)' },
  { vid: 0x045b, pid: 0x82a1, name: 'Renesas E2 Lite', category: 'Renesas Programmer', programmerId: 'ezcube23', families: ['RENESAS_RL78_RA', 'RENESAS_RX'], directFlash: false, note: 'FINE / 1-Wire / SWD (RFP)' },
  { vid: 0x045b, pid: 0x82a2, name: 'Renesas EZ-CUBE3', category: 'Renesas Programmer', programmerId: 'ezcube23', families: ['RENESAS_RL78_RA', 'RENESAS_RX'], directFlash: false, note: 'FINE / 1-Wire / SWD (RFP)' },
  { vid: 0x045b, name: 'Renesas USB Programmer', category: 'Renesas Programmer', programmerId: 'ezcube23', families: ['RENESAS_RL78_RA', 'RENESAS_RX'], directFlash: false, note: 'Renesas Flash Programmer' },
  { vid: 0x30cc, pid: 0x9528, name: 'Eastsoft ES Pro Link', category: 'Eastsoft Programmer', programmerId: 'esburner', families: ['EASTSOFT'], directFlash: false, note: 'ES-Link Pro SWD' },
  { vid: 0x30cc, name: 'Eastsoft ES Link', category: 'Eastsoft Programmer', programmerId: 'esburner', families: ['EASTSOFT'], directFlash: false, note: 'ES-Link SWD' },
  { vid: 0x1b3f, name: 'Fortior F-Burner', category: 'Fortior Programmer', programmerId: 'fburner', families: ['FORTIOR'], directFlash: false, note: 'Fortior C2 / KeilWriter' },
  { vid: 0x1a86, pid: 0x5523, name: 'CH341 (UART Mode)', category: 'USB-UART / Switch Jumper to I2C', programmerId: 'ch341a', families: ['EEPROM', 'RENESAS_RL78_RA'], directFlash: false, note: 'Set CH341A jumper to P/S (I2C) mode for 24Cxx flashing' },
  { vid: 0x1a86, pid: 0x8010, name: 'WCH-Link / CMSIS-DAP', category: 'SWD / RISC-V Probe', programmerId: 'cmsis-dap', families: ['HXS_DSP', 'BAT32G', 'LINKO_SYNWIT', 'STM32'], directFlash: false, note: 'CMSIS-DAP SWD' },
  { vid: 0x1a86, pid: 0x7523, name: 'CH340 USB-Serial Adapter', category: 'USB-UART Bootloader', families: ['STM32', 'RENESAS_RL78_RA'], directFlash: false, note: 'UART Serial Adapter' },
  { vid: 0x10c4, pid: 0xea60, name: 'CP210x USB-UART Bridge', category: 'USB-UART Bootloader', families: ['STM32', 'RENESAS_RL78_RA'], directFlash: false, note: 'Silicon Labs UART Bridge' },
  { vid: 0x0403, pid: 0x6001, name: 'FT232R USB-UART Adapter', category: 'USB-UART Bootloader', families: ['STM32', 'RENESAS_RL78_RA'], directFlash: false, note: 'FTDI UART Bridge' },
  { vid: 0x067b, pid: 0x2303, name: 'PL2303 USB-Serial Adapter', category: 'USB-UART Bootloader', families: ['STM32', 'RENESAS_RL78_RA'], directFlash: false, note: 'Prolific UART Bridge' },
  { vid: 0x1366, name: 'SEGGER J-Link Probe', category: 'J-Link Debugger', programmerId: 'jlink', families: ['RENESAS_RX', 'BAT32G', 'LINKO_SYNWIT', 'STM32'], directFlash: false, note: 'J-Link SWD / JTAG / FINE' },
  { vid: 0x0d28, name: 'ARM CMSIS-DAP Probe', category: 'CMSIS-DAP Debugger', programmerId: 'cmsis-dap', families: ['HXS_DSP', 'BAT32G', 'LINKO_SYNWIT', 'STM32'], directFlash: false, note: 'CMSIS-DAP SWD / JTAG' },
  { vid: 0xc251, name: 'Keil ULINK / CMSIS-DAP', category: 'CMSIS-DAP Debugger', programmerId: 'cmsis-dap', families: ['BAT32G', 'LINKO_SYNWIT', 'STM32'], directFlash: false, note: 'SWD Debug Probe' },
];

class HardwareTransportManager {
  private usbDevice: UsbDeviceLike | null = null;
  private serialPort: SerialPortLike | null = null;
  private bridgeSocket: WebSocket | null = null;
  private bridgeUrl: string | null = null;
  private currentDevice: ConnectedDevice | null = null;

  private getNavUsb(): NavigatorUsbLike | null {
    if (typeof navigator === 'undefined') return null;
    const nav = navigator as unknown as { usb?: NavigatorUsbLike };
    return nav.usb ?? null;
  }

  public getCapabilities() {
    const nav = typeof navigator !== 'undefined' ? (navigator as unknown as Record<string, unknown>) : {};
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    const isAndroid = /Android/i.test(ua);
    const hasNativeAndroidUsb = getNativeUsbOtgPlugin() !== null;
    const isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : false;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return {
      hasWebUsb: Boolean(nav.usb) || hasNativeAndroidUsb,
      hasNativeAndroidUsb,
      hasWebSerial: Boolean(nav.serial),
      isIos,
      isAndroid,
      isSecureContext,
      origin,
    };
  }

  public getConnectedDevice(): ConnectedDevice | null {
    return this.currentDevice;
  }

  public async disconnect(): Promise<void> {
    try {
      if (this.usbDevice && this.usbDevice.opened) {
        await this.usbDevice.close();
      }
    } catch {
      // Ignore close error
    }
    this.usbDevice = null;

    try {
      if (this.serialPort) {
        await this.serialPort.close();
      }
    } catch {
      // Ignore close error
    }
    this.serialPort = null;

    try {
      if (this.bridgeSocket) {
        this.bridgeSocket.close();
      }
    } catch {
      // Ignore
    }
    this.bridgeSocket = null;
    this.bridgeUrl = null;
    this.currentDevice = null;
  }

  private classifyUsbDevice(dev: UsbDeviceLike): {
    name: string;
    toolCategory: string;
    programmerId?: string;
    supportedFamilies: string[];
    directFlashSupported: boolean;
    protocolNote: string;
  } {
    const exactProg = PROGRAMMERS.find((p) => p.vid === dev.vendorId && p.pid === dev.productId);
    if (exactProg) {
      return {
        name: exactProg.name,
        toolCategory: exactProg.protocol,
        programmerId: exactProg.id,
        supportedFamilies: exactProg.families,
        directFlashSupported: exactProg.id === 'ch341a',
        protocolNote: exactProg.protocol,
      };
    }

    const extraExact = EXTRA_OTG_SIGNATURES.find(
      (s) => s.vid === dev.vendorId && s.pid !== undefined && s.pid === dev.productId
    );
    if (extraExact) {
      return {
        name: extraExact.name,
        toolCategory: extraExact.category,
        programmerId: extraExact.programmerId,
        supportedFamilies: extraExact.families,
        directFlashSupported: extraExact.directFlash,
        protocolNote: extraExact.note,
      };
    }

    const extraVendor = EXTRA_OTG_SIGNATURES.find(
      (s) => s.vid === dev.vendorId && s.pid === undefined
    );
    if (extraVendor) {
      return {
        name: dev.productName ? `${extraVendor.name} (${dev.productName})` : extraVendor.name,
        toolCategory: extraVendor.category,
        programmerId: extraVendor.programmerId,
        supportedFamilies: extraVendor.families,
        directFlashSupported: extraVendor.directFlash,
        protocolNote: extraVendor.note,
      };
    }

    const fallbackName = [dev.manufacturerName, dev.productName].filter(Boolean).join(' ').trim();
    return {
      name: fallbackName || `USB Device (${dev.vendorId.toString(16).toUpperCase().padStart(4, '0')}:${dev.productId.toString(16).toUpperCase().padStart(4, '0')})`,
      toolCategory: 'Generic USB-OTG Device',
      supportedFamilies: [],
      directFlashSupported: false,
      protocolNote: 'Unrecognized VID/PID — inspect descriptors or use PC Bridge',
    };
  }

  private async initializeOpenedUsbDevice(
    dev: UsbDeviceLike,
    onLog: LogCallback
  ): Promise<ConnectedDevice> {
    const vidHex = dev.vendorId.toString(16).toUpperCase().padStart(4, '0');
    const pidHex = dev.productId.toString(16).toUpperCase().padStart(4, '0');
    const info = this.classifyUsbDevice(dev);

    let interfaceClaimed = false;
    let firmwareVersion: string | undefined;
    let targetVoltage: string | undefined;
    let details = info.protocolNote;

    try {
      if (!dev.opened) {
        await dev.open();
      }
      if (!dev.configuration) {
        await dev.selectConfiguration(1);
      }

      const interfaces = dev.configuration?.interfaces ?? [];
      // Prefer Vendor-Specific (0xFF) interface with bulk endpoints first (critical for composite ST-LINK / CMSIS-DAP / XDS110 on Android OTG)
      const sortedIfaces = [...interfaces].sort((a, b) => {
        const aScore = (a.alternate.interfaceClass === 0xff ? 2 : 0) + (a.alternate.endpoints.length >= 2 ? 1 : 0);
        const bScore = (b.alternate.interfaceClass === 0xff ? 2 : 0) + (b.alternate.endpoints.length >= 2 ? 1 : 0);
        return bScore - aScore;
      });

      for (const iface of sortedIfaces) {
        try {
          await dev.claimInterface(iface.interfaceNumber);
          interfaceClaimed = true;
          break;
        } catch {
          // Try next interface if Android/OS kernel owns this one (e.g. CDC-ACM / Mass Storage)
        }
      }
    } catch {
      // Even if open/claim fails due to OS driver lock, still report the OTG-detected tool type cleanly
      interfaceClaimed = false;
    }

    this.usbDevice = dev;

    if (interfaceClaimed && dev.vendorId === 0x1a86 && dev.productId === 0x5512) {
      await this.ch341SetSpeed(1); // 100kHz I2C
      details = 'CH341A I2C Ready (100 kHz) · Direct OTG Read/Burn';
      onLog(`OTG Detected: ${info.name} (${vidHex}:${pidHex}). Direct 24Cxx EEPROM Read & Burn ready.`, 'success');
    } else if (interfaceClaimed && dev.vendorId === 0x0483 && (dev.productId === 0x3748 || dev.productId === 0x374b)) {
      const probe = await this.probeStLinkV2(dev);
      if (probe) {
        firmwareVersion = probe.version;
        targetVoltage = probe.voltage;
        details = `ST-LINK ${probe.version} · Target ${probe.voltage}`;
        onLog(`OTG Detected: ${info.name} (${probe.version}, VDD ${probe.voltage}).`, 'success');
      } else {
        onLog(`OTG Detected: ${info.name} (${vidHex}:${pidHex}).`, 'success');
      }
    } else if (interfaceClaimed && dev.vendorId === 0x0d28 && dev.productId === 0x0204) {
      const probe = await this.probeCmsisDap(dev);
      if (probe) {
        firmwareVersion = probe;
        details = `CMSIS-DAP FW ${probe}`;
        onLog(`OTG Detected: ${info.name} (FW ${probe}).`, 'success');
      } else {
        onLog(`OTG Detected: ${info.name} (${vidHex}:${pidHex}).`, 'success');
      }
    } else {
      details = interfaceClaimed
        ? `${info.protocolNote} · USB Claimed`
        : `${info.protocolNote} · Detected via OTG`;
      onLog(
        `OTG Detected: ${info.name} (${vidHex}:${pidHex})${info.directFlashSupported ? '' : ' — vendor protocol requires PC Bridge for flashing'}.`,
        info.supportedFamilies.length > 0 ? 'success' : 'warn'
      );
    }

    this.currentDevice = {
      transport: 'WEBUSB',
      name: info.name,
      toolCategory: info.toolCategory,
      vidHex,
      pidHex,
      serialNumber: dev.serialNumber || undefined,
      manufacturerName: dev.manufacturerName || undefined,
      productName: dev.productName || undefined,
      programmerId: info.programmerId,
      supportedFamilies: info.supportedFamilies,
      directFlashSupported: info.directFlashSupported && interfaceClaimed,
      interfaceClaimed,
      details,
      firmwareVersion,
      targetVoltage,
    };

    return this.currentDevice;
  }

  // Auto-detect any already-authorized USB-OTG device on page load or after plug-in
  public async scanAuthorizedOtgDevices(onLog: LogCallback): Promise<ConnectedDevice | null> {
    const nativeUsb = getNativeUsbOtgPlugin();
    if (nativeUsb) {
      try {
        const res = await nativeUsb.listDevices();
        const attached = res.devices ?? [];
        const permitted = attached.filter((d) => d.hasPermission);
        const candidates =
          permitted.length > 0
            ? permitted
            : attached.filter(
                (d) =>
                  PROGRAMMERS.some((p) => p.vid === d.vendorId && p.pid === d.productId) ||
                  EXTRA_OTG_SIGNATURES.some((s) => s.vid === d.vendorId)
              );
        if (candidates.length > 0) {
          const preferred =
            candidates.find((d) => PROGRAMMERS.some((p) => p.vid === d.vendorId && p.pid === d.productId)) ??
            candidates.find((d) => EXTRA_OTG_SIGNATURES.some((s) => s.vid === d.vendorId)) ??
            candidates[0];
          const connected = await nativeUsb.connectDevice({ deviceName: preferred.deviceName });
          return await this.initializeOpenedUsbDevice(
            createNativeUsbDeviceAdapter(nativeUsb, connected),
            onLog
          );
        }
      } catch {
        // Ignore auto-scan failures or dismissed permission prompts
      }
      return null;
    }

    const usb = this.getNavUsb();
    if (!usb) return null;
    try {
      const devices = await usb.getDevices();
      if (!devices || devices.length === 0) return null;
      // Prefer a known programmer first
      const preferred =
        devices.find((d) => PROGRAMMERS.some((p) => p.vid === d.vendorId && p.pid === d.productId)) ??
        devices.find((d) => EXTRA_OTG_SIGNATURES.some((s) => s.vid === d.vendorId)) ??
        devices[0];
      return await this.initializeOpenedUsbDevice(preferred, onLog);
    } catch {
      return null;
    }
  }

  // Subscribe to live Android / Desktop USB-OTG plug-in and unplug events
  public subscribeOtgHotplug(
    onConnected: (device: ConnectedDevice) => void,
    onDisconnected: () => void,
    onLog: LogCallback
  ): () => void {
    const cleanups: Array<() => void> = [];

    // 1. Native Android APK USB-OTG broadcast listener
    const nativeUsb = getNativeUsbOtgPlugin();
    if (nativeUsb && typeof nativeUsb.addListener === 'function') {
      let attachHandle: NativeUsbListenerHandle | null = null;
      let detachHandle: NativeUsbListenerHandle | null = null;
      let cancelled = false;

      try {
        const attachRes = nativeUsb.addListener('usbAttached', async (info) => {
          if (cancelled || !info) return;
          try {
            const opened = await nativeUsb.connectDevice({ deviceName: info.deviceName });
            const connected = await this.initializeOpenedUsbDevice(
              createNativeUsbDeviceAdapter(nativeUsb, opened),
              onLog
            );
            onConnected(connected);
          } catch {
            // User can tap Detect Tool if permission prompt was dismissed
          }
        });
        Promise.resolve(attachRes)
          .then((h) => {
            if (!h) return;
            if (cancelled) void h.remove?.();
            else attachHandle = h;
          })
          .catch(() => {});
      } catch {
        // Ignore if plugin listener registration is unavailable
      }

      try {
        const detachRes = nativeUsb.addListener('usbDetached', (info) => {
          if (cancelled || !info) return;
          if (
            this.usbDevice &&
            info.vendorId === this.usbDevice.vendorId &&
            info.productId === this.usbDevice.productId
          ) {
            this.usbDevice = null;
            this.currentDevice = null;
            onLog('Android USB-OTG programmer disconnected.', 'warn');
            onDisconnected();
          }
        });
        Promise.resolve(detachRes)
          .then((h) => {
            if (!h) return;
            if (cancelled) void h.remove?.();
            else detachHandle = h;
          })
          .catch(() => {});
      } catch {
        // Ignore if plugin listener registration is unavailable
      }

      cleanups.push(() => {
        cancelled = true;
        try {
          void attachHandle?.remove?.();
        } catch {
          // ignore
        }
        try {
          void detachHandle?.remove?.();
        } catch {
          // ignore
        }
      });
    }

    // 2. Browser WebUSB connect/disconnect events
    const usb = this.getNavUsb();
    if (usb && usb.addEventListener && usb.removeEventListener) {
      const handleConnect = async (ev: { device: UsbDeviceLike }) => {
        try {
          const connected = await this.initializeOpenedUsbDevice(ev.device, onLog);
          onConnected(connected);
        } catch {
          // Ignore transient plug-in error
        }
      };

      const handleDisconnect = (ev: { device: UsbDeviceLike }) => {
        if (
          this.usbDevice &&
          ev.device.vendorId === this.usbDevice.vendorId &&
          ev.device.productId === this.usbDevice.productId
        ) {
          this.usbDevice = null;
          this.currentDevice = null;
          onLog('USB-OTG programmer disconnected.', 'warn');
          onDisconnected();
        }
      };

      usb.addEventListener('connect', handleConnect);
      usb.addEventListener('disconnect', handleDisconnect);

      cleanups.push(() => {
        usb.removeEventListener?.('connect', handleConnect);
        usb.removeEventListener?.('disconnect', handleDisconnect);
      });
    }

    return () => {
      for (const fn of cleanups) fn();
    };
  }

  public async connectWebUsb(onLog: LogCallback, strictFiltersOnly = false): Promise<ConnectedDevice> {
    // 1. Inside installed Android APK: use native Android UsbManager OTG plugin
    const nativeUsb = getNativeUsbOtgPlugin();
    if (nativeUsb) {
      await this.disconnect();
      onLog('Scanning Android USB-OTG port via native UsbManager...', 'info');
      const listed = await nativeUsb.listDevices();
      const attached = listed.devices ?? [];
      if (attached.length === 0) {
        throw new Error(
          'No USB-OTG device detected on phone. Plug your programmer with an OTG adapter and enable OTG in Android settings.'
        );
      }
      const preferred =
        attached.find((d) => PROGRAMMERS.some((p) => p.vid === d.vendorId && p.pid === d.productId)) ??
        attached.find((d) => EXTRA_OTG_SIGNATURES.some((s) => s.vid === d.vendorId)) ??
        attached[0];
      const opened = await nativeUsb.connectDevice({ deviceName: preferred.deviceName });
      return await this.initializeOpenedUsbDevice(
        createNativeUsbDeviceAdapter(nativeUsb, opened),
        onLog
      );
    }

    // 2. Browser WebUSB (Desktop Chrome/Edge or Android Chrome)
    const usb = this.getNavUsb();
    if (!usb) {
      if (typeof window !== 'undefined' && !window.isSecureContext) {
        const origin = window.location.origin;
        throw new Error(
          `Chrome blocks WebUSB on plain HTTP LAN addresses (${origin}). Open chrome://flags/#unsafely-treat-insecure-origin-as-secure in PC Chrome, enable it, add ${origin}, and relaunch Chrome.`
        );
      }
      throw new Error(
        'WebUSB is not available in this browser. Use Desktop Chrome/Edge or the MES Burn Android APK.'
      );
    }

    await this.disconnect();

    const knownFilters: Array<{ vendorId: number; productId?: number }> = [
      ...PROGRAMMERS.map((p) => ({ vendorId: p.vid, productId: p.pid })),
      ...EXTRA_OTG_SIGNATURES.map((s) =>
        s.pid !== undefined ? { vendorId: s.vid, productId: s.pid } : { vendorId: s.vid }
      ),
    ];

    onLog('Scanning USB-OTG port — select your connected programmer in the Android/Browser popup...', 'info');

    let dev: UsbDeviceLike;
    if (strictFiltersOnly) {
      dev = await usb.requestDevice({ filters: knownFilters });
    } else {
      // Request with empty filters first so ANY OTG programmer or clone VID/PID is visible to the user
      try {
        dev = await usb.requestDevice({ filters: [] });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'NotFoundError') {
          throw new Error('No USB-OTG device selected. Check your OTG cable and enable OTG in phone settings.');
        }
        dev = await usb.requestDevice({ filters: knownFilters });
      }
    }

    return await this.initializeOpenedUsbDevice(dev, onLog);
  }

  public async connectWebSerial(baudRate: number, onLog: LogCallback): Promise<ConnectedDevice> {
    const nav = navigator as unknown as {
      serial?: { requestPort: () => Promise<SerialPortLike> };
    };
    if (!nav.serial) {
      throw new Error(
        'WebSerial is only available on Desktop Chrome/Edge. On phones, use WebUSB (Android OTG) or Windows PC Bridge.'
      );
    }

    await this.disconnect();

    onLog(`Requesting WebSerial COM port (${baudRate} bps)...`, 'info');
    const port = await nav.serial.requestPort();
    await port.open({ baudRate });
    this.serialPort = port;

    const info = port.getInfo?.() ?? {};
    const vidHex = info.usbVendorId ? info.usbVendorId.toString(16).toUpperCase().padStart(4, '0') : undefined;
    const pidHex = info.usbProductId ? info.usbProductId.toString(16).toUpperCase().padStart(4, '0') : undefined;
    const matched = PROGRAMMERS.find((p) => p.vid === info.usbVendorId && p.pid === info.usbProductId);

    this.currentDevice = {
      transport: 'WEBSERIAL',
      name: matched?.name ?? (vidHex ? `Serial UART (${vidHex}:${pidHex})` : 'USB Serial Port'),
      vidHex,
      pidHex,
      programmerId: matched?.id,
      details: `${baudRate} bps · 8N1`,
    };
    onLog(`Serial port opened at ${baudRate} bps.`, 'success');
    return this.currentDevice;
  }

  public async pulseSerialReset(onLog: LogCallback): Promise<void> {
    if (!this.serialPort || !this.serialPort.setSignals) {
      throw new Error('No active WebSerial port with DTR/RTS signal control.');
    }
    onLog('Pulsing DTR/RTS bootloader reset sequence...', 'info');
    await this.serialPort.setSignals({ dataTerminalReady: false, requestToSend: true });
    await new Promise((r) => setTimeout(r, 80));
    await this.serialPort.setSignals({ dataTerminalReady: true, requestToSend: false });
    await new Promise((r) => setTimeout(r, 80));
    onLog('Target reset pulse complete.', 'success');
  }

  public async connectBridge(url: string, onLog: LogCallback): Promise<ConnectedDevice> {
    try {
      const parsed = new URL(url);
      const h = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
      const isLocal =
        h === 'localhost' ||
        h === '127.0.0.1' ||
        h === '::1' ||
        /^192\.168\.\d{1,3}\.\d{1,3}$/.test(h) ||
        /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(h) ||
        /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(h);
      if (!isLocal) {
        throw new Error(
          'Offline LAN only: PC Bridge must use localhost (127.0.0.1) or a local Wi-Fi IP (192.168.x.x / 10.x.x.x / 172.16-31.x.x).'
        );
      }
    } catch (e) {
      throw e instanceof Error
        ? e
        : new Error('Invalid local PC Bridge URL (expected ws://127.0.0.1:9499 or ws://192.168.x.x:9499).');
    }
    await this.disconnect();
    return new Promise((resolve, reject) => {
      try {
        onLog(`Connecting to Windows PC Bridge at ${url}...`, 'info');
        const ws = new WebSocket(url);
        const timer = setTimeout(() => {
          ws.close();
          reject(
            new Error(
              `Timed out connecting to ${url}. Ensure mesburn-bridge.mjs is running on your Windows PC on the same LAN.`
            )
          );
        }, 5000);

        ws.onopen = () => {
          ws.send(JSON.stringify({ type: 'HELLO', client: 'MES Burn Web/Mobile' }));
        };

        ws.onmessage = (evt) => {
          try {
            const msg = JSON.parse(String(evt.data));
            if (msg.type === 'HELLO_ACK') {
              clearTimeout(timer);
              this.bridgeSocket = ws;
              this.bridgeUrl = url;
              this.currentDevice = {
                transport: 'PC_BRIDGE',
                name: msg.hostName ? `Windows Bridge (${msg.hostName})` : 'Windows PC Bridge',
                details: `${msg.detectedTools?.length ?? 0} vendor tools · ${url}`,
              };
              onLog(
                `Connected to Windows PC Bridge (${msg.hostName ?? 'PC'}). Ready for all 111 chips.`,
                'success'
              );
              resolve(this.currentDevice);
            }
          } catch {
            // Ignore non-JSON frames during handshake
          }
        };

        ws.onerror = () => {
          clearTimeout(timer);
          reject(
            new Error(
              `Could not reach Windows PC Bridge at ${url}. Start mesburn-bridge.mjs on your PC first.`
            )
          );
        };
      } catch (err) {
        reject(err);
      }
    });
  }

  // ---- ST-LINK V2 Handshake Probe ----
  private async probeStLinkV2(dev: UsbDeviceLike): Promise<{ version: string; voltage: string } | null> {
    try {
      const cmd = new Uint8Array(16);
      cmd[0] = 0xf1; // STLINK_GET_VERSION
      await dev.transferOut(0x02, cmd);
      const res = await dev.transferIn(0x01, 6);
      if (!res.data || res.data.byteLength < 6) return null;
      const b0 = res.data.getUint8(0);
      const b1 = res.data.getUint8(1);
      const stlinkVer = (b0 >> 4) & 0x0f;
      const jtagVer = ((b0 & 0x0f) << 2) | ((b1 >> 6) & 0x03);
      const swimVer = b1 & 0x3f;

      let voltage = 'N/A';
      try {
        const vCmd = new Uint8Array(16);
        vCmd[0] = 0xf7; // STLINK_GET_TARGET_VOLTAGE
        await dev.transferOut(0x02, vCmd);
        const vRes = await dev.transferIn(0x01, 8);
        if (vRes.data && vRes.data.byteLength >= 8) {
          const factor = vRes.data.getUint32(0, true);
          const reading = vRes.data.getUint32(4, true);
          if (factor > 0) {
            const v = (2 * reading * 1.2) / factor;
            voltage = `${v.toFixed(2)} V`;
          }
        }
      } catch {
        // Optional voltage read
      }
      return {
        version: `V${stlinkVer}J${jtagVer}S${swimVer}`,
        voltage,
      };
    } catch {
      return null;
    }
  }

  // ---- CMSIS-DAP v2 DAP_Info Handshake Probe ----
  private async probeCmsisDap(dev: UsbDeviceLike): Promise<string | null> {
    try {
      const iface = dev.configuration?.interfaces[0];
      const epOut = iface?.alternate.endpoints.find((e) => e.direction === 'out')?.endpointNumber ?? 1;
      const epIn = iface?.alternate.endpoints.find((e) => e.direction === 'in')?.endpointNumber ?? 1;
      const pkt = new Uint8Array(64);
      pkt[0] = 0x00; // ID_DAP_Info
      pkt[1] = 0x04; // Firmware Version
      await dev.transferOut(epOut, pkt);
      const res = await dev.transferIn(epIn, 64);
      if (!res.data || res.data.byteLength < 2) return null;
      const len = res.data.getUint8(1);
      if (len === 0) return '2.x';
      const bytes = new Uint8Array(res.data.buffer, res.data.byteOffset + 2, Math.min(len, 32));
      return new TextDecoder().decode(bytes).replace(/\0/g, '').trim() || '2.x';
    } catch {
      return null;
    }
  }

  // ---- Real CH341A WebUSB I2C EEPROM Driver (24C01–24C1024) ----
  private async ch341SetSpeed(speedCode: 0 | 1 | 2 | 3): Promise<void> {
    if (!this.usbDevice) throw new Error('CH341A not connected');
    const pkt = new Uint8Array([CH341_CMD_I2C_STREAM, CH341_CMD_I2C_STM_SET | speedCode, CH341_CMD_I2C_STM_END]);
    await this.usbDevice.transferOut(CH341_EP_OUT, pkt);
  }

  private getEepromI2cDevAddr(chip: ChipSpec, memAddr: number): number {
    if (chip.eepromAddrBytes === 2) {
      // 24C1024 uses bit 16 in slave address A0 bit
      const bankBit = chip.flashBytes > 65536 ? ((memAddr >> 16) & 0x01) << 1 : 0;
      return 0xa0 | bankBit;
    }
    // 24C04/08/16 encode upper memory bits in device address bits 1..3
    const blockBits = ((memAddr >> 8) & 0x07) << 1;
    return 0xa0 | blockBits;
  }

  private async ch341ReadChunk(chip: ChipSpec, memAddr: number, length: number): Promise<Uint8Array> {
    if (!this.usbDevice) throw new Error('CH341A not connected');
    const devAddrWrite = this.getEepromI2cDevAddr(chip, memAddr);
    const devAddrRead = devAddrWrite | 0x01;

    const addrBytes =
      chip.eepromAddrBytes === 2
        ? [devAddrWrite, (memAddr >> 8) & 0xff, memAddr & 0xff]
        : [devAddrWrite, memAddr & 0xff];

    // Write address pointer, repeated START, then read `length` bytes (max 30 per USB packet)
    const cmd: number[] = [
      CH341_CMD_I2C_STREAM,
      CH341_CMD_I2C_STM_STA,
      CH341_CMD_I2C_STM_OUT | addrBytes.length,
      ...addrBytes,
      CH341_CMD_I2C_STM_STA,
      CH341_CMD_I2C_STM_OUT | 1,
      devAddrRead,
    ];
    if (length > 1) {
      cmd.push(CH341_CMD_I2C_STM_IN | (length - 1));
    }
    cmd.push(CH341_CMD_I2C_STM_IN | 0); // Last byte NACK
    cmd.push(CH341_CMD_I2C_STM_STO, CH341_CMD_I2C_STM_END);

    await this.usbDevice.transferOut(CH341_EP_OUT, new Uint8Array(cmd));
    const res = await this.usbDevice.transferIn(CH341_EP_IN, 32);
    if (!res.data || res.data.byteLength < length) {
      throw new Error(`CH341A I2C read returned ${res.data?.byteLength ?? 0}/${length} bytes @ 0x${memAddr.toString(16)}`);
    }
    return new Uint8Array(res.data.buffer, res.data.byteOffset, length).slice();
  }

  private async ch341WritePage(chip: ChipSpec, memAddr: number, data: Uint8Array): Promise<void> {
    if (!this.usbDevice) throw new Error('CH341A not connected');
    const devAddrWrite = this.getEepromI2cDevAddr(chip, memAddr);
    const header =
      chip.eepromAddrBytes === 2
        ? [devAddrWrite, (memAddr >> 8) & 0xff, memAddr & 0xff]
        : [devAddrWrite, memAddr & 0xff];

    // CH341A single packet max payload is 26 bytes after headers; chunk safely to 16 bytes
    const totalOut = header.length + data.length;
    const cmd = new Uint8Array(4 + totalOut + 2);
    cmd[0] = CH341_CMD_I2C_STREAM;
    cmd[1] = CH341_CMD_I2C_STM_STA;
    cmd[2] = CH341_CMD_I2C_STM_OUT | totalOut;
    cmd.set(header, 3);
    cmd.set(data, 3 + header.length);
    cmd[3 + totalOut] = CH341_CMD_I2C_STM_STO;
    cmd[4 + totalOut] = CH341_CMD_I2C_STM_END;

    await this.usbDevice.transferOut(CH341_EP_OUT, cmd);
    // 24Cxx EEPROM internal write cycle time tWR = 5ms (wait 7ms for margin)
    await new Promise((r) => setTimeout(r, 7));
  }

  public async readEepromDirect(
    chip: ChipSpec,
    onProgress: ProgressCallback,
    onLog: LogCallback
  ): Promise<Uint8Array> {
    if (!this.usbDevice || this.usbDevice.vendorId !== 0x1a86 || this.usbDevice.productId !== 0x5512) {
      throw new Error('Connect a CH341A programmer via WebUSB to read 24Cxx EEPROM directly.');
    }
    const total = chip.flashBytes;
    const out = new Uint8Array(total);
    const chunkSize = 16;
    onLog(`Reading ${chip.name} (${total} bytes) over CH341A I2C...`, 'info');
    for (let addr = 0; addr < total; addr += chunkSize) {
      const len = Math.min(chunkSize, total - addr);
      const chunk = await this.ch341ReadChunk(chip, addr, len);
      out.set(chunk, addr);
      onProgress(Math.round(((addr + len) / total) * 100));
    }
    onLog(`Read ${total} bytes from ${chip.name} complete.`, 'success');
    return out;
  }

  public async burnAndVerifyEepromDirect(
    chip: ChipSpec,
    firmware: Uint8Array,
    onProgress: ProgressCallback,
    onLog: LogCallback
  ): Promise<{ verified: boolean; readback: Uint8Array; mismatchCount: number }> {
    if (!this.usbDevice || this.usbDevice.vendorId !== 0x1a86 || this.usbDevice.productId !== 0x5512) {
      throw new Error('Connect a CH341A programmer via WebUSB to program 24Cxx EEPROM directly.');
    }
    const total = chip.flashBytes;
    const image = new Uint8Array(total);
    image.fill(0xff);
    image.set(firmware.subarray(0, Math.min(firmware.length, total)));

    const pageSize = Math.min(chip.eepromPageSize ?? 8, 16);
    onLog(`Writing ${chip.name} (${total} bytes, ${pageSize}B pages) over CH341A I2C...`, 'info');
    for (let addr = 0; addr < total; addr += pageSize) {
      const slice = image.subarray(addr, Math.min(addr + pageSize, total));
      await this.ch341WritePage(chip, addr, slice);
      onProgress(Math.round(((addr + slice.length) / total) * 50));
    }

    onLog('Write complete. Starting automated readback verification...', 'info');
    const readback = new Uint8Array(total);
    let mismatchCount = 0;
    for (let addr = 0; addr < total; addr += 16) {
      const len = Math.min(16, total - addr);
      const chunk = await this.ch341ReadChunk(chip, addr, len);
      readback.set(chunk, addr);
      for (let i = 0; i < len; i++) {
        if (chunk[i] !== image[addr + i]) mismatchCount++;
      }
      onProgress(50 + Math.round(((addr + len) / total) * 50));
    }

    if (mismatchCount === 0) {
      onLog(`Verification PASS: 100% match across ${total} bytes.`, 'success');
    } else {
      onLog(`Verification FAIL: ${mismatchCount} byte mismatch(es) detected.`, 'error');
    }
    return { verified: mismatchCount === 0, readback, mismatchCount };
  }

  public async eraseEepromDirect(
    chip: ChipSpec,
    onProgress: ProgressCallback,
    onLog: LogCallback
  ): Promise<void> {
    const blank = new Uint8Array(chip.flashBytes);
    blank.fill(0xff);
    onLog(`Erasing ${chip.name} to 0xFF...`, 'info');
    await this.burnAndVerifyEepromDirect(chip, blank, onProgress, onLog);
  }

  // ---- Windows PC Bridge Execution ----
  public async runBridgeCommand(
    payload: {
      action: 'BURN_VERIFY' | 'READ' | 'ERASE' | 'READ_UID' | 'UNLOCK';
      chipName: string;
      family: string;
      desktopTool: string;
      flashBytes?: number;
      fileName?: string;
      firmwareBase64?: string;
      proTiming?: boolean;
      unlockPin?: string;
    },
    onProgress: ProgressCallback,
    onLog: LogCallback
  ): Promise<{ success: boolean; uid?: string; checksum?: string; readbackBase64?: string; message: string }> {
    const ws = this.bridgeSocket;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      throw new Error('Windows PC Bridge is not connected.');
    }

    return new Promise((resolve, reject) => {
      const reqId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const handleMessage = (evt: MessageEvent) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.reqId !== reqId) return;
          if (msg.type === 'LOG') {
            onLog(msg.text, msg.level ?? 'info');
          } else if (msg.type === 'PROGRESS') {
            onProgress(Number(msg.percent) || 0);
          } else if (msg.type === 'RESULT') {
            ws.removeEventListener('message', handleMessage);
            resolve({
              success: Boolean(msg.success),
              uid: msg.uid,
              checksum: msg.checksum,
              readbackBase64: msg.readbackBase64,
              message: msg.message ?? (msg.success ? 'Operation succeeded' : 'Operation failed'),
            });
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.addEventListener('message', handleMessage);
      ws.send(JSON.stringify({ type: 'EXEC', reqId, ...payload }));
    });
  }
}

export const hardwareTransport = new HardwareTransportManager();

// Downloadable companion Windows Node.js bridge script wrapping C:\Ccs_base_test\ and TI UniFlash/CCS tools
export function generateWindowsBridgeScript(): string {
  return `#!/usr/bin/env node
/**
 * MES Burn Windows PC Bridge (mesburn-bridge.mjs)
 * Connects PC Chrome / Android APK over localhost or Wi-Fi (WebSocket)
 * to TI DSLite.exe (XDS110), STM32_Programmer_CLI.exe, OpenOCD, ESBurner, JFlash, etc.
 *
 * Setup on Windows PC (run in PowerShell / CMD):
 *   1. Install Node.js 18+ (https://nodejs.org)
 *   2. Run: npm install ws
 *   3. Run: node mesburn-bridge.mjs
 *   4. In MES Burn (PC Chrome), click "Connect PC Bridge" (ws://127.0.0.1:8765)
 *      NOTE: Close any WebUSB claim on XDS110 first so DSLite.exe can access the probe.
 */
import { WebSocketServer } from 'ws';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = Number(process.env.PORT || 8765);
const BASE_DIR = process.env.MESBURN_DIR || 'C:\\\\Ccs_base_test';

function findFirstExisting(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function findTiDirTools(subPath) {
  const results = [];
  const tiRoot = 'C:\\\\ti';
  if (fs.existsSync(tiRoot)) {
    try {
      const entries = fs.readdirSync(tiRoot).sort().reverse();
      for (const entry of entries) {
        const direct = path.join(tiRoot, entry, subPath);
        if (fs.existsSync(direct)) results.push(direct);
      }
    } catch {}
  }
  return results;
}

function findRenesasRfpCli() {
  const roots = [
    path.join(BASE_DIR, 'Renesas'),
    'C:\\\\Program Files (x86)\\\\Renesas Electronics\\\\Programming Tools',
    'C:\\\\Program Files\\\\Renesas Electronics\\\\Programming Tools',
  ];
  const found = [];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const direct = path.join(root, 'rfp-cli.exe');
    if (fs.existsSync(direct)) found.push(direct);
    try {
      for (const sub of fs.readdirSync(root).sort().reverse()) {
        const nested = path.join(root, sub, 'rfp-cli.exe');
        if (fs.existsSync(nested)) found.push(nested);
      }
    } catch {}
  }
  return found;
}

function resolveToolPaths() {
  return {
    'DSLite.exe': findFirstExisting([
      process.env.DSLITE_PATH,
      path.join(BASE_DIR, 'ccs_base', 'DebugServer', 'bin', 'DSLite.exe'),
      ...findTiDirTools(path.join('deskdb', 'content', 'TICloudAgent', 'win', 'ccs_base', 'DebugServer', 'bin', 'DSLite.exe')),
      ...findTiDirTools(path.join('ccs', 'ccs_base', 'DebugServer', 'bin', 'DSLite.exe')),
    ]),
    'STM32_Programmer_CLI.exe': findFirstExisting([
      path.join(BASE_DIR, 'STM32', 'STM32_Programmer_CLI.exe'),
      'C:\\\\Program Files\\\\STMicroelectronics\\\\STM32Cube\\\\STM32CubeProgrammer\\\\bin\\\\STM32_Programmer_CLI.exe',
      'C:\\\\Program Files (x86)\\\\STMicroelectronics\\\\STM32Cube\\\\STM32CubeProgrammer\\\\bin\\\\STM32_Programmer_CLI.exe',
    ]),
    'STVP_CmdLine.exe': findFirstExisting([
      path.join(BASE_DIR, 'STM8', 'STVP_CmdLine.exe'),
      'C:\\\\Program Files (x86)\\\\STMicroelectronics\\\\st_toolset\\\\stvp\\\\STVP_CmdLine.exe',
      'C:\\\\Program Files\\\\STMicroelectronics\\\\st_toolset\\\\stvp\\\\STVP_CmdLine.exe',
    ]),
    'openocd.exe': findFirstExisting([
      path.join(BASE_DIR, 'openocd', 'bin', 'openocd.exe'),
      'C:\\\\Program Files\\\\OpenOCD\\\\bin\\\\openocd.exe',
    ]),
    'rfp-cli.exe': findFirstExisting([
      process.env.RFP_CLI_PATH,
      ...findRenesasRfpCli(),
      path.join(BASE_DIR, 'Renesas', 'rfp-cli.exe'),
    ]),
    'esburnercli.exe': findFirstExisting([
      path.join(BASE_DIR, 'ES', 'esburnercli.exe'),
    ]),
    'JLink.exe': findFirstExisting([
      path.join(BASE_DIR, 'JLink', 'JLink.exe'),
      'C:\\\\Program Files\\\\SEGGER\\\\JLink\\\\JLink.exe',
      'C:\\\\Program Files (x86)\\\\SEGGER\\\\JLink\\\\JLink.exe',
    ]),
    'JFlash.exe': findFirstExisting([
      path.join(BASE_DIR, 'JLink', 'JFlash.exe'),
      'C:\\\\Program Files\\\\SEGGER\\\\JLink\\\\JFlash.exe',
      'C:\\\\Program Files (x86)\\\\SEGGER\\\\JLink\\\\JFlash.exe',
    ]),
    'FU68xxKeilWriter.exe': findFirstExisting([
      path.join(BASE_DIR, 'Fortior', 'FU68xxKeilWriter.exe'),
    ]),
    'SC_Burner_CLI.exe': findFirstExisting([
      path.join(BASE_DIR, 'SinOne', 'SC_Burner_CLI.exe'),
      path.join(BASE_DIR, 'SinOne', 'ProgrammingTool.exe'),
    ]),
  };
}

const TOOL_PATHS = resolveToolPaths();

function detectInstalledTools() {
  return Object.entries(TOOL_PATHS)
    .filter(([, p]) => p && fs.existsSync(p))
    .map(([name]) => name);
}

function getTiFlashStartHex(chipName) {
  const n = (chipName || '').toUpperCase();
  if (n.includes('280025') || n.includes('2800135') || n.includes('2800137') || n.includes('280049')) {
    return '0x80000';
  }
  if (n.includes('28034') || n.includes('28035')) {
    return '0x3E8000';
  }
  return '0x3F0000';
}

function resolveOrCreateCcxml(chipName) {
  const existingCandidates = [
    path.join(BASE_DIR, \`\${chipName}.ccxml\`),
    path.join(BASE_DIR, 'ccxml', \`\${chipName}.ccxml\`),
    path.join(process.cwd(), \`\${chipName}.ccxml\`),
  ];
  for (const p of existingCandidates) {
    if (fs.existsSync(p)) return p;
  }
  // Auto-generate a standard TI XDS110 cJTAG target config for C2000 DSP
  const autoPath = path.join(os.tmpdir(), \`mesburn_\${chipName}_xds110.ccxml\`);
  const xml = \`<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<configurations XML_version="1.2" id="configurations_0">
  <configuration XML_version="1.2" id="configuration_0">
    <instance XML_version="1.2" desc="Texas Instruments XDS110 USB Debug Probe" href="connections/TIXDS110_Connection.xml" id="Texas Instruments XDS110 USB Debug Probe" xml="TIXDS110_Connection.xml" xmlpath="connections"/>
    <connection XML_version="1.2" id="Texas Instruments XDS110 USB Debug Probe">
      <instance XML_version="1.2" href="drivers/tixds510c28x.xml" id="drivers" xml="tixds510c28x.xml" xmlpath="drivers"/>
      <instance XML_version="1.2" href="drivers/tixds510cla2.xml" id="drivers" xml="tixds510cla2.xml" xmlpath="drivers"/>
      <platform XML_version="1.2" id="platform_0">
        <instance XML_version="1.2" desc="\${chipName}" href="devices/\${chipName}.xml" id="\${chipName}" xml="\${chipName}.xml" xmlpath="devices"/>
      </platform>
    </connection>
  </configuration>
</configurations>\`;
  fs.writeFileSync(autoPath, xml, 'utf8');
  return autoPath;
}

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) return net.address;
    }
  }
  return '127.0.0.1';
}

const wss = new WebSocketServer({ port: PORT, host: '0.0.0.0' });
console.log(\`[MES Burn Bridge] Listening on ws://127.0.0.1:\${PORT} (LAN: ws://\${getLanIp()}:\${PORT})\`);
console.log(\`[MES Burn Bridge] Base tool folder: \${BASE_DIR}\`);
console.log(\`[MES Burn Bridge] Detected tools: \${detectInstalledTools().join(', ') || '(none found — install vendor CLI or set MESBURN_DIR)'}\`);

wss.on('connection', (ws) => {
  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'HELLO') {
      ws.send(JSON.stringify({
        type: 'HELLO_ACK',
        hostName: os.hostname(),
        baseDir: BASE_DIR,
        detectedTools: detectInstalledTools(),
      }));
      return;
    }

    if (msg.type === 'EXEC') {
      handleExec(ws, msg);
    }
  });
});

function handleExec(ws, msg) {
  const send = (obj) => ws.send(JSON.stringify({ reqId: msg.reqId, ...obj }));
  const tmpFile = msg.firmwareBase64
    ? path.join(os.tmpdir(), \`mesburn_\${Date.now()}_\${(msg.fileName || 'fw.bin').replace(/[^a-zA-Z0-9._-]/g, '_')}\`)
    : null;
  let readOutFile = null;
  let scriptFile = null;

  if (tmpFile && msg.firmwareBase64) {
    let buf = Buffer.from(msg.firmwareBase64, 'base64');
    if (msg.proTiming && msg.chipName === 'ES8H0384FLLP') {
      const xml = buf.toString('utf8').replace('<chip>ES8H0384FLLP</chip>', '<chip>ES8H0384FLLP-M</chip>');
      buf = Buffer.from(xml, 'utf8');
    }
    fs.writeFileSync(tmpFile, buf);
  }

  let exe = null;
  let args = [];
  const flashLen = Number(msg.flashBytes) || 65536;

  if (msg.family === 'STM32') {
    exe = TOOL_PATHS['STM32_Programmer_CLI.exe'];
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
      args = ['-c', 'port=SWD', 'mode=HOTPLUG', 'freq=1800', '-u', '0x08000000', String(flashLen), readOutFile];
    } else if (msg.action === 'ERASE') {
      args = ['-c', 'port=SWD', 'mode=HOTPLUG', 'freq=1800', '-e', 'all'];
    } else if (msg.action === 'UNLOCK') {
      args = ['-c', 'port=SWD', 'mode=HOTPLUG', 'freq=1800', '-ob', 'RDP=0xAA'];
    } else {
      args = ['-c', 'port=SWD', 'mode=HOTPLUG', 'freq=1800', '-me', '-p', tmpFile, '-v'];
    }
  } else if (msg.family === 'STM8') {
    exe = TOOL_PATHS['STVP_CmdLine.exe'];
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.s19\`);
      args = ['-BoardName=ST-LINK', '-Port=USB', '-ProgMode=SWIM', \`-Device=\${msg.chipName}\`, \`-DumpProg=\${readOutFile}\`, '-no_loop'];
    } else if (msg.action === 'ERASE' || msg.action === 'UNLOCK') {
      args = ['-BoardName=ST-LINK', '-Port=USB', '-ProgMode=SWIM', \`-Device=\${msg.chipName}\`, '-erase', '-no_loop'];
    } else {
      args = ['-BoardName=ST-LINK', '-Port=USB', '-ProgMode=SWIM', \`-Device=\${msg.chipName}\`, \`-FileProg=\${tmpFile}\`, '-verif', '-no_loop'];
    }
  } else if (msg.family === 'TI_DSP') {
    exe = TOOL_PATHS['DSLite.exe'];
    const ccxml = resolveOrCreateCcxml(msg.chipName);
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
      const startHex = getTiFlashStartHex(msg.chipName);
      // C28x addresses are 16-bit words; byte length / 2 = word count
      const words = Math.max(1024, Math.floor((Number(msg.flashBytes) || 131072) / 2));
      args = ['memory', '-c', ccxml, '-r', \`\${startHex},\${words}\`, '-f', readOutFile];
    } else if (msg.action === 'ERASE') {
      args = ['flash', '-c', ccxml, '-b', 'Erase'];
    } else if (msg.action === 'UNLOCK') {
      args = ['flash', '-c', ccxml, '-b', 'Unlock'];
    } else {
      args = ['flash', '-c', ccxml, '-f', tmpFile, '-v'];
    }
  } else if (msg.family === 'HXS_DSP') {
    exe = TOOL_PATHS['openocd.exe'];
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
      args = ['-f', 'interface/cmsis-dap.cfg', '-c', \`init; halt; dump_image \${readOutFile.replace(/\\\\/g, '/')} 0x600000 \${flashLen}; exit\`];
    } else if (msg.action === 'ERASE') {
      args = ['-f', 'interface/cmsis-dap.cfg', '-c', 'init; halt; flash erase_sector 0 0 last; exit'];
    } else {
      args = ['-f', 'interface/cmsis-dap.cfg', '-c', \`program \${tmpFile.replace(/\\\\/g, '/')} verify reset exit\`];
    }
  } else if (msg.family === 'RENESAS_RL78_RA' || msg.family === 'RENESAS_RX') {
    exe = TOOL_PATHS['rfp-cli.exe'];
    const deviceFamily = msg.family === 'RENESAS_RX' ? 'RX' : (msg.chipName.startsWith('R7FA') ? 'RA' : 'RL78');
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
      args = ['-device', deviceFamily, '-tool', 'e2l', '-read', readOutFile];
    } else if (msg.action === 'ERASE') {
      args = ['-device', deviceFamily, '-tool', 'e2l', '-erase'];
    } else {
      args = ['-device', deviceFamily, '-tool', 'e2l', '-auto', tmpFile];
    }
  } else if (msg.family === 'BAT32G' || msg.family === 'LINKO_SYNWIT') {
    exe = fs.existsSync(TOOL_PATHS['JLink.exe']) ? TOOL_PATHS['JLink.exe'] : TOOL_PATHS['openocd.exe'];
    if (exe && exe.toLowerCase().includes('jlink')) {
      scriptFile = path.join(os.tmpdir(), \`mesburn_jlink_\${Date.now()}.jlink\`);
      if (msg.action === 'READ') {
        readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
        fs.writeFileSync(scriptFile, \`connect\\nh\\nsavebin \${readOutFile} 0x0 \${flashLen}\\nexit\\n\`, 'utf8');
      } else if (msg.action === 'ERASE' || msg.action === 'UNLOCK') {
        fs.writeFileSync(scriptFile, 'connect\\nh\\nerase\\nexit\\n', 'utf8');
      } else {
        fs.writeFileSync(scriptFile, \`connect\\nh\\nerase\\nloadfile \${tmpFile} 0x0\\nverifyfile \${tmpFile} 0x0\\nr\\ng\\nexit\\n\`, 'utf8');
      }
      args = ['-device', msg.chipName, '-if', 'SWD', '-speed', '4000', '-autoconnect', '1', '-CommandFile', scriptFile];
    } else {
      if (msg.action === 'READ') {
        readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
        args = ['-f', 'interface/cmsis-dap.cfg', '-c', \`init; halt; dump_image \${readOutFile.replace(/\\\\/g, '/')} 0x0 \${flashLen}; exit\`];
      } else {
        args = ['-f', 'interface/cmsis-dap.cfg', '-c', \`program \${tmpFile.replace(/\\\\/g, '/')} verify reset exit\`];
      }
    }
  } else if (msg.family === 'EASTSOFT') {
    exe = TOOL_PATHS['esburnercli.exe'];
    const resRoot = path.join(BASE_DIR, 'ES', 'res');
    if (msg.action === 'READ') {
      readOutFile = path.join(os.tmpdir(), \`mesburn_read_\${Date.now()}.bin\`);
      args = ['--chipname', msg.chipName, '--read', readOutFile, '--resroot', resRoot];
    } else if (msg.action === 'ERASE') {
      args = ['--chipname', msg.chipName, '--erase', '--resroot', resRoot];
    } else {
      args = ['--file_path', tmpFile, '--resroot', resRoot, '--verify_readback'];
    }
  } else if (msg.family === 'FORTIOR') {
    exe = TOOL_PATHS['FU68xxKeilWriter.exe'];
    args = msg.action === 'READ'
      ? ['-r', msg.chipName]
      : msg.action === 'ERASE'
        ? ['-e', msg.chipName]
        : ['-p', tmpFile, '-v'];
  } else if (msg.family === 'SINONE') {
    exe = TOOL_PATHS['SC_Burner_CLI.exe'];
    args = msg.action === 'READ'
      ? ['-chip', msg.chipName, '-read']
      : msg.action === 'ERASE'
        ? ['-chip', msg.chipName, '-erase']
        : ['-chip', msg.chipName, '-program', tmpFile, '-verify'];
  } else {
    send({
      type: 'LOG',
      level: 'warn',
      text: \`Tool wrapper for \${msg.chipName} (\${msg.desktopTool}) requires its vendor CLI configured in TOOL_PATHS.\`,
    });
    send({
      type: 'RESULT',
      success: false,
      message: \`Configure \${msg.desktopTool} command path in mesburn-bridge.mjs for \${msg.chipName}.\`,
    });
    return;
  }

  if (!exe || !fs.existsSync(exe)) {
    send({ type: 'LOG', level: 'error', text: \`Vendor tool not found at: \${exe}. Install \${msg.desktopTool} or set MESBURN_DIR.\` });
    send({ type: 'RESULT', success: false, message: \`Missing \${msg.desktopTool} at \${exe}. Install vendor CLI or set MESBURN_DIR.\` });
    return;
  }

  send({ type: 'LOG', level: 'info', text: \`Running: \${path.basename(exe)} \${args.join(' ')}\` });
  send({ type: 'PROGRESS', percent: 15 });

  const child = spawn(exe, args, { windowsHide: true });
  let checksum = '';

  child.stdout.on('data', (chunk) => {
    const text = chunk.toString().trim();
    if (!text) return;
    for (const line of text.split(/\\r?\\n/)) {
      send({ type: 'LOG', level: 'info', text: line });
      if (line.startsWith('CHECKSUM:')) checksum = line.slice(9).trim();
    }
    send({ type: 'PROGRESS', percent: 65 });
  });

  child.stderr.on('data', (chunk) => {
    send({ type: 'LOG', level: 'warn', text: chunk.toString().trim() });
  });

  child.on('close', (code) => {
    if (tmpFile && fs.existsSync(tmpFile)) {
      try { fs.unlinkSync(tmpFile); } catch {}
    }
    if (scriptFile && fs.existsSync(scriptFile)) {
      try { fs.unlinkSync(scriptFile); } catch {}
    }
    let readbackBase64;
    if (code === 0 && readOutFile && fs.existsSync(readOutFile)) {
      try {
        const dump = fs.readFileSync(readOutFile);
        readbackBase64 = dump.toString('base64');
        checksum = \`\${dump.length} B read\`;
      } catch {}
    }
    if (readOutFile && fs.existsSync(readOutFile)) {
      try { fs.unlinkSync(readOutFile); } catch {}
    }
    send({ type: 'PROGRESS', percent: 100 });
    send({
      type: 'RESULT',
      success: code === 0,
      checksum,
      readbackBase64,
      message: code === 0 ? \`\${msg.action} succeeded (exit 0)\` : \`Process exited with code \${code}\`,
    });
  });
}
`;
}
