export type ChipFamilyId =
  | 'EEPROM'
  | 'STM8'
  | 'STM32'
  | 'TI_DSP'
  | 'HXS_DSP'
  | 'RENESAS_RL78_RA'
  | 'RENESAS_RX'
  | 'BAT32G'
  | 'FORTIOR'
  | 'SINONE'
  | 'EASTSOFT'
  | 'LINKO_SYNWIT';

export type ChecksumAlgorithm =
  | 'SUM16_BYTE'
  | 'SUM16_WORD'
  | 'CRC16_CCITT'
  | 'CRC32_REFLECTED'
  | 'CRC32_LKS_WORD'
  | 'RENESAS_RL78_SUB16'
  | 'RENESAS_RX_ADD32'
  | 'EASTSOFT_XML_4PART';

export type SupportMode = 'direct-webusb' | 'direct-probe-bridge' | 'bridge-only';

export interface ChipSpec {
  id: string;
  name: string;
  family: ChipFamilyId;
  vendor: string;
  interfaceType: string;
  flashBytes: number;
  dataFlashBytes?: number;
  eepromPageSize?: number;
  eepromAddrBytes?: 1 | 2;
  programmers: string[];
  desktopTool: string;
  checksumAlgo: ChecksumAlgorithm;
  supportMode: SupportMode;
  supportsUid?: boolean;
  uidAddress?: number;
  supportsMecMerge?: boolean;
  supportsUnprotect?: boolean;
  supportsProTiming?: boolean;
  acceptedExtensions: string[];
  notes?: string;
}

export interface ProgrammerSpec {
  id: string;
  name: string;
  vid: number;
  pid: number;
  vidHex: string;
  pidHex: string;
  protocol: string;
  families: ChipFamilyId[];
  webUsbDirect: boolean;
  webSerialDirect: boolean;
  pcBridgeRequired: boolean;
  summary: string;
}

export interface FamilyMeta {
  id: ChipFamilyId;
  label: string;
  shortLabel: string;
  vendor: string;
  protocol: string;
  desktopBackend: string;
  phoneDirectNote: string;
  bridgeNote: string;
}

export const CHIP_FAMILIES: FamilyMeta[] = [
  {
    id: 'EEPROM',
    label: '24Cxx I2C EEPROM',
    shortLabel: '24C EEPROM',
    vendor: 'Generic / Atmel / ST',
    protocol: 'I2C (CH341A)',
    desktopBackend: 'CH341DLL.DLL',
    phoneDirectNote: 'Full direct Read / Burn / Erase / Verify via Android USB-OTG & Desktop WebUSB.',
    bridgeNote: 'Also supported over Windows PC Bridge.',
  },
  {
    id: 'STM8',
    label: 'STMicro STM8',
    shortLabel: 'STM8',
    vendor: 'STMicroelectronics',
    protocol: 'SWIM (ST-LINK)',
    desktopBackend: 'eprcore60.dll / HaplSwim.dll',
    phoneDirectNote: 'Direct WebUSB ST-LINK V2 hardware probe & firmware verification; SWIM flash via PC Bridge.',
    bridgeNote: 'Full SWIM flash, UID read (0x4865/0x48CD) & option-byte unprotect via Windows Bridge.',
  },
  {
    id: 'STM32',
    label: 'STMicro STM32',
    shortLabel: 'STM32',
    vendor: 'STMicroelectronics',
    protocol: 'SWD (ST-LINK / UART)',
    desktopBackend: 'STM32_Programmer_CLI.exe',
    phoneDirectNote: 'Direct WebUSB ST-LINK probe & WebSerial UART bootloader; full SWD HOTPLUG via PC Bridge.',
    bridgeNote: 'Runs STM32_Programmer_CLI -c SWD HOTPLUG freq=1800 -me -p -v.',
  },
  {
    id: 'TI_DSP',
    label: 'TI C2000 DSP',
    shortLabel: 'TI C2000',
    vendor: 'Texas Instruments',
    protocol: 'JTAG / cJTAG (XDS110 / XDS100)',
    desktopBackend: 'DSLite.exe (CCS)',
    phoneDirectNote: 'Client-side .MEG decrypt, CSM key inspect & 16-bit word checksum; flashing requires PC Bridge.',
    bridgeNote: 'Invokes DSLite.exe with CSM unlock keys (key4–key7) on Windows PC.',
  },
  {
    id: 'HXS_DSP',
    label: 'Haawking HXS320 DSP',
    shortLabel: 'Haawking',
    vendor: 'Haawking',
    protocol: 'JTAG / cJTAG (CMSIS-DAP / HXLink110)',
    desktopBackend: 'openocd.exe',
    phoneDirectNote: 'Direct WebUSB CMSIS-DAP probe & 16-bit byte-sum verification; OpenOCD flash via PC Bridge.',
    bridgeNote: 'Invokes openocd.exe with HXLink110 or XDS110 target scripts.',
  },
  {
    id: 'RENESAS_RL78_RA',
    label: 'Renesas RL78 & RA',
    shortLabel: 'RL78 / RA',
    vendor: 'Renesas',
    protocol: '1-Wire / SWD (EZ-CUBE2/3 / E2 Lite / MesDown)',
    desktopBackend: 'RFP.dll (RFPV3)',
    phoneDirectNote: 'Full offline .MEG+.BIN -> .MEC Mecmerge & Code/DataFlash checksums; UART/Bridge flashing.',
    bridgeNote: 'Drives RFP.dll (EZ-CUBE2/3, E2 Lite 3.3V power, MesDown) with range verify.',
  },
  {
    id: 'RENESAS_RX',
    label: 'Renesas RX Series',
    shortLabel: 'Renesas RX',
    vendor: 'Renesas',
    protocol: 'FINE / JTAG (EZ-CUBE2/3 / E2 Lite / J-Link)',
    desktopBackend: 'RFP.dll / JFlash.exe',
    phoneDirectNote: 'Offline ADD32 Code/DataFlash & Rx23T5 SDK detection; FINE/J-Link flashing via PC Bridge.',
    bridgeNote: 'Runs RFPV3 FINE (16/32MHz, 1Mbps) or JFlash.exe for Rx23T5.',
  },
  {
    id: 'BAT32G',
    label: 'Cmsemicon BAT32G',
    shortLabel: 'BAT32G',
    vendor: 'Cmsemicon',
    protocol: 'SWD (CMSIS-DAP / J-Link)',
    desktopBackend: 'JFlash.exe / openocd.exe',
    phoneDirectNote: 'Direct CMSIS-DAP WebUSB probe & CRC-16/CCITT + InEE DataFlash verification.',
    bridgeNote: 'Full SWD flash & DataFlash verification via JFlash/OpenOCD on PC Bridge.',
  },
  {
    id: 'FORTIOR',
    label: 'Fortior FU / FS',
    shortLabel: 'Fortior',
    vendor: 'Fortior Tech',
    protocol: 'C2 / Proprietary (F-Burner)',
    desktopBackend: 'FU68xxKeilWriter.exe / FS9236AS_Debugger.exe',
    phoneDirectNote: 'Offline .MEG decrypt (legacy alias mapping) & CRC-16/CCITT check; flashing via PC Bridge.',
    bridgeNote: 'Invokes FU68xxKeilWriter.exe or FS9236AS_Sensorless_Debugger.exe.',
  },
  {
    id: 'SINONE',
    label: 'SinOne SC Series',
    shortLabel: 'SinOne SC',
    vendor: 'SinOne',
    protocol: 'SWD / Proprietary (SC Burner)',
    desktopBackend: 'ProgrammingToolPlugin.dll',
    phoneDirectNote: 'Offline .MEG/.PRJ/.SOCPRJ package verification; hardware burn via PC Bridge.',
    bridgeNote: 'Invokes SinOne ProgrammingToolPlugin.dll over SC Burner USB.',
  },
  {
    id: 'EASTSOFT',
    label: 'Eastsoft ES / EWFS',
    shortLabel: 'Eastsoft ES',
    vendor: 'Eastsoft',
    protocol: 'SWD / Proprietary (ES / ES Pro)',
    desktopBackend: 'esburnercli.exe',
    phoneDirectNote: 'Full XML <programData> & <optionString> 4-part checksum + ProTiming toggle; burn via Bridge.',
    bridgeNote: 'Runs esburnercli.exe --verify_readback with automatic ES8H0384FLLP-M ProTiming.',
  },
  {
    id: 'LINKO_SYNWIT',
    label: 'Linko LKS32 & Synwit SWM',
    shortLabel: 'LKS32 / SWM',
    vendor: 'Linko / Synwit',
    protocol: 'SWD (J-Link / CMSIS-DAP)',
    desktopBackend: 'JFlash.exe / openocd.exe',
    phoneDirectNote: 'Direct CMSIS-DAP probe + exact LKS word CRC-32 & SWM reflected CRC-32 + InEE check.',
    bridgeNote: 'Executes LKS32 unlock register script & dual App+Res SWM221 flashing via PC Bridge.',
  },
];

export const PROGRAMMERS: ProgrammerSpec[] = [
  {
    id: 'ch341a',
    name: 'CH341A USB EEPROM Programmer',
    vid: 0x1a86,
    pid: 0x5512,
    vidHex: '1A86',
    pidHex: '5512',
    protocol: 'I2C / SPI (EPP/MEM)',
    families: ['EEPROM'],
    webUsbDirect: true,
    webSerialDirect: false,
    pcBridgeRequired: false,
    summary: 'Full native WebUSB I2C driver built-in for 24C01–24C1024 on Android OTG & Desktop.',
  },
  {
    id: 'stlink',
    name: 'ST-LINK V2 / V2-1',
    vid: 0x0483,
    pid: 0x3748,
    vidHex: '0483',
    pidHex: '3748',
    protocol: 'SWIM / SWD',
    families: ['STM8', 'STM32'],
    webUsbDirect: true,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Direct WebUSB version/voltage probe; full SWIM/SWD flashing via PC Bridge.',
  },
  {
    id: 'cmsis-dap',
    name: 'CMSIS-DAP v2 / HXLink110',
    vid: 0x0d28,
    pid: 0x0204,
    vidHex: '0D28',
    pidHex: '0204',
    protocol: 'SWD / JTAG / cJTAG',
    families: ['HXS_DSP', 'BAT32G', 'LINKO_SYNWIT', 'STM32'],
    webUsbDirect: true,
    webSerialDirect: true,
    pcBridgeRequired: true,
    summary: 'Direct WebUSB DAP_Info probe & WebSerial VCP; OpenOCD flashing via PC Bridge.',
  },
  {
    id: 'ezcube',
    name: 'Renesas EZ-CUBE (Virtual UART)',
    vid: 0x045b,
    pid: 0x0212,
    vidHex: '045B',
    pidHex: '0212',
    protocol: 'UART / 1-Wire (115200 bps)',
    families: ['RENESAS_RL78_RA'],
    webUsbDirect: false,
    webSerialDirect: true,
    pcBridgeRequired: true,
    summary: 'Detected over WebSerial COM/OTG; RFP.dll flashing via Windows PC Bridge.',
  },
  {
    id: 'ezcube23',
    name: 'Renesas EZ-CUBE2 / EZ-CUBE3 / E2 Lite',
    vid: 0x045b,
    pid: 0x82a0,
    vidHex: '045B',
    pidHex: '82A0',
    protocol: 'FINE / 1-Wire / SWD (3.3V Supply)',
    families: ['RENESAS_RL78_RA', 'RENESAS_RX'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Requires RFP.dll (RFPV3) on Windows PC Bridge for RL78, RA & RX targets.',
  },
  {
    id: 'mesdown',
    name: 'MesDown Renesas Serial Downloader',
    vid: 0x1a86,
    pid: 0x7594,
    vidHex: '1A86',
    pidHex: '7594',
    protocol: 'UART / 1-Wire (500 kbps)',
    families: ['RENESAS_RL78_RA'],
    webUsbDirect: false,
    webSerialDirect: true,
    pcBridgeRequired: true,
    summary: 'WebSerial USB-UART compatible; automated RL78 flash via Windows PC Bridge.',
  },
  {
    id: 'jlink',
    name: 'SEGGER J-Link',
    vid: 0x1366,
    pid: 0x0105,
    vidHex: '1366',
    pidHex: '0105',
    protocol: 'SWD / JTAG / FINE',
    families: ['RENESAS_RX', 'BAT32G', 'LINKO_SYNWIT', 'STM32'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Uses JFlash.exe / JLink.exe via Windows PC Bridge for RX23T5, BAT32G, SWM221 & LKS32.',
  },
  {
    id: 'xds110',
    name: 'TI XDS110 Debug Probe',
    vid: 0x0451,
    pid: 0xbef3,
    vidHex: '0451',
    pidHex: 'BEF3',
    protocol: 'cJTAG / JTAG',
    families: ['TI_DSP', 'HXS_DSP'],
    webUsbDirect: false,
    webSerialDirect: true,
    pcBridgeRequired: true,
    summary: 'Drives TI DSLite.exe & Haawking OpenOCD via Windows PC Bridge.',
  },
  {
    id: 'xds100v2',
    name: 'TI XDS100v2',
    vid: 0x0403,
    pid: 0xa6d0,
    vidHex: '0403',
    pidHex: 'A6D0',
    protocol: 'JTAG (FTDI)',
    families: ['TI_DSP'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Legacy FTDI-based TI C2000 programmer via DSLite.exe on Windows PC Bridge.',
  },
  {
    id: 'xds100v3',
    name: 'TI XDS100v3',
    vid: 0x0403,
    pid: 0xa6d1,
    vidHex: '0403',
    pidHex: 'A6D1',
    protocol: 'cJTAG / JTAG (FTDI)',
    families: ['TI_DSP'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'TI C2000 cJTAG programmer via DSLite.exe on Windows PC Bridge.',
  },
  {
    id: 'fburner',
    name: 'Fortior F-Burner',
    vid: 0x1b3f,
    pid: 0x8000,
    vidHex: '1B3F',
    pidHex: '8000',
    protocol: 'Fortior C2 / Proprietary',
    families: ['FORTIOR'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Uses FU68xxKeilWriter.exe / FS9236AS Debugger via Windows PC Bridge.',
  },
  {
    id: 'scburner',
    name: 'SinOne SC Burner',
    vid: 0x0483,
    pid: 0x5750,
    vidHex: '0483',
    pidHex: '5750',
    protocol: 'SinOne USB HID',
    families: ['SINONE'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Uses SinOne ProgrammingToolPlugin.dll via Windows PC Bridge.',
  },
  {
    id: 'esburner',
    name: 'Eastsoft ES / ES Pro Link',
    vid: 0x30cc,
    pid: 0x9527,
    vidHex: '30CC',
    pidHex: '9527',
    protocol: 'ES-Link SWD (also PID 9528 Pro)',
    families: ['EASTSOFT'],
    webUsbDirect: false,
    webSerialDirect: false,
    pcBridgeRequired: true,
    summary: 'Uses esburnercli.exe --verify_readback via Windows PC Bridge (PID 9527/9528).',
  },
];

// Legacy firmware aliases mapped in MainForm.cs
export const LEGACY_CHIP_ALIASES: Record<string, string> = {
  FU6813L: 'WM48PIN1',
  FU6815L: 'WM48PIN2',
  FU6862Q: 'FR38PIN',
};

function eeprom(
  name: string,
  flashBytes: number,
  pageSize: number,
  addrBytes: 1 | 2,
  notes?: string
): ChipSpec {
  return {
    id: name,
    name,
    family: 'EEPROM',
    vendor: 'Generic I2C',
    interfaceType: 'I2C',
    flashBytes,
    eepromPageSize: pageSize,
    eepromAddrBytes: addrBytes,
    programmers: ['CH341A'],
    desktopTool: 'CH341DLL.DLL / WebUSB I2C',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-webusb',
    acceptedExtensions: ['.bin', '.hex', '.meg'],
    notes,
  };
}

function stm8(name: string): ChipSpec {
  const suffix = name.slice(-1).toUpperCase();
  const sizeMap: Record<string, number> = {
    '2': 4 * 1024,
    '3': 8 * 1024,
    '4': 16 * 1024,
    '6': 32 * 1024,
    '8': 64 * 1024,
    B: 128 * 1024,
  };
  const is003or103 = name.includes('003') || name.includes('103');
  return {
    id: name,
    name,
    family: 'STM8',
    vendor: 'STMicroelectronics',
    interfaceType: 'SWIM',
    flashBytes: sizeMap[suffix] ?? 32 * 1024,
    programmers: ['ST-LINK'],
    desktopTool: 'eprcore60.dll / HaplSwim.dll',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-probe-bridge',
    supportsUid: true,
    uidAddress: is003or103 ? 0x4865 : 0x48cd,
    supportsUnprotect: true,
    acceptedExtensions: ['.s19', '.hex', '.bin', '.meg'],
    notes: `UID @ 0x${(is003or103 ? 0x4865 : 0x48cd).toString(16).toUpperCase()} (12B) · Option-byte unlock supported`,
  };
}

function rl78(
  name: string,
  flashBytes: number,
  dataFlashBytes: number,
  notes?: string
): ChipSpec {
  return {
    id: name,
    name,
    family: 'RENESAS_RL78_RA',
    vendor: 'Renesas',
    interfaceType: name.startsWith('R7FA') ? 'SWD (RFP)' : '1-Wire UART (RFP)',
    flashBytes,
    dataFlashBytes,
    programmers: ['EZ-CUBE3', 'EZ-CUBE2', 'E2 Lite', 'EZ-CUBE', 'MesDown'],
    desktopTool: 'RFP.dll (RFPV3)',
    checksumAlgo: name.startsWith('R7FA') ? 'RENESAS_RX_ADD32' : 'RENESAS_RL78_SUB16',
    supportMode: 'bridge-only',
    supportsMecMerge: !name.startsWith('R7FA'),
    acceptedExtensions: ['.hex', '.meg', '.mec'],
    notes,
  };
}

function rx(name: string, flashBytes: number, dataFlashBytes: number, notes?: string): ChipSpec {
  return {
    id: name,
    name,
    family: 'RENESAS_RX',
    vendor: 'Renesas',
    interfaceType: name === 'Rx23T5' ? 'FINE / J-Link' : 'FINE (RFP)',
    flashBytes,
    dataFlashBytes,
    programmers: name === 'Rx23T5' ? ['EZ-CUBE3', 'E2 Lite', 'J-Link'] : ['EZ-CUBE3', 'EZ-CUBE2', 'E2 Lite'],
    desktopTool: name === 'Rx23T5' ? 'RFP.dll / JFlash.exe' : 'RFP.dll (RFPV3)',
    checksumAlgo: 'RENESAS_RX_ADD32',
    supportMode: 'bridge-only',
    acceptedExtensions: ['.hex', '.mot', '.meg'],
    notes,
  };
}

function sinone(name: string, flashBytes: number): ChipSpec {
  return {
    id: name,
    name,
    family: 'SINONE',
    vendor: 'SinOne',
    interfaceType: 'SC-Link',
    flashBytes,
    programmers: ['SC Burner'],
    desktopTool: 'ProgrammingToolPlugin.dll',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'bridge-only',
    acceptedExtensions: ['.prj', '.socprj', '.hex', '.bin', '.meg'],
  };
}

export const ALL_CHIPS: ChipSpec[] = [
  // 1. EEPROM 24C (10)
  eeprom('24C01', 128, 8, 1),
  eeprom('24C02', 256, 8, 1),
  eeprom('24C04', 512, 16, 1),
  eeprom('24C08', 1024, 16, 1),
  eeprom('24C12', 1536, 16, 1, 'Uses 24C16 bus timing; checksums first 1536 bytes'),
  eeprom('24C16', 2048, 16, 1),
  eeprom('24C32', 4096, 32, 2),
  eeprom('24C64', 8192, 32, 2),
  eeprom('24C256', 32768, 64, 2),
  eeprom('24C1024', 131072, 128, 2),

  // 2. STM8 (37)
  stm8('STM8L052C6'),
  stm8('STM8S003F3'),
  stm8('STM8S003K3'),
  stm8('STM8S005C6'),
  stm8('STM8S005K6'),
  stm8('STM8S007C8'),
  stm8('STM8S103F2'),
  stm8('STM8S103F3'),
  stm8('STM8S103K3'),
  stm8('STM8S105x4'),
  stm8('STM8S105x6'),
  stm8('STM8S207C6'),
  stm8('STM8S207C8'),
  stm8('STM8S207CB'),
  stm8('STM8S207K6'),
  stm8('STM8S207K8'),
  stm8('STM8S207M8'),
  stm8('STM8S207MB'),
  stm8('STM8S207R6'),
  stm8('STM8S207R8'),
  stm8('STM8S207RB'),
  stm8('STM8S207S6'),
  stm8('STM8S207S8'),
  stm8('STM8S207SB'),
  stm8('STM8S208C6'),
  stm8('STM8S208C8'),
  stm8('STM8S208CB'),
  stm8('STM8S208K6'),
  stm8('STM8S208K8'),
  stm8('STM8S208M8'),
  stm8('STM8S208MB'),
  stm8('STM8S208R6'),
  stm8('STM8S208R8'),
  stm8('STM8S208RB'),
  stm8('STM8S208S6'),
  stm8('STM8S208S8'),
  stm8('STM8S208SB'),

  // 3. STM32 (1)
  {
    id: 'STM32系列',
    name: 'STM32系列',
    family: 'STM32',
    vendor: 'STMicroelectronics',
    interfaceType: 'SWD (HOTPLUG 1800kHz)',
    flashBytes: 256 * 1024,
    programmers: ['ST-LINK', 'CMSIS-DAP'],
    desktopTool: 'STM32_Programmer_CLI.exe',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-probe-bridge',
    supportsUnprotect: true,
    acceptedExtensions: ['.hex', '.bin', '.elf', '.meg'],
    notes: 'CLI args: -c port=SWD mode=HOTPLUG freq=1800 -me -p <file> -v',
  },

  // 4. Haawking DSP (3)
  {
    id: 'HXS320F28027',
    name: 'HXS320F28027',
    family: 'HXS_DSP',
    vendor: 'Haawking',
    interfaceType: 'JTAG / cJTAG',
    flashBytes: 128 * 1024,
    programmers: ['CMSIS-DAP', 'HXLink110', 'XDS110'],
    desktopTool: 'openocd.exe',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-probe-bridge',
    acceptedExtensions: ['.hex', '.bin', '.out', '.meg'],
  },
  {
    id: 'HXS320F2800137EDE',
    name: 'HXS320F2800137EDE',
    family: 'HXS_DSP',
    vendor: 'Haawking',
    interfaceType: 'JTAG / cJTAG',
    flashBytes: 256 * 1024,
    programmers: ['CMSIS-DAP', 'HXLink110', 'XDS110'],
    desktopTool: 'openocd.exe',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-probe-bridge',
    acceptedExtensions: ['.hex', '.bin', '.out', '.meg'],
  },
  {
    id: 'F280025EDD',
    name: 'F280025EDD',
    family: 'HXS_DSP',
    vendor: 'Haawking',
    interfaceType: 'JTAG / cJTAG',
    flashBytes: 256 * 1024,
    programmers: ['CMSIS-DAP', 'HXLink110', 'XDS110'],
    desktopTool: 'openocd.exe',
    checksumAlgo: 'SUM16_BYTE',
    supportMode: 'direct-probe-bridge',
    acceptedExtensions: ['.hex', '.bin', '.out', '.meg'],
  },

  // 5. TI C2000 DSP (6)
  ...(['TMS320F28023', 'TMS320F28027', 'TMS320F28034', 'TMS320F280025', 'TMS320F2800135', 'TMS320F2800137'] as const).map(
    (name): ChipSpec => ({
      id: name,
      name,
      family: 'TI_DSP',
      vendor: 'Texas Instruments',
      interfaceType: 'JTAG / cJTAG',
      flashBytes: name.includes('28023') ? 32 * 1024 : name.includes('28027') || name.includes('28034') ? 64 * 1024 : 256 * 1024,
      programmers: ['XDS110', 'XDS100v2', 'XDS100v3'],
      desktopTool: 'DSLite.exe',
      checksumAlgo: 'SUM16_WORD',
      supportMode: 'bridge-only',
      supportsUnprotect: true,
      acceptedExtensions: ['.out', '.hex', '.meg'],
      notes: 'Default CSM keys: key7=AB38 key6=E9D3 key5=D8FF key4=EBEE',
    })
  ),

  // 6. Renesas RL78 & RA (13)
  rl78('R5F10LGG', 128 * 1024, 8192),
  rl78('R5F1006A', 16 * 1024, 4096),
  rl78('R5F100FC', 32 * 1024, 4096),
  rl78('R5F100FE', 64 * 1024, 4096),
  rl78('R5F100FG', 128 * 1024, 8192),
  rl78('R5F100FL', 512 * 1024, 8192, '3-part Code/Data/InEE range verify (0x00000–0x41BFF & 0xF1000–0xF2FFF)'),
  rl78('R5F100LF', 96 * 1024, 8192),
  rl78('R5F100LG', 128 * 1024, 8192),
  rl78('R5F102AA', 16 * 1024, 2048),
  rl78('R5F104JG', 128 * 1024, 8192),
  rl78('R7F0C907', 32 * 1024, 2048),
  rl78('R7F0C908', 48 * 1024, 2048),
  rl78('R7FA2L1AB3CFP', 256 * 1024, 8192, 'RA2L1 ARM Cortex-M23 · 48MHz / 3Mbps SWD'),

  // 7. Renesas RX (6)
  rx('Rx24T', 256 * 1024, 8192, '32MHz clock · 1Mbps FINE'),
  rx('Rx23T5', 128 * 1024, 2048, 'Auto-detects SDK Flag (0xFFFFC800 vs 0xFFFFD800)'),
  rx('Rx26T', 256 * 1024, 16384, '16MHz clock · AutoProcedure Erase+Write+Fill'),
  rx('Rx26T-L', 256 * 1024, 2048, 'Split Code Area0/Area1 + DataFlash 0x00100000–0x001007FF'),
  rx('Rx66T', 512 * 1024, 32768, '16MHz clock · 1Mbps FINE'),
  rx('R5F526TBADFM', 512 * 1024, 16384, 'RX26T 512KB Full Range Erase + Write'),

  // 8. Cmsemicon BAT32G (6)
  ...(
    [
      ['BAT32G133', 32 * 1024],
      ['BAT32G135', 64 * 1024],
      ['BAT32G135B', 64 * 1024],
      ['BAT32G137', 128 * 1024],
      ['BAT32G137GH32FP', 128 * 1024],
      ['BAT32G139', 256 * 1024],
    ] as const
  ).map(
    ([name, flashBytes]): ChipSpec => ({
      id: name,
      name,
      family: 'BAT32G',
      vendor: 'Cmsemicon',
      interfaceType: 'SWD',
      flashBytes,
      dataFlashBytes: 1024,
      programmers: ['CMSIS-DAP', 'J-Link'],
      desktopTool: 'JFlash.exe / openocd.exe',
      checksumAlgo: 'CRC16_CCITT',
      supportMode: 'direct-probe-bridge',
      acceptedExtensions: ['.hex', '.bin', '.meg'],
      notes: 'CRC-16/CCITT (0x1021, init 0xFFFF) + last 512B/1024B InEE detection',
    })
  ),

  // 9. Fortior FU/FS (8)
  ...(
    [
      ['FU6812', 16 * 1024, 'FU68xxKeilWriter.exe'],
      ['FU6562T', 32 * 1024, 'FU68xxKeilWriter.exe'],
      ['FU7562Q', 32 * 1024, 'FU68xxKeilWriter.exe'],
      ['FU7512P', 32 * 1024, 'FU68xxKeilWriter.exe'],
      ['FR38PIN', 16 * 1024, 'FU68xxKeilWriter.exe'],
      ['FS9236AS', 1024, 'FS9236AS_Sensorless_Debugger.exe'],
      ['WM48PIN1', 32 * 1024, 'FU68xxKeilWriter.exe'],
      ['WM48PIN2', 32 * 1024, 'FU68xxKeilWriter.exe'],
    ] as const
  ).map(
    ([name, flashBytes, tool]): ChipSpec => ({
      id: name,
      name,
      family: 'FORTIOR',
      vendor: 'Fortior Tech',
      interfaceType: 'Fortior C2',
      flashBytes,
      programmers: ['F-Burner'],
      desktopTool: tool,
      checksumAlgo: 'CRC16_CCITT',
      supportMode: 'bridge-only',
      acceptedExtensions: ['.hex', '.bin', '.meg'],
      notes:
        name === 'FS9236AS'
          ? 'CRC-16/CCITT over offset 128, length 748 bytes'
          : name === 'WM48PIN1'
            ? 'Alias for FU6813L · CRC-16/CCITT'
            : name === 'WM48PIN2'
              ? 'Alias for FU6815L · CRC-16/CCITT'
              : name === 'FR38PIN'
                ? 'Alias for FU6862Q · CRC-16/CCITT'
                : 'CRC-16/CCITT (0x1021, init 0xFFFF)',
    })
  ),

  // 10. SinOne SC (16)
  sinone('SC92F8003B', 16 * 1024),
  sinone('SC95F8615', 32 * 1024),
  sinone('SC95F8615B', 32 * 1024),
  sinone('SC95F8616B', 32 * 1024),
  sinone('SC95F8671', 64 * 1024),
  sinone('SC95F8675', 64 * 1024),
  sinone('SC95R503M16U', 32 * 1024),
  sinone('SC95R503M28U', 32 * 1024),
  sinone('SC32R803TR8', 64 * 1024),
  sinone('SC32R602', 64 * 1024),
  sinone('SC32F10GS7', 128 * 1024),
  sinone('SC32F12TK9', 256 * 1024),
  sinone('SC32M155C6', 32 * 1024),
  sinone('SC32M155G6', 32 * 1024),
  sinone('SC32M155C7', 64 * 1024),
  sinone('SC32L14TR8', 64 * 1024),

  // 11. Eastsoft ES (2)
  {
    id: 'ES8H0384FLLP',
    name: 'ES8H0384FLLP',
    family: 'EASTSOFT',
    vendor: 'Eastsoft',
    interfaceType: 'ES-Link SWD',
    flashBytes: 256 * 1024,
    programmers: ['ES', 'ES Pro'],
    desktopTool: 'esburnercli.exe',
    checksumAlgo: 'EASTSOFT_XML_4PART',
    supportMode: 'bridge-only',
    supportsProTiming: true,
    acceptedExtensions: ['.xml', '.meg'],
    notes: 'XML 4-part checksum (All/MCU/EE/Before Merger) + ProTiming (-M variant)',
  },
  {
    id: 'EWFS030',
    name: 'EWFS030',
    family: 'EASTSOFT',
    vendor: 'Eastsoft',
    interfaceType: 'ES-Link SWD',
    flashBytes: 64 * 1024,
    programmers: ['ES', 'ES Pro'],
    desktopTool: 'esburnercli.exe',
    checksumAlgo: 'EASTSOFT_XML_4PART',
    supportMode: 'bridge-only',
    acceptedExtensions: ['.xml', '.meg'],
    notes: '64KB XML 4-part checksum (Type_Flag=1, EE window 0xFC00–0xFD00)',
  },

  // 12. Linko & Synwit (3)
  {
    id: 'SWM221xB',
    name: 'SWM221xB',
    family: 'LINKO_SYNWIT',
    vendor: 'Synwit',
    interfaceType: 'SWD (J-Link)',
    flashBytes: 128 * 1024,
    programmers: ['J-Link'],
    desktopTool: 'JFlash.exe',
    checksumAlgo: 'CRC32_REFLECTED',
    supportMode: 'bridge-only',
    acceptedExtensions: ['.bin', '.hex', '.meg'],
    notes: 'Reflected CRC-32 (0xEDB88320) · Supports dual App + Res binary .MEG',
  },
  {
    id: 'LKS32MC07x',
    name: 'LKS32MC07x',
    family: 'LINKO_SYNWIT',
    vendor: 'Linko',
    interfaceType: 'SWD (J-Link / CMSIS-DAP)',
    flashBytes: 128 * 1024,
    programmers: ['J-Link', 'CMSIS-DAP'],
    desktopTool: 'JFlash.exe / openocd.exe',
    checksumAlgo: 'CRC32_LKS_WORD',
    supportMode: 'direct-probe-bridge',
    supportsUnprotect: true,
    acceptedExtensions: ['.bin', '.hex', '.meg'],
    notes: 'Word-wise MSB-first CRC-32 (0x04C11DB7) · LKS unlock register script',
  },
  {
    id: 'LKS32MC07x-InEE',
    name: 'LKS32MC07x-InEE',
    family: 'LINKO_SYNWIT',
    vendor: 'Linko',
    interfaceType: 'SWD (J-Link / CMSIS-DAP)',
    flashBytes: 128 * 1024,
    dataFlashBytes: 1024,
    programmers: ['J-Link', 'CMSIS-DAP'],
    desktopTool: 'JFlash.exe / openocd.exe',
    checksumAlgo: 'CRC32_LKS_WORD',
    supportMode: 'direct-probe-bridge',
    supportsUnprotect: true,
    acceptedExtensions: ['.bin', '.hex', '.meg'],
    notes: '128KB LKS CRC-32 + last 1KB InEE checksum verification',
  },
];

export function findChipByName(rawName: string): ChipSpec | undefined {
  const trimmed = rawName.trim();
  if (!trimmed) return undefined;
  const upper = trimmed.toUpperCase();
  const aliasTarget = LEGACY_CHIP_ALIASES[upper];
  const lookup = (aliasTarget ?? trimmed).toUpperCase();
  return (
    ALL_CHIPS.find((c) => c.name.toUpperCase() === lookup) ??
    ALL_CHIPS.find((c) => c.id.toUpperCase() === lookup)
  );
}

export function getFamilyMeta(family: ChipFamilyId): FamilyMeta {
  return CHIP_FAMILIES.find((f) => f.id === family) ?? CHIP_FAMILIES[0];
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(bytes % 1024 === 0 ? 0 : 1)} KB`;
  return `${bytes} B`;
}
