import type { AppLang } from './storage';

export interface Translations {
  appName: string;
  navQuickBurn: string;
  navWorkbench: string;
  navDecrypt: string;
  navMerger: string;
  navCompat: string;
  navRecords: string;
  decryptTitle: string;
  decryptSubtitle: string;
  quickTitle: string;
  quickSubtitle: string;
  openAdvanced: string;
  stepDetectTool: string;
  detectToolBtn: string;
  stepSelectIc: string;
  stepUploadFile: string;
  uploadPrompt: string;
  burnBtn: string;
  connectDevice: string;
  connected: string;
  disconnected: string;
  chipSelector: string;
  searchChips: string;
  allFamilies: string;
  firmwareLoader: string;
  dropFirmware: string;
  browseFile: string;
  desKey: string;
  decryptStatus: string;
  checksumSummary: string;
  compareReadback: string;
  burnAndVerify: string;
  readChip: string;
  eraseChip: string;
  readUid: string;
  unlockChip: string;
  proTiming: string;
  consoleTitle: string;
  hexInspector: string;
  clearLog: string;
  exportBin: string;
  installApp: string;
  offlineBanner: string;
  bridgeUrlLabel: string;
  connectWebUsb: string;
  connectWebSerial: string;
  connectBridge: string;
  disconnect: string;
  downloadBridgeScript: string;
  mecMergerTitle: string;
  megPackagerTitle: string;
  mergeNow: string;
  packageMeg: string;
  compatTitle: string;
  recordsTitle: string;
  quotaLedgerTitle: string;
  exportCsv: string;
  clearHistory: string;
  webConnect: string;
  darkTheme: string;
  lightTheme: string;
}

export const I18N: Record<AppLang, Translations> = {
  en: {
    appName: 'MES Burn',
    navQuickBurn: 'Quick Burn',
    navWorkbench: 'Advanced',
    navDecrypt: 'Decrypt',
    navMerger: 'Mecmerge',
    navCompat: 'Devices',
    navRecords: 'Records',
    decryptTitle: 'File Decryptor',
    decryptSubtitle: 'Decrypt .MEG / .MEC or any encrypted file (DES, 3DES, AES, XOR, Base64) offline and save as .HEX, .S19, .XML, .BIN, or .TXT.',
    quickTitle: 'Quick IC Burner',
    quickSubtitle: 'Detect OTG or PC USB tool, pick target IC, upload software file, then Read or Burn.',
    openAdvanced: 'Advanced Tools →',
    stepDetectTool: 'Detect Tool (USB-OTG / PC)',
    detectToolBtn: 'Detect USB Tool',
    stepSelectIc: 'Select Target IC',
    stepUploadFile: 'Upload Software File',
    uploadPrompt: 'Tap to upload firmware file',
    burnBtn: 'Burn',
    connectDevice: 'Connect Hardware',
    connected: 'Connected',
    disconnected: 'Not Connected',
    chipSelector: 'Target IC Selection',
    searchChips: 'Search 111 chips (e.g. 24C16, STM8S003F3, R5F100FL, TMS320)...',
    allFamilies: 'All 111',
    firmwareLoader: 'Firmware Package & Verification',
    dropFirmware: 'Tap or drop .MEG, .MEC, .HEX, .BIN, .S19, .XML',
    browseFile: 'Select Firmware File',
    desKey: 'DES Key (8-char)',
    decryptStatus: 'Package Metadata',
    checksumSummary: 'Calculated Checksums',
    compareReadback: 'Compare Readback File',
    burnAndVerify: 'Burn & Verify',
    readChip: 'Read',
    eraseChip: 'Erase',
    readUid: 'Read UID',
    unlockChip: 'Unlock (PIN)',
    proTiming: 'ProTiming (-M)',
    consoleTitle: 'Operation Console',
    hexInspector: 'Hex Inspector',
    clearLog: 'Clear',
    exportBin: 'Export .BIN',
    installApp: 'Install App',
    offlineBanner: 'Offline mode — Firmware decryption, checksums & Mecmerge work offline',
    bridgeUrlLabel: 'Windows PC Bridge WebSocket',
    connectWebUsb: 'WebUSB (OTG)',
    connectWebSerial: 'WebSerial',
    connectBridge: 'PC Bridge',
    disconnect: 'Disconnect',
    downloadBridgeScript: 'Download mesburn-bridge.mjs',
    mecMergerTitle: 'BIN2HEX / Mecmerge V1.1 (.MEG + .BIN → .MEC)',
    megPackagerTitle: 'Encrypted .MEG Packager',
    mergeNow: 'Merge & Download .MEC',
    packageMeg: 'Encrypt & Download .MEG',
    compatTitle: 'Phone, Web & Windows Bridge Compatibility',
    recordsTitle: 'Verification & Burn Records',
    quotaLedgerTitle: 'Encrypted Package Quota Ledger (mbc.bin)',
    exportCsv: 'Export CSV',
    clearHistory: 'Clear Log',
    webConnect: 'WebConnect',
    darkTheme: 'Dark theme',
    lightTheme: 'Light theme',
  },
  zh: {
    appName: 'MES Burn',
    navQuickBurn: '快速烧录',
    navWorkbench: '高级模式',
    navDecrypt: '文件解密',
    navMerger: '文件合成',
    navCompat: '设备兼容',
    navRecords: '烧录记录',
    decryptTitle: '通用文件解密工具',
    decryptSubtitle: '离线解密 .MEG / .MEC 或任意加密文件（支持 DES、3DES、AES、XOR、Base64），并保存为 .HEX / .S19 / .XML / .BIN / .TXT。',
    quickTitle: '快速 IC 烧录',
    quickSubtitle: 'OTG 或电脑 USB 检测烧录器、选择芯片、上传程序文件，一键读取或烧录。',
    openAdvanced: '高级工具 →',
    stepDetectTool: 'USB 烧录器检测 (OTG / 电脑)',
    detectToolBtn: '检测 USB 烧录器',
    stepSelectIc: '选择目标芯片',
    stepUploadFile: '上传程序软件文件',
    uploadPrompt: '点击上传固件文件',
    burnBtn: '烧录',
    connectDevice: '连接烧录器',
    connected: '已连接',
    disconnected: '未连接',
    chipSelector: '目标芯片选择',
    searchChips: '搜索111款芯片 (如 24C16, STM8S003F3, R5F100FL, TMS320)...',
    allFamilies: '全部 111',
    firmwareLoader: '固件包加载与校验',
    dropFirmware: '点击或拖拽 .MEG, .MEC, .HEX, .BIN, .S19, .XML 文件',
    browseFile: '选择固件文件',
    desKey: 'DES 密钥 (8位)',
    decryptStatus: '固件包信息',
    checksumSummary: '校验和汇总',
    compareReadback: '比对回读文件',
    burnAndVerify: '烧录并校验',
    readChip: '读取',
    eraseChip: '全片擦除',
    readUid: '读取 UID',
    unlockChip: '解除保护',
    proTiming: 'ProTiming (-M)',
    consoleTitle: '操作终端日志',
    hexInspector: '十六进制视图',
    clearLog: '清空',
    exportBin: '导出 .BIN',
    installApp: '安装到桌面',
    offlineBanner: '离线模式 — .MEG解密、校验和计算与 Mecmerge 合成均可离线运行',
    bridgeUrlLabel: 'Windows 桥接服务地址',
    connectWebUsb: 'WebUSB (OTG)',
    connectWebSerial: 'WebSerial',
    connectBridge: 'PC 桥接',
    disconnect: '断开连接',
    downloadBridgeScript: '下载 mesburn-bridge.mjs',
    mecMergerTitle: 'BIN2HEX / Mecmerge V1.1 (.MEG + .BIN → .MEC)',
    megPackagerTitle: '.MEG 加密固件打包',
    mergeNow: '合并并下载 .MEC',
    packageMeg: '加密并下载 .MEG',
    compatTitle: '手机 / 网页 / Windows 桥接兼容性矩阵',
    recordsTitle: '烧录与固件校验记录',
    quotaLedgerTitle: '加密固件烧录次数台账 (mbc.bin)',
    exportCsv: '导出 CSV',
    clearHistory: '清空记录',
    webConnect: '网页互联',
    darkTheme: '深色主题',
    lightTheme: '浅色主题',
  },
};
