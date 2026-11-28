import CryptoJS from 'crypto-js';
import { type ChipSpec, findChipByName } from '../data/chips';

export const DEFAULT_DES_KEY = '32310564';

const DOTNET_EPOCH_TICKS = 621355968000000000n;
const TICKS_PER_MS = 10000n;

export interface ParsedMegMetadata {
  isEncrypted: boolean;
  isLegacyV22: boolean;
  isMecMerged: boolean;
  createdTimestampMs: number | null;
  rawTicks: string | null;
  burnQuota: number | null;
  chipNameRaw: string | null;
  matchedChip: ChipSpec | null;
  expiryDays: number | null;
  daysRemaining: number | null;
  isExpired: boolean;
  expiringSoon: boolean;
  csmKeys: string[];
  packageKey: string;
  inEeBinName?: string;
  inEeBinBytes?: Uint8Array;
}

export interface ChecksumDetail {
  label: string;
  value: string;
  sublabel?: string;
}

export interface ParsedFirmware {
  fileName: string;
  extension: string;
  rawSize: number;
  binary: Uint8Array;
  baseAddress: number;
  hexText: string | null;
  xmlText: string | null;
  sha256: string;
  meg: ParsedMegMetadata | null;
  checksums: ChecksumDetail[];
  primaryChecksum: string;
  warnings: string[];
}

export interface MecMergeResult {
  outputFileName: string;
  mecContent: string;
  inEeSub16Hex: string;
  binChecksumHex: string;
  binSize: number;
  paddedSize: number;
  hexRecordCount: number;
}

export interface ReadbackDiffResult {
  matched: boolean;
  compareLength: number;
  mismatchCount: number;
  firstMismatches: Array<{ address: number; expected: number; actual: number }>;
  expectedSha256: string;
  actualSha256: string;
}

export function desDecryptLine(base64Cipher: string, keyStr: string = DEFAULT_DES_KEY): string {
  const key = CryptoJS.enc.Latin1.parse(keyStr.padEnd(8, '0').slice(0, 8));
  const decrypted = CryptoJS.DES.decrypt(base64Cipher.trim(), key, {
    iv: key,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  return decrypted.toString(CryptoJS.enc.Utf8);
}

export function desEncryptLine(plainText: string, keyStr: string = DEFAULT_DES_KEY): string {
  const key = CryptoJS.enc.Latin1.parse(keyStr.padEnd(8, '0').slice(0, 8));
  const encrypted = CryptoJS.DES.encrypt(plainText, key, {
    iv: key,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  return encrypted.toString();
}

export function dotnetTicksToMs(ticksStr: string): number | null {
  try {
    const cleaned = ticksStr.trim();
    if (!/^\d{15,20}$/.test(cleaned)) return null;
    const ticks = BigInt(cleaned);
    if (ticks < DOTNET_EPOCH_TICKS) return null;
    return Number((ticks - DOTNET_EPOCH_TICKS) / TICKS_PER_MS);
  } catch {
    return null;
  }
}

export function msToDotnetTicks(ms: number): string {
  return (BigInt(Math.floor(ms)) * TICKS_PER_MS + DOTNET_EPOCH_TICKS).toString();
}

export function parseIntelHex(hexText: string): {
  bytes: Uint8Array;
  baseAddress: number;
  addressMap: Map<number, number>;
} {
  const lines = hexText.split(/\r?\n/);
  const addressMap = new Map<number, number>();
  let upperLinear = 0;
  let upperSegment = 0;
  let minAddr = Infinity;
  let maxAddr = -1;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith(':') || line.length < 11) continue;
    const byteCount = parseInt(line.slice(1, 3), 16);
    const addr16 = parseInt(line.slice(3, 7), 16);
    const recType = parseInt(line.slice(7, 9), 16);
    if (Number.isNaN(byteCount) || Number.isNaN(addr16) || Number.isNaN(recType)) continue;

    if (recType === 0x00) {
      const base = upperLinear + upperSegment + addr16;
      for (let i = 0; i < byteCount; i++) {
        const b = parseInt(line.slice(9 + i * 2, 11 + i * 2), 16);
        if (!Number.isNaN(b)) {
          const fullAddr = base + i;
          addressMap.set(fullAddr, b);
          if (fullAddr < minAddr) minAddr = fullAddr;
          if (fullAddr > maxAddr) maxAddr = fullAddr;
        }
      }
    } else if (recType === 0x01) {
      break;
    } else if (recType === 0x02) {
      upperSegment = parseInt(line.slice(9, 13), 16) << 4;
      upperLinear = 0;
    } else if (recType === 0x04) {
      upperLinear = (parseInt(line.slice(9, 13), 16) << 16) >>> 0;
      upperSegment = 0;
    }
  }

  if (maxAddr < 0 || minAddr === Infinity) {
    return { bytes: new Uint8Array(0), baseAddress: 0, addressMap };
  }

  // Cap contiguous flat buffer to 2MB for sparse MCU address maps (e.g. RL78 Code + DataFlash at 0xF1000)
  const span = maxAddr - minAddr + 1;
  if (span > 2 * 1024 * 1024) {
    // Build compact sequential buffer up to first 512KB of code region
    const sorted = Array.from(addressMap.entries()).sort((a, b) => a[0] - b[0]);
    const codeEntries = sorted.filter(([addr]) => addr - sorted[0][0] < 512 * 1024);
    const base = codeEntries[0][0];
    const end = codeEntries[codeEntries.length - 1][0];
    const buf = new Uint8Array(end - base + 1);
    buf.fill(0xff);
    for (const [addr, val] of codeEntries) {
      buf[addr - base] = val;
    }
    return { bytes: buf, baseAddress: base, addressMap };
  }

  const bytes = new Uint8Array(span);
  bytes.fill(0xff);
  for (const [addr, val] of addressMap.entries()) {
    bytes[addr - minAddr] = val;
  }
  return { bytes, baseAddress: minAddr, addressMap };
}

export function parseMotorolaSrec(srecText: string): {
  bytes: Uint8Array;
  baseAddress: number;
} {
  const lines = srecText.split(/\r?\n/);
  const map = new Map<number, number>();
  let minAddr = Infinity;
  let maxAddr = -1;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line.startsWith('S') || line.length < 10) continue;
    const type = line[1];
    const addrBytes = type === '1' ? 2 : type === '2' ? 3 : type === '3' ? 4 : 0;
    if (addrBytes === 0) continue;
    const count = parseInt(line.slice(2, 4), 16);
    const addr = parseInt(line.slice(4, 4 + addrBytes * 2), 16);
    const dataLen = count - addrBytes - 1;
    const dataStart = 4 + addrBytes * 2;
    for (let i = 0; i < dataLen; i++) {
      const b = parseInt(line.slice(dataStart + i * 2, dataStart + i * 2 + 2), 16);
      if (!Number.isNaN(b)) {
        const a = addr + i;
        map.set(a, b);
        if (a < minAddr) minAddr = a;
        if (a > maxAddr) maxAddr = a;
      }
    }
  }

  if (maxAddr < 0 || minAddr === Infinity) {
    return { bytes: new Uint8Array(0), baseAddress: 0 };
  }
  const span = Math.min(maxAddr - minAddr + 1, 512 * 1024);
  const bytes = new Uint8Array(span);
  bytes.fill(0xff);
  for (const [a, v] of map.entries()) {
    if (a - minAddr < span) bytes[a - minAddr] = v;
  }
  return { bytes, baseAddress: minAddr };
}

export function crc16Ccitt(data: Uint8Array, offset = 0, length = data.length): number {
  let crc = 0xffff;
  const end = Math.min(data.length, offset + length);
  for (let i = offset; i < end; i++) {
    crc ^= (data[i] & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc & 0xffff;
}

export function crc32Reflected(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 1) !== 0) {
        crc = (crc >>> 1) ^ 0xedb88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Linko LKS32MC07x word-wise MSB-first CRC-32 (poly 0x04C11DB7) from MainForm.cs
export function crc32LksWord(data: Uint8Array, targetSize = 128 * 1024): number {
  const padded = new Uint8Array(targetSize);
  padded.fill(0xff);
  padded.set(data.subarray(0, Math.min(data.length, targetSize)));

  let crc = 0xffffffff;
  for (let i = 0; i + 3 < padded.length; i += 4) {
    const word =
      ((padded[i] & 0xff) |
        ((padded[i + 1] & 0xff) << 8) |
        ((padded[i + 2] & 0xff) << 16) |
        ((padded[i + 3] & 0xff) << 24)) >>>
      0;
    crc = (crc ^ word) >>> 0;
    for (let bit = 0; bit < 32; bit++) {
      if ((crc & 0x80000000) !== 0) {
        crc = (((crc << 1) >>> 0) ^ 0x04c11db7) >>> 0;
      } else {
        crc = (crc << 1) >>> 0;
      }
    }
  }
  return crc >>> 0;
}

export function sum16Byte(data: Uint8Array, padToLength?: number): number {
  let sum = 0;
  const len = padToLength ? Math.min(data.length, padToLength) : data.length;
  for (let i = 0; i < len; i++) {
    sum += data[i];
  }
  if (padToLength && data.length < padToLength) {
    sum += (padToLength - data.length) * 0xff;
  }
  return sum & 0xffff;
}

export function sum16WordLE(data: Uint8Array): number {
  let sum = 0;
  for (let i = 0; i + 1 < data.length; i += 2) {
    const word = data[i] | (data[i + 1] << 8);
    sum = (sum + word) & 0xffff;
  }
  if (data.length % 2 === 1) {
    sum = (sum + data[data.length - 1]) & 0xffff;
  }
  return sum & 0xffff;
}

export function renesasSub16(data: Uint8Array, padToLength?: number): number {
  const sum = sum16Byte(data, padToLength);
  return (65536 - (sum & 0xffff)) & 0xffff;
}

// Eastsoft XML 4-part checksum matching EsBurn.cs
export function computeEastsoftXmlChecksums(xmlText: string, typeFlag: 0 | 1): {
  all: number;
  mcu: number;
  ee: number;
  beforeMerger: number;
  configSum: number;
  chipTag: string;
} | null {
  const progMatch = xmlText.match(/<programData>([\s\S]*?)<\/programData>/);
  const optMatch = xmlText.match(/<optionString>([\s\S]*?)<\/optionString>/);
  const chipMatch = xmlText.match(/<chip>([\s\S]*?)<\/chip>/);
  if (!progMatch || !optMatch) return null;

  const { bytes: prog } = parseIntelHex(progMatch[1].trim());
  const cfg = optMatch[1].trim();
  const readHexByte = (idx: number) =>
    cfg.length >= idx + 2 ? parseInt(cfg.slice(idx, idx + 2), 16) || 0 : 0;

  const configSum =
    readHexByte(0) +
    readHexByte(2) +
    readHexByte(16) +
    readHexByte(18) +
    readHexByte(64) +
    readHexByte(66) +
    readHexByte(96) +
    readHexByte(98) +
    readHexByte(128) +
    readHexByte(130);

  const b1 = readHexByte(128);
  const b2 = readHexByte(130);
  const startAddr = (((b1 | b2) >> 1) & 0xff) * 4 * 512;

  let all = 0;
  let mcu = 0;
  let ee = 0;

  if (typeFlag === 0) {
    for (let i = 0; i < prog.length; i++) all += prog[i];
    for (let j = prog.length; j < 262144; j++) all += 255;

    if (prog.length < startAddr) {
      for (let k = 0; k < prog.length; k++) mcu += prog[k];
      for (let l = prog.length; l < startAddr; l++) mcu += 255;
      for (let m = 122879; m < 262144; m++) mcu += 255;
    } else if (prog.length >= 122880 && prog.length < 262144) {
      for (let n = 0; n < startAddr; n++) mcu += prog[n];
      for (let n = 122879; n < prog.length; n++) mcu += prog[n];
      for (let n = prog.length; n < 262144; n++) mcu += 255;
    } else {
      for (let n = 0; n < Math.min(startAddr, prog.length); n++) mcu += prog[n];
      for (let n = 122879; n < 262144; n++) mcu += 255;
    }

    if (prog.length > startAddr && prog.length <= 122880) {
      const lim = Math.min(122879, prog.length);
      for (let i = startAddr; i < lim; i++) ee += prog[i];
      if (prog.length - startAddr < 256) {
        for (let i = prog.length; i < 122879; i++) ee += 255;
      }
    } else {
      for (let i = startAddr; i < 122879; i++) ee += 255;
    }
  } else {
    const total = 65536;
    const eeStart = 64512;
    const eeEnd = 64768;
    for (let i = 0; i < Math.min(prog.length, total); i++) all += prog[i];
    for (let i = prog.length; i < total; i++) all += 255;

    for (let i = 0; i < Math.min(prog.length, eeStart); i++) mcu += prog[i];
    if (prog.length < eeStart) mcu += (eeStart - prog.length) * 255;
    for (let i = eeEnd; i < total; i++) {
      mcu += i < prog.length ? prog[i] : 255;
    }
    if (prog.length >= eeStart && prog.length <= eeStart + 2048) {
      mcu = mcu - 510 + configSum;
    }
    if (prog.length > eeStart && prog.length <= eeStart + 2048) {
      const lim = Math.min(prog.length, eeEnd);
      for (let i = eeStart; i < lim; i++) ee += prog[i];
      for (let i = lim; i < eeEnd; i++) ee += 255;
    } else {
      for (let i = eeStart; i < eeEnd; i++) ee += 255;
    }
  }

  const beforeMerger = mcu + 65280 + configSum;
  all += configSum;

  return {
    all: all >>> 0,
    mcu: mcu >>> 0,
    ee: ee >>> 0,
    beforeMerger: beforeMerger >>> 0,
    configSum,
    chipTag: chipMatch ? chipMatch[1].trim() : 'ES8H0384FLLP',
  };
}

export async function sha256Hex(data: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(data.byteLength);
    copy.set(data);
    const digest = await crypto.subtle.digest('SHA-256', copy.buffer);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase();
  }
  const wordArray = CryptoJS.lib.WordArray.create(data as unknown as number[]);
  return CryptoJS.SHA256(wordArray).toString(CryptoJS.enc.Hex).toUpperCase();
}

export function computeChipChecksums(
  chip: ChipSpec,
  binary: Uint8Array,
  addressMap?: Map<number, number>,
  xmlText?: string | null
): { list: ChecksumDetail[]; primary: string } {
  const list: ChecksumDetail[] = [];

  if (chip.checksumAlgo === 'EASTSOFT_XML_4PART' && xmlText) {
    const typeFlag: 0 | 1 = chip.name === 'EWFS030' ? 1 : 0;
    const es = computeEastsoftXmlChecksums(xmlText, typeFlag);
    if (es) {
      const allHex = `0x${(es.all & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
      list.push(
        { label: 'All Checksum', value: allHex, sublabel: `Full 0x${es.all.toString(16).toUpperCase()}` },
        { label: 'MCU Region', value: `0x${(es.mcu & 0xffff).toString(16).toUpperCase().padStart(4, '0')}` },
        { label: 'InEE Region', value: `0x${(es.ee & 0xffff).toString(16).toUpperCase().padStart(4, '0')}` },
        { label: 'Before Merger', value: `0x${(es.beforeMerger & 0xffff).toString(16).toUpperCase().padStart(4, '0')}` },
        { label: 'Config Sum', value: `0x${es.configSum.toString(16).toUpperCase().padStart(4, '0')}`, sublabel: es.chipTag }
      );
      return { list, primary: `All ${allHex}` };
    }
  }

  switch (chip.checksumAlgo) {
    case 'CRC16_CCITT': {
      let crc: number;
      if (chip.name === 'FS9236AS' && binary.length >= 128 + 748) {
        crc = crc16Ccitt(binary, 128, 748);
      } else {
        crc = crc16Ccitt(binary);
      }
      const hex = `0x${crc.toString(16).toUpperCase().padStart(4, '0')}`;
      list.push({ label: 'CRC-16/CCITT', value: hex, sublabel: 'Poly 0x1021 · Init 0xFFFF' });
      if (chip.family === 'BAT32G' && binary.length >= 1024) {
        const tail1k = binary.subarray(binary.length - 1024);
        const tail512 = binary.subarray(binary.length - 512);
        list.push({
          label: 'Tail 1KB InEE Sum',
          value: `0x${sum16Byte(tail1k).toString(16).toUpperCase().padStart(4, '0')}`,
          sublabel: `Last 512B: 0x${sum16Byte(tail512).toString(16).toUpperCase().padStart(4, '0')}`,
        });
      }
      return { list, primary: `CRC16 ${hex}` };
    }
    case 'CRC32_LKS_WORD': {
      const crc = crc32LksWord(binary, chip.flashBytes);
      const hex = `0x${crc.toString(16).toUpperCase().padStart(8, '0')}`;
      list.push({ label: 'LKS Word CRC-32', value: hex, sublabel: 'MSB 0x04C11DB7 · 128KB padded' });
      if (chip.name.includes('InEE') && binary.length >= 1024) {
        const inEe = binary.subarray(binary.length - 1024);
        const inEeSum = sum16Byte(inEe);
        list.push({
          label: 'InEE (Last 1KB)',
          value: `0x${inEeSum.toString(16).toUpperCase().padStart(4, '0')}`,
        });
      }
      return { list, primary: `LKS-CRC32 ${hex}` };
    }
    case 'CRC32_REFLECTED': {
      const crc = crc32Reflected(binary);
      const hex = `0x${crc.toString(16).toUpperCase().padStart(8, '0')}`;
      list.push({ label: 'J-Link CRC-32', value: hex, sublabel: 'Reflected 0xEDB88320' });
      return { list, primary: `CRC32 ${hex}` };
    }
    case 'SUM16_WORD': {
      const wSum = sum16WordLE(binary);
      const hex = `0x${wSum.toString(16).toUpperCase().padStart(4, '0')}`;
      list.push({ label: 'TI DSP 16-bit Word Sum', value: hex, sublabel: `${Math.ceil(binary.length / 2)} words` });
      return { list, primary: `WORD16 ${hex}` };
    }
    case 'RENESAS_RL78_SUB16': {
      const codeSum = sum16Byte(binary);
      const sub16 = renesasSub16(binary);
      const codeHex = `0x${sub16.toString(16).toUpperCase().padStart(4, '0')}`;
      list.push({
        label: 'CodeFlash SUB16',
        value: codeHex,
        sublabel: `ADD16: 0x${codeSum.toString(16).toUpperCase().padStart(4, '0')}`,
      });
      if (addressMap && addressMap.size > 0) {
        let dfSum = 0;
        let dfCount = 0;
        for (const [addr, val] of addressMap.entries()) {
          if (addr >= 0x0f1000 && addr <= 0x0f2fff) {
            dfSum += val;
            dfCount++;
          }
        }
        if (dfCount > 0) {
          const padLen = Math.max(dfCount, chip.dataFlashBytes ?? 4096);
          const paddedSum = dfSum + (padLen - dfCount) * 0xff;
          const dfSub = (65536 - (paddedSum & 0xffff)) & 0xffff;
          list.push({
            label: 'DataFlash / InEE SUB16',
            value: `0x${dfSub.toString(16).toUpperCase().padStart(4, '0')}`,
            sublabel: `${dfCount} bytes @ 0x0F1000`,
          });
        }
      }
      return { list, primary: `SUB16 ${codeHex}` };
    }
    case 'RENESAS_RX_ADD32': {
      let add32 = 0;
      for (let i = 0; i < binary.length; i++) add32 = (add32 + binary[i]) >>> 0;
      const hex = `0x${add32.toString(16).toUpperCase().padStart(8, '0')}`;
      list.push({ label: 'CodeFlash ADD32', value: hex });
      if (addressMap && addressMap.size > 0) {
        let dfAdd = 0;
        let dfCount = 0;
        for (const [addr, val] of addressMap.entries()) {
          if (addr >= 0x00100000 && addr <= 0x00107fff) {
            dfAdd = (dfAdd + val) >>> 0;
            dfCount++;
          }
        }
        if (dfCount > 0) {
          list.push({
            label: 'DataFlash ADD32',
            value: `0x${dfAdd.toString(16).toUpperCase().padStart(8, '0')}`,
            sublabel: `${dfCount} bytes @ 0x00100000`,
          });
        }
      }
      return { list, primary: `ADD32 ${hex}` };
    }
    case 'SUM16_BYTE':
    default: {
      const targetLen = chip.name === '24C12' ? 1536 : undefined;
      const sum = sum16Byte(binary, targetLen);
      const hex = `0x${sum.toString(16).toUpperCase().padStart(4, '0')}`;
      list.push({
        label: '16-bit Byte Sum',
        value: hex,
        sublabel: `${targetLen ?? binary.length} bytes`,
      });
      return { list, primary: `SUM16 ${hex}` };
    }
  }
}

export async function parseFirmwareFile(
  file: File,
  selectedChip: ChipSpec,
  desKey: string = DEFAULT_DES_KEY
): Promise<ParsedFirmware> {
  const ext = ('.' + (file.name.split('.').pop() ?? '')).toLowerCase();
  const warnings: string[] = [];
  const rawBuffer = new Uint8Array(await file.arrayBuffer());

  let binary: Uint8Array = rawBuffer;
  let baseAddress = 0;
  let hexText: string | null = null;
  let xmlText: string | null = null;
  let addressMap: Map<number, number> | undefined;
  let meg: ParsedMegMetadata | null = null;

  if (ext === '.meg' || ext === '.mec') {
    const text = new TextDecoder('utf-8').decode(rawBuffer);
    const encLines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    const decryptedLines: string[] = [];
    let failedLines = 0;
    for (const line of encLines) {
      try {
        const dec = desDecryptLine(line, desKey);
        if (dec.length === 0 && line.length > 0) {
          failedLines++;
        } else {
          decryptedLines.push(dec);
        }
      } catch {
        failedLines++;
      }
    }

    if (decryptedLines.length < 4) {
      throw new Error(
        `Failed to decrypt ${file.name} with key "${desKey}" (${failedLines} invalid DES lines).`
      );
    }
    if (failedLines > 0) {
      warnings.push(`${failedLines} line(s) skipped during DES-CBC decryption.`);
    }

    const rawTicks = decryptedLines[0] ?? null;
    const createdTimestampMs = rawTicks ? dotnetTicksToMs(rawTicks) : null;
    const burnQuota = /^\d+$/.test((decryptedLines[1] ?? '').trim())
      ? parseInt(decryptedLines[1].trim(), 10)
      : null;
    const chipNameRaw = (decryptedLines[2] ?? '').trim() || null;
    const matchedChip = chipNameRaw ? findChipByName(chipNameRaw) ?? null : null;

    // Detect legacy V2.2 format where line 4 starts with Intel HEX `:10`
    const isLegacyV22 = (decryptedLines[4] ?? '').trim().startsWith(':10');
    let expiryDays: number | null = null;
    let csmKeys: string[] = [];
    let payloadStartIdx = 8;

    if (isLegacyV22) {
      payloadStartIdx = 3;
      expiryDays = 36000;
    } else {
      const expRaw = (decryptedLines[3] ?? '').trim();
      expiryDays = /^\d+$/.test(expRaw) ? parseInt(expRaw, 10) : null;
      csmKeys = [
        decryptedLines[4] ?? '',
        decryptedLines[5] ?? '',
        decryptedLines[6] ?? '',
        decryptedLines[7] ?? '',
      ]
        .map((k) => k.trim())
        .filter((k) => k.length > 0 && !k.startsWith(':'));
      payloadStartIdx = 8;
    }

    let daysRemaining: number | null = null;
    let isExpired = false;
    let expiringSoon = false;
    if (createdTimestampMs !== null && expiryDays !== null && expiryDays < 36000) {
      const elapsedDays = (Date.now() - createdTimestampMs) / (1000 * 60 * 60 * 24);
      daysRemaining = Math.ceil(expiryDays - elapsedDays);
      isExpired = daysRemaining <= 0;
      expiringSoon = daysRemaining > 0 && daysRemaining <= 3;
    }

    const payloadLines = decryptedLines.slice(payloadStartIdx);
    const isMecMerged =
      ext === '.mec' || payloadLines.some((l) => l.includes('InEE_BinFileName_Star'));

    let inEeBinName: string | undefined;
    let inEeBinBytes: Uint8Array | undefined;
    const hexOnlyLines: string[] = [];
    let insideBinBlock = false;
    const binHexChunks: string[] = [];

    for (let i = 0; i < payloadLines.length; i++) {
      const line = payloadLines[i].trim();
      if (line === 'InEE_BinFileName_Star') {
        insideBinBlock = true;
        if (i + 1 < payloadLines.length) {
          inEeBinName = payloadLines[i + 1].trim();
          i++;
        }
        continue;
      }
      if (line === 'InEE_BinFileName_End') {
        insideBinBlock = false;
        continue;
      }
      if (line === 'InEE_HexFileName_Star') {
        continue;
      }
      if (insideBinBlock) {
        binHexChunks.push(line.replace(/\s+/g, ''));
      } else {
        hexOnlyLines.push(line);
      }
    }

    if (binHexChunks.length > 0) {
      const allHex = binHexChunks.join('');
      const out = new Uint8Array(Math.floor(allHex.length / 2));
      for (let i = 0; i < out.length; i++) {
        out[i] = parseInt(allHex.slice(i * 2, i * 2 + 2), 16) || 0;
      }
      inEeBinBytes = out;
    }

    const joinedPayload = hexOnlyLines.join('\n');
    if (joinedPayload.includes('<programData>') || joinedPayload.trimStart().startsWith('<?xml')) {
      xmlText = joinedPayload;
      const progMatch = joinedPayload.match(/<programData>([\s\S]*?)<\/programData>/);
      if (progMatch) {
        const parsed = parseIntelHex(progMatch[1]);
        binary = parsed.bytes;
        baseAddress = parsed.baseAddress;
        addressMap = parsed.addressMap;
      }
    } else if (hexOnlyLines.some((l) => l.startsWith(':'))) {
      hexText = joinedPayload;
      const parsed = parseIntelHex(joinedPayload);
      binary = parsed.bytes;
      baseAddress = parsed.baseAddress;
      addressMap = parsed.addressMap;
    } else if (hexOnlyLines.some((l) => /^S[0-9]/.test(l))) {
      hexText = joinedPayload;
      const parsed = parseMotorolaSrec(joinedPayload);
      binary = parsed.bytes;
      baseAddress = parsed.baseAddress;
    } else {
      // Base64 binary payload (used by BIN-based MCUs like SWM221 / LKS32 / BAT32G / EEPROM)
      const b64 = hexOnlyLines.join('');
      try {
        const decodedStr = atob(b64);
        const bytes = new Uint8Array(decodedStr.length);
        for (let i = 0; i < decodedStr.length; i++) {
          bytes[i] = decodedStr.charCodeAt(i);
        }
        binary = bytes;
      } catch {
        binary = new TextEncoder().encode(joinedPayload);
      }
    }

    meg = {
      isEncrypted: true,
      isLegacyV22,
      isMecMerged,
      createdTimestampMs,
      rawTicks,
      burnQuota,
      chipNameRaw,
      matchedChip,
      expiryDays,
      daysRemaining,
      isExpired,
      expiringSoon,
      csmKeys,
      packageKey: `${rawTicks ?? 'NOTICKS'}_${chipNameRaw ?? selectedChip.name}`,
      inEeBinName,
      inEeBinBytes,
    };

    if (matchedChip && matchedChip.id !== selectedChip.id) {
      warnings.push(
        `Package header specifies ${matchedChip.name}${chipNameRaw && chipNameRaw !== matchedChip.name ? ` (alias of ${chipNameRaw})` : ''}.`
      );
    }
    if (isExpired) {
      warnings.push('Firmware package has expired based on its embedded validity window.');
    } else if (expiringSoon && daysRemaining !== null) {
      warnings.push(`Firmware package expires in ${daysRemaining} day(s).`);
    }
  } else if (ext === '.hex') {
    hexText = new TextDecoder('utf-8').decode(rawBuffer);
    const parsed = parseIntelHex(hexText);
    binary = parsed.bytes;
    baseAddress = parsed.baseAddress;
    addressMap = parsed.addressMap;
  } else if (ext === '.s19' || ext === '.mot' || ext === '.srec') {
    hexText = new TextDecoder('utf-8').decode(rawBuffer);
    const parsed = parseMotorolaSrec(hexText);
    binary = parsed.bytes;
    baseAddress = parsed.baseAddress;
  } else if (ext === '.xml') {
    xmlText = new TextDecoder('utf-8').decode(rawBuffer);
    const progMatch = xmlText.match(/<programData>([\s\S]*?)<\/programData>/);
    if (progMatch) {
      const parsed = parseIntelHex(progMatch[1]);
      binary = parsed.bytes;
      baseAddress = parsed.baseAddress;
      addressMap = parsed.addressMap;
    }
  } else {
    // Raw .bin / .out / .prj
    binary = rawBuffer;
  }

  const effectiveChip = meg?.matchedChip ?? selectedChip;
  const sha256 = await sha256Hex(binary);
  const { list: checksums, primary: primaryChecksum } = computeChipChecksums(
    effectiveChip,
    binary,
    addressMap,
    xmlText
  );

  return {
    fileName: file.name,
    extension: ext,
    rawSize: rawBuffer.length,
    binary,
    baseAddress,
    hexText,
    xmlText,
    sha256,
    meg,
    checksums,
    primaryChecksum,
    warnings,
  };
}

// Exact BIN2HEX / Mecmerge V1.1 implementation from BIN2HEX/Form1.cs
export function mergeMegAndBinToMec(params: {
  megContent: string;
  megFileName: string;
  binData: Uint8Array;
  binFileName: string;
  desKey?: string;
}): MecMergeResult {
  const key = params.desKey || DEFAULT_DES_KEY;
  const megLines = params.megContent
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // Decrypt all .MEG lines and strip trailing Intel HEX EOF `:00000001FF`
  const decryptedMeg: string[] = [];
  for (const line of megLines) {
    const dec = desDecryptLine(line, key);
    if (dec.trim().toUpperCase() === ':00000001FF') {
      continue;
    }
    decryptedMeg.push(dec);
  }

  if (decryptedMeg.length < 4) {
    throw new Error('Invalid .MEG file or wrong DES key.');
  }

  // Raw BIN checksum (16-bit sum of original BIN bytes)
  const binSum16 = sum16Byte(params.binData);
  const binChecksumHex = binSum16.toString(16).toUpperCase().padStart(4, '0');

  // Pad BIN to 4096 bytes with 0xFF (0x1000..0x1FFF @ Extended Linear Address 0x000F)
  const PADDED_LEN = 4096;
  const padded = new Uint8Array(PADDED_LEN);
  padded.fill(0xff);
  padded.set(params.binData.subarray(0, Math.min(params.binData.length, PADDED_LEN)));

  const sub16 = renesasSub16(padded);
  const inEeSub16Hex = sub16.toString(16).toUpperCase().padStart(4, '0');

  // 1. InEE BIN metadata & 16-byte uppercase hex dump block
  const binBaseName = params.binFileName.replace(/\.[^.]+$/, '');
  const mergedPlainLines: string[] = [...decryptedMeg];
  mergedPlainLines.push('InEE_BinFileName_Star');
  mergedPlainLines.push(binBaseName);

  for (let offset = 0; offset < params.binData.length; offset += 16) {
    const end = Math.min(offset + 16, params.binData.length);
    let hexRow = '';
    for (let i = offset; i < end; i++) {
      hexRow += params.binData[i].toString(16).toUpperCase().padStart(2, '0');
    }
    mergedPlainLines.push(hexRow);
  }
  mergedPlainLines.push('InEE_BinFileName_End');

  // 2. InEE Intel HEX block: Ext Linear Addr 0x000F -> 0x1000..0x1FFF in 32-byte records
  mergedPlainLines.push('InEE_HexFileName_Star');
  mergedPlainLines.push(':02000004000FF5');

  let hexRecordCount = 0;
  for (let offset = 0; offset < PADDED_LEN; offset += 32) {
    const addr = 0x1000 + offset;
    const len = 32;
    const addrHi = (addr >> 8) & 0xff;
    const addrLo = addr & 0xff;
    let recSum = len + addrHi + addrLo + 0x00;
    let dataHex = '';
    for (let i = 0; i < len; i++) {
      const b = padded[offset + i];
      recSum += b;
      dataHex += b.toString(16).toUpperCase().padStart(2, '0');
    }
    const cksum = (-recSum) & 0xff;
    const line = `:${len.toString(16).toUpperCase().padStart(2, '0')}${addr
      .toString(16)
      .toUpperCase()
      .padStart(4, '0')}00${dataHex}${cksum.toString(16).toUpperCase().padStart(2, '0')}`;
    mergedPlainLines.push(line);
    hexRecordCount++;
  }
  mergedPlainLines.push(':00000001FF');

  // Re-encrypt line-by-line with DES-CBC
  const encryptedLines = mergedPlainLines.map((line) => desEncryptLine(line, key));
  const megBaseName = params.megFileName.replace(/\.[^.]+$/, '');
  const outputFileName = `${megBaseName}_InEE-0x${inEeSub16Hex}_BinCksum-0x${binChecksumHex}.mec`;

  return {
    outputFileName,
    mecContent: encryptedLines.join('\r\n') + '\r\n',
    inEeSub16Hex,
    binChecksumHex,
    binSize: params.binData.length,
    paddedSize: PADDED_LEN,
    hexRecordCount,
  };
}

// Create a brand new encrypted .MEG package matching MES Burn V2.6 DESEncypt format
export function buildEncryptedMegPackage(params: {
  chipName: string;
  burnQuota: number;
  expiryDays: number;
  csmKeys: [string, string, string, string];
  payloadTextOrBin: string | Uint8Array;
  desKey?: string;
}): string {
  const key = params.desKey || DEFAULT_DES_KEY;
  const plainLines: string[] = [
    msToDotnetTicks(Date.now()),
    String(Math.max(1, Math.floor(params.burnQuota))),
    params.chipName,
    String(Math.max(1, Math.floor(params.expiryDays))),
    params.csmKeys[0] || 'AB38',
    params.csmKeys[1] || 'E9D3',
    params.csmKeys[2] || 'D8FF',
    params.csmKeys[3] || 'EBEE',
  ];

  if (typeof params.payloadTextOrBin === 'string') {
    const lines = params.payloadTextOrBin
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    plainLines.push(...lines);
  } else {
    let binStr = '';
    for (let i = 0; i < params.payloadTextOrBin.length; i++) {
      binStr += String.fromCharCode(params.payloadTextOrBin[i]);
    }
    const b64 = btoa(binStr);
    // Split into 76-char lines for line-by-line DES compatibility
    for (let i = 0; i < b64.length; i += 76) {
      plainLines.push(b64.slice(i, i + 76));
    }
  }

  return plainLines.map((l) => desEncryptLine(l, key)).join('\r\n') + '\r\n';
}

export async function compareReadbackBytes(
  expected: Uint8Array,
  actual: Uint8Array
): Promise<ReadbackDiffResult> {
  const compareLength = Math.min(expected.length, actual.length);
  let mismatchCount = Math.abs(expected.length - actual.length);
  const firstMismatches: Array<{ address: number; expected: number; actual: number }> = [];

  for (let i = 0; i < compareLength; i++) {
    if (expected[i] !== actual[i]) {
      mismatchCount++;
      if (firstMismatches.length < 16) {
        firstMismatches.push({ address: i, expected: expected[i], actual: actual[i] });
      }
    }
  }

  const [expectedSha256, actualSha256] = await Promise.all([
    sha256Hex(expected),
    sha256Hex(actual),
  ]);

  return {
    matched: mismatchCount === 0,
    compareLength,
    mismatchCount,
    firstMismatches,
    expectedSha256,
    actualSha256,
  };
}

export function formatHexDump(
  data: Uint8Array,
  baseAddress = 0,
  startOffset = 0,
  maxBytes = 512
): Array<{ addr: string; hex: string; ascii: string }> {
  const rows: Array<{ addr: string; hex: string; ascii: string }> = [];
  const end = Math.min(data.length, startOffset + maxBytes);
  for (let i = startOffset; i < end; i += 16) {
    const addr = (baseAddress + i).toString(16).toUpperCase().padStart(8, '0');
    const slice = data.subarray(i, Math.min(i + 16, end));
    const hexParts: string[] = [];
    let ascii = '';
    for (let j = 0; j < 16; j++) {
      if (j < slice.length) {
        const b = slice[j];
        hexParts.push(b.toString(16).toUpperCase().padStart(2, '0'));
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        hexParts.push('  ');
        ascii += ' ';
      }
    }
    rows.push({
      addr,
      hex: `${hexParts.slice(0, 8).join(' ')}  ${hexParts.slice(8).join(' ')}`,
      ascii,
    });
  }
  return rows;
}

export interface DecryptedFileResult {
  fileName: string;
  baseName: string;
  desKey: string;
  totalLines: number;
  decryptedLines: string[];
  failedLines: number;
  payloadFormat: 'HEX' | 'S19' | 'XML' | 'BIN' | 'TEXT';
  payloadExtension: '.hex' | '.s19' | '.xml' | '.bin' | '.txt';
  payloadText: string | null;
  fullDecryptedText: string;
  binary: Uint8Array;
  baseAddress: number;
  sha256: string;
  parsed: ParsedFirmware | null;
}

export async function decryptEncryptedFile(
  file: File,
  fallbackChip: ChipSpec,
  desKey: string = DEFAULT_DES_KEY
): Promise<DecryptedFileResult> {
  const rawBuffer = new Uint8Array(await file.arrayBuffer());
  const rawText = new TextDecoder('utf-8').decode(rawBuffer);
  const encLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (encLines.length === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  const decryptedLines: string[] = [];
  let failedLines = 0;
  for (const line of encLines) {
    try {
      const dec = desDecryptLine(line, desKey);
      if (dec.length === 0 && line.length > 0) {
        failedLines++;
      } else {
        decryptedLines.push(dec);
      }
    } catch {
      failedLines++;
    }
  }

  if (decryptedLines.length === 0) {
    throw new Error(
      `Could not decrypt "${file.name}" with DES key "${desKey}". Verify the 8-character DES key or file format.`
    );
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'decrypted_firmware';
  const ext = ('.' + (file.name.split('.').pop() ?? '')).toLowerCase();

  // Try full MES Burn .MEG/.MEC package parsing when structure matches (4+ lines)
  let parsed: ParsedFirmware | null = null;
  if (decryptedLines.length >= 4) {
    try {
      const virtualFile =
        ext === '.meg' || ext === '.mec'
          ? file
          : new File([rawBuffer], `${baseName}.meg`, { type: 'text/plain' });
      parsed = await parseFirmwareFile(virtualFile, fallbackChip, desKey);
    } catch {
      parsed = null;
    }
  }

  const fullDecryptedText = decryptedLines.join('\n');
  let payloadText: string | null = null;
  let payloadFormat: DecryptedFileResult['payloadFormat'] = 'TEXT';
  let payloadExtension: DecryptedFileResult['payloadExtension'] = '.txt';
  let binary: Uint8Array = new Uint8Array(0);
  let baseAddress = 0;

  if (parsed?.xmlText) {
    payloadText = parsed.xmlText;
    payloadFormat = 'XML';
    payloadExtension = '.xml';
    binary = parsed.binary;
    baseAddress = parsed.baseAddress;
  } else if (parsed?.hexText) {
    payloadText = parsed.hexText;
    const isS19 = parsed.hexText.split(/\r?\n/).some((l) => /^S[0-9]/.test(l.trim()));
    payloadFormat = isS19 ? 'S19' : 'HEX';
    payloadExtension = isS19 ? '.s19' : '.hex';
    binary = parsed.binary;
    baseAddress = parsed.baseAddress;
  } else if (parsed && parsed.binary.length > 0) {
    payloadFormat = 'BIN';
    payloadExtension = '.bin';
    binary = parsed.binary;
    baseAddress = parsed.baseAddress;
  } else {
    payloadText = fullDecryptedText;
    const hasIntelHex = decryptedLines.some((l) => l.trim().startsWith(':'));
    const hasSrec = decryptedLines.some((l) => /^S[0-9]/.test(l.trim()));
    const hasXml = fullDecryptedText.includes('<programData>') || fullDecryptedText.trimStart().startsWith('<?xml');
    if (hasXml) {
      payloadFormat = 'XML';
      payloadExtension = '.xml';
    } else if (hasIntelHex) {
      payloadFormat = 'HEX';
      payloadExtension = '.hex';
      const hexRes = parseIntelHex(fullDecryptedText);
      binary = hexRes.bytes.length > 0 ? hexRes.bytes : new TextEncoder().encode(fullDecryptedText);
      baseAddress = hexRes.baseAddress;
    } else if (hasSrec) {
      payloadFormat = 'S19';
      payloadExtension = '.s19';
      const srecRes = parseMotorolaSrec(fullDecryptedText);
      binary = srecRes.bytes.length > 0 ? srecRes.bytes : new TextEncoder().encode(fullDecryptedText);
      baseAddress = srecRes.baseAddress;
    } else {
      payloadFormat = 'TEXT';
      payloadExtension = '.txt';
      binary = new TextEncoder().encode(fullDecryptedText);
    }
    // Ensure binary is assigned for XML branch
    if (hasXml) {
      const progMatch = fullDecryptedText.match(/<programData>([\s\S]*?)<\/programData>/);
      if (progMatch) {
        const hexRes = parseIntelHex(progMatch[1]);
        binary = hexRes.bytes;
        baseAddress = hexRes.baseAddress;
      } else {
        binary = new TextEncoder().encode(fullDecryptedText);
      }
    }
  }

  const sha256 = parsed?.sha256 ?? (await sha256Hex(binary));

  return {
    fileName: file.name,
    baseName,
    desKey,
    totalLines: encLines.length,
    decryptedLines,
    failedLines,
    payloadFormat,
    payloadExtension,
    payloadText,
    fullDecryptedText,
    binary,
    baseAddress,
    sha256,
    parsed,
  };
}

export type DecryptAlgorithm =
  | 'MES_DES_LINES'
  | 'AES_CBC'
  | 'AES_ECB'
  | 'DES_CBC_RAW'
  | 'TRIPLE_DES_CBC'
  | 'XOR_KEY'
  | 'BASE64_DECODE';

export type DecryptKeyFormat = 'utf8' | 'hex' | 'passphrase';
export type DecryptPadding = 'pkcs7' | 'nopadding' | 'zeropadding';

export interface DecryptAnyOptions {
  algorithm: DecryptAlgorithm;
  key: string;
  keyFormat: DecryptKeyFormat;
  iv?: string;
  padding?: DecryptPadding;
  inputIsBase64?: 'auto' | 'raw' | 'base64';
  fallbackChip: ChipSpec;
}

function uint8ToWordArray(u8: Uint8Array): CryptoJS.lib.WordArray {
  const words: number[] = [];
  for (let i = 0; i < u8.length; i += 4) {
    words.push(
      ((u8[i] ?? 0) << 24) |
        ((u8[i + 1] ?? 0) << 16) |
        ((u8[i + 2] ?? 0) << 8) |
        (u8[i + 3] ?? 0)
    );
  }
  return CryptoJS.lib.WordArray.create(words, u8.length);
}

function wordArrayToUint8(wa: CryptoJS.lib.WordArray): Uint8Array {
  const len = Math.max(0, wa.sigBytes);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = (wa.words[i >>> 2] >>> (24 - (i % 4) * 8)) & 0xff;
  }
  return out;
}

function parseKeyBytes(input: string, format: DecryptKeyFormat): Uint8Array {
  const trimmed = input.trim();
  if (format === 'hex') {
    const clean = trimmed.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
    if (clean.length === 0 || clean.length % 2 !== 0) {
      throw new Error('Hex key must contain an even number of hex characters (e.g. 01 23 45 67).');
    }
    const bytes = new Uint8Array(clean.length / 2);
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return bytes;
  }
  return new TextEncoder().encode(input);
}

function looksLikeBase64Text(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return null;
  let printable = true;
  for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
    const b = bytes[i];
    const ok =
      (b >= 0x41 && b <= 0x5a) ||
      (b >= 0x61 && b <= 0x7a) ||
      (b >= 0x30 && b <= 0x39) ||
      b === 0x2b ||
      b === 0x2f ||
      b === 0x3d ||
      b === 0x0a ||
      b === 0x0d ||
      b === 0x20 ||
      b === 0x09;
    if (!ok) {
      printable = false;
      break;
    }
  }
  if (!printable) return null;
  const cleaned = new TextDecoder('ascii').decode(bytes).replace(/\s+/g, '');
  if (cleaned.length >= 4 && cleaned.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

function isLikelyUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.length === 0) return false;
  const sampleLen = Math.min(bytes.length, 2048);
  let nonPrintable = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = bytes[i];
    if (b === 0) return false;
    if (b < 0x09 || (b > 0x0d && b < 0x20)) {
      nonPrintable++;
    }
  }
  return nonPrintable / sampleLen < 0.03;
}

function getCryptoPadding(pad?: DecryptPadding) {
  if (pad === 'nopadding') return CryptoJS.pad.NoPadding;
  if (pad === 'zeropadding') return CryptoJS.pad.ZeroPadding;
  return CryptoJS.pad.Pkcs7;
}

export async function decryptAnyFile(
  file: File,
  options: DecryptAnyOptions
): Promise<DecryptedFileResult> {
  if (options.algorithm === 'MES_DES_LINES') {
    return decryptEncryptedFile(file, options.fallbackChip, options.key || DEFAULT_DES_KEY);
  }

  const rawBuffer = new Uint8Array(await file.arrayBuffer());
  if (rawBuffer.length === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'decrypted_file';
  let outputBytes: Uint8Array;

  if (options.algorithm === 'BASE64_DECODE') {
    const b64 = new TextDecoder('utf-8').decode(rawBuffer).replace(/\s+/g, '');
    try {
      const binStr = atob(b64);
      outputBytes = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) outputBytes[i] = binStr.charCodeAt(i);
    } catch {
      throw new Error('File content is not valid Base64.');
    }
  } else if (options.algorithm === 'XOR_KEY') {
    if (!options.key) {
      throw new Error('Enter an XOR key (hex bytes or text) to decrypt.');
    }
    const keyBytes = parseKeyBytes(options.key, options.keyFormat === 'hex' ? 'hex' : 'utf8');
    if (keyBytes.length === 0) {
      throw new Error('XOR key cannot be empty.');
    }
    outputBytes = new Uint8Array(rawBuffer.length);
    for (let i = 0; i < rawBuffer.length; i++) {
      outputBytes[i] = rawBuffer[i] ^ keyBytes[i % keyBytes.length];
    }
  } else {
    // Symmetric block ciphers via CryptoJS (AES-CBC, AES-ECB, DES-CBC, 3DES-CBC)
    if (!options.key) {
      throw new Error('Enter a decryption key or passphrase.');
    }

    const detectedB64 =
      options.inputIsBase64 === 'raw'
        ? null
        : options.inputIsBase64 === 'base64'
          ? new TextDecoder('utf-8').decode(rawBuffer).replace(/\s+/g, '')
          : looksLikeBase64Text(rawBuffer);

    const cipherInput = detectedB64
      ? detectedB64
      : CryptoJS.lib.CipherParams.create({ ciphertext: uint8ToWordArray(rawBuffer) });

    const padObj = getCryptoPadding(options.padding);
    const cipherEngine =
      options.algorithm === 'AES_CBC' || options.algorithm === 'AES_ECB'
        ? CryptoJS.AES
        : options.algorithm === 'TRIPLE_DES_CBC'
          ? CryptoJS.TripleDES
          : CryptoJS.DES;

    let decryptedWords: CryptoJS.lib.WordArray;

    if (options.keyFormat === 'passphrase') {
      // OpenSSL-compatible salted passphrase decryption (works on CryptoJS / OpenSSL `Salted__` files)
      const passInput =
        detectedB64 ??
        CryptoJS.enc.Base64.stringify(uint8ToWordArray(rawBuffer));
      decryptedWords = cipherEngine.decrypt(passInput, options.key, {
        mode: options.algorithm === 'AES_ECB' ? CryptoJS.mode.ECB : CryptoJS.mode.CBC,
        padding: padObj,
      });
    } else {
      const rawKeyBytes = parseKeyBytes(options.key, options.keyFormat);
      const keyWa = uint8ToWordArray(rawKeyBytes);
      const ivSize = options.algorithm === 'AES_CBC' || options.algorithm === 'AES_ECB' ? 16 : 8;
      let ivWa: CryptoJS.lib.WordArray;
      if (options.iv && options.iv.trim().length > 0) {
        const ivBytes = parseKeyBytes(options.iv, options.keyFormat);
        const fixedIv = new Uint8Array(ivSize);
        fixedIv.set(ivBytes.subarray(0, ivSize));
        ivWa = uint8ToWordArray(fixedIv);
      } else if (options.algorithm === 'DES_CBC_RAW') {
        const fixedIv = new Uint8Array(8);
        fixedIv.set(rawKeyBytes.subarray(0, 8));
        ivWa = uint8ToWordArray(fixedIv);
      } else {
        ivWa = uint8ToWordArray(new Uint8Array(ivSize));
      }

      decryptedWords = cipherEngine.decrypt(cipherInput, keyWa, {
        iv: ivWa,
        mode: options.algorithm === 'AES_ECB' ? CryptoJS.mode.ECB : CryptoJS.mode.CBC,
        padding: padObj,
      });
    }

    outputBytes = wordArrayToUint8(decryptedWords);
    if (outputBytes.length === 0) {
      throw new Error(
        'Decryption produced 0 bytes. Check the algorithm, key/IV, key format (UTF-8 vs Hex vs Passphrase), or padding.'
      );
    }
  }

  let payloadFormat: DecryptedFileResult['payloadFormat'] = 'BIN';
  let payloadExtension: DecryptedFileResult['payloadExtension'] = '.bin';
  let payloadText: string | null = null;
  let fullDecryptedText = '';
  let decryptedLines: string[] = [];
  let baseAddress = 0;

  if (isLikelyUtf8Text(outputBytes)) {
    const decodedText = new TextDecoder('utf-8', { fatal: false }).decode(outputBytes);
    fullDecryptedText = decodedText;
    decryptedLines = decodedText.split(/\r?\n/);
    const trimmedStart = decodedText.trimStart();
    if (decodedText.includes('<programData>') || trimmedStart.startsWith('<?xml')) {
      payloadFormat = 'XML';
      payloadExtension = '.xml';
      payloadText = decodedText;
    } else if (decryptedLines.some((l) => l.trim().startsWith(':'))) {
      payloadFormat = 'HEX';
      payloadExtension = '.hex';
      payloadText = decodedText;
      const parsedHex = parseIntelHex(decodedText);
      if (parsedHex.bytes.length > 0) baseAddress = parsedHex.baseAddress;
    } else if (decryptedLines.some((l) => /^S[0-9]/.test(l.trim()))) {
      payloadFormat = 'S19';
      payloadExtension = '.s19';
      payloadText = decodedText;
      const parsedSrec = parseMotorolaSrec(decodedText);
      if (parsedSrec.bytes.length > 0) baseAddress = parsedSrec.baseAddress;
    } else {
      payloadFormat = 'TEXT';
      payloadExtension = '.txt';
      payloadText = decodedText;
    }
  }

  const sha256 = await sha256Hex(outputBytes);

  return {
    fileName: file.name,
    baseName,
    desKey: options.key,
    totalLines: decryptedLines.length || 1,
    decryptedLines,
    failedLines: 0,
    payloadFormat,
    payloadExtension,
    payloadText,
    fullDecryptedText,
    binary: outputBytes,
    baseAddress,
    sha256,
    parsed: null,
  };
}

const KNOWN_DES_KEYS: string[] = [
  DEFAULT_DES_KEY, // '32310564' (MES Burn official default)
  '12345678',
  '00000000',
  '88888888',
  '87654321',
  '11111111',
  '66666666',
  '99999999',
  '01234567',
  '12341234',
  '12344321',
  '11223344',
  '55667788',
  '94999499',
  '32310565',
  'password',
  'mesburn1',
  'ABCDEFGH',
  'abcdefgh',
  'AABBCCDD',
  'FFFFFFFF',
  '20232023',
  '20242024',
  '20252025',
  '20262026',
];

const KNOWN_AES_KEYS: string[] = [
  '1234567890123456',
  '0000000000000000',
  '0123456789ABCDEF',
  '3231056432310564',
  DEFAULT_DES_KEY,
  '12345678',
  'password',
  'admin123',
];

const SAVED_KEYS_STORAGE = 'mesburn_saved_decrypt_keys_v1';

export function loadRememberedDecryptKeys(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_KEYS_STORAGE);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
  } catch {
    return [];
  }
}

export function rememberDecryptKey(key: string): void {
  const trimmed = key.trim();
  if (!trimmed || trimmed.length > 128) return;
  try {
    const existing = loadRememberedDecryptKeys().filter((k) => k !== trimmed);
    const updated = [trimmed, ...existing].slice(0, 20);
    localStorage.setItem(SAVED_KEYS_STORAGE, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
}

function scoreDecryptedBytesQuality(bytes: Uint8Array): { score: number; reason: string } {
  if (bytes.length === 0) return { score: 0, reason: '' };

  // Check well-known binary magic signatures
  if (bytes.length >= 4) {
    if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
      return { score: 95, reason: 'ELF firmware binary header' };
    }
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return { score: 95, reason: 'ZIP archive header' };
    }
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return { score: 95, reason: 'PDF header' };
    }
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return { score: 95, reason: 'PNG image header' };
    }
  }

  // Check ARM Cortex-M vector table signature (Initial SP in 0x2000xxxx SRAM, Reset_Handler in 0x0800xxxx / 0x0000xxxx Flash with Thumb bit 1)
  if (bytes.length >= 16) {
    const sp = (bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24)) >>> 0;
    const reset = (bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24)) >>> 0;
    const spLooksSram = sp >= 0x20000400 && sp <= 0x20100000 && (sp & 0x3) === 0;
    const resetLooksFlash =
      ((reset >= 0x08000001 && reset <= 0x08200000) || (reset >= 0x00000041 && reset <= 0x00200000)) &&
      (reset & 0x1) === 1;
    if (spLooksSram && resetLooksFlash) {
      return { score: 80, reason: 'ARM Cortex-M vector table' };
    }
  }

  if (isLikelyUtf8Text(bytes)) {
    const sample = new TextDecoder('utf-8', { fatal: false }).decode(bytes.subarray(0, Math.min(bytes.length, 4096)));
    const lines = sample.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length >= 1 && /^:[0-9A-Fa-f]{10,}$/.test(lines[0])) {
      return { score: 100, reason: 'Intel HEX firmware records' };
    }
    if (lines.length >= 1 && /^S[0-9][0-9A-Fa-f]{6,}$/.test(lines[0])) {
      return { score: 100, reason: 'Motorola S-Record firmware' };
    }
    if (sample.includes('<programData>') || sample.trimStart().startsWith('<?xml')) {
      return { score: 100, reason: 'XML firmware document' };
    }
    // Check high ASCII printability ratio
    let cleanAscii = 0;
    const n = Math.min(bytes.length, 1024);
    for (let i = 0; i < n; i++) {
      const b = bytes[i];
      if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d) cleanAscii++;
    }
    if (n >= 8 && cleanAscii / n >= 0.96) {
      return { score: 75, reason: 'Clean UTF-8 / ASCII text' };
    }
  }

  return { score: 0, reason: '' };
}

function scoreMesDesKey(encLines: string[], candidateKey: string): number {
  const probeLines = encLines.slice(0, Math.min(encLines.length, 14));
  const decLines: string[] = [];
  let validCount = 0;

  for (const line of probeLines) {
    try {
      const dec = desDecryptLine(line, candidateKey);
      if (dec.length > 0 && !dec.includes('\ufffd')) {
        // Check printable ASCII ratio of decrypted line
        let printable = 0;
        for (let i = 0; i < dec.length; i++) {
          const c = dec.charCodeAt(i);
          if ((c >= 0x20 && c <= 0x7e) || c === 0x09 || c === 0x0a || c === 0x0d) printable++;
        }
        if (printable / dec.length >= 0.9) {
          validCount++;
          decLines.push(dec.trim());
        } else {
          decLines.push('');
        }
      } else {
        decLines.push('');
      }
    } catch {
      decLines.push('');
    }
  }

  if (validCount === 0) return 0;

  let score = 0;
  const line0 = decLines[0] ?? '';
  const line1 = decLines[1] ?? '';
  const line2 = decLines[2] ?? '';

  if (/^\d{15,20}$/.test(line0)) score += 45; // .NET DateTime ticks
  if (/^\d{1,7}$/.test(line1)) score += 15; // Burn quota
  if (line2 && findChipByName(line2)) score += 35; // Exact known IC name
  else if (/^[A-Za-z0-9_\- .]{3,28}$/.test(line2)) score += 10;

  const hasHexRecord = decLines.some((l) => /^:[0-9A-Fa-f]{10,}$/.test(l));
  const hasSrecRecord = decLines.some((l) => /^S[0-9][0-9A-Fa-f]{6,}$/.test(l));
  const hasXml = decLines.some((l) => l.includes('<?xml') || l.includes('<programData') || l.includes('InEE_'));
  if (hasHexRecord || hasSrecRecord || hasXml) score += 40;

  const ratio = validCount / probeLines.length;
  if (ratio >= 0.85 && probeLines.length >= 4) score += 20;

  return score;
}

export interface AutoDetectDecryptResult {
  matched: boolean;
  detectedAlgorithm: DecryptAlgorithm;
  detectedKey: string;
  detectedKeyFormat: DecryptKeyFormat;
  detectionSummary: string;
  result: DecryptedFileResult | null;
  suggestedHint?: string;
}

export async function autoDetectDecryptFile(
  file: File,
  fallbackChip: ChipSpec,
  preferredKey?: string
): Promise<AutoDetectDecryptResult> {
  const rawBuffer = new Uint8Array(await file.arrayBuffer());
  if (rawBuffer.length === 0) {
    throw new Error(`"${file.name}" is empty.`);
  }

  const remembered = loadRememberedDecryptKeys();
  const desCandidates = Array.from(
    new Set([
      ...(preferredKey && preferredKey.trim() ? [preferredKey.trim()] : []),
      ...remembered.filter((k) => k.length <= 16),
      ...KNOWN_DES_KEYS,
    ])
  );
  const aesCandidates = Array.from(
    new Set([
      ...(preferredKey && preferredKey.trim() ? [preferredKey.trim()] : []),
      ...remembered,
      ...KNOWN_AES_KEYS,
    ])
  );

  const rawText = new TextDecoder('utf-8', { fatal: false }).decode(rawBuffer);
  const nonEmptyLines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const b64LineRegex = /^[A-Za-z0-9+/]{8,}={0,2}$/;
  const b64LineCount = nonEmptyLines
    .slice(0, 20)
    .filter((l) => l.length % 4 === 0 && b64LineRegex.test(l)).length;
  const looksLikeMesBase64Lines =
    nonEmptyLines.length >= 2 && b64LineCount / Math.min(nonEmptyLines.length, 20) >= 0.7;

  // 1. Probe MES Burn line-by-line DES-CBC (.MEG / .MEC / line-encrypted DES)
  if (looksLikeMesBase64Lines) {
    let bestKey: string | null = null;
    let bestScore = 0;
    for (const candidate of desCandidates) {
      const s = scoreMesDesKey(nonEmptyLines, candidate);
      if (s > bestScore) {
        bestScore = s;
        bestKey = candidate;
        if (s >= 90) break; // Unmistakable MES Burn header + payload match
      }
    }

    if (bestKey && bestScore >= 45) {
      const decrypted = await decryptEncryptedFile(file, fallbackChip, bestKey);
      rememberDecryptKey(bestKey);
      return {
        matched: true,
        detectedAlgorithm: 'MES_DES_LINES',
        detectedKey: bestKey,
        detectedKeyFormat: 'utf8',
        detectionSummary: `Auto-detected MES Burn DES-CBC (.MEG/.MEC) with key "${bestKey}"`,
        result: decrypted,
      };
    }
  }

  // 2. Check for OpenSSL `Salted__` AES-CBC passphrase container (raw or Base64)
  const b64Whole = looksLikeBase64Text(rawBuffer);
  let rawOrDecoded = rawBuffer;
  if (b64Whole) {
    try {
      const binStr = atob(b64Whole.slice(0, Math.min(b64Whole.length, 64)));
      const head = new Uint8Array(binStr.length);
      for (let i = 0; i < binStr.length; i++) head[i] = binStr.charCodeAt(i);
      if (binStr.startsWith('Salted__')) {
        rawOrDecoded = head;
      }
    } catch {
      // ignore
    }
  }
  const hasSaltedHeader =
    rawOrDecoded.length >= 16 &&
    rawOrDecoded[0] === 0x53 &&
    rawOrDecoded[1] === 0x61 &&
    rawOrDecoded[2] === 0x6c &&
    rawOrDecoded[3] === 0x74 &&
    rawOrDecoded[4] === 0x65 &&
    rawOrDecoded[5] === 0x64 &&
    rawOrDecoded[6] === 0x5f &&
    rawOrDecoded[7] === 0x5f;

  if (hasSaltedHeader) {
    for (const pass of aesCandidates) {
      try {
        const res = await decryptAnyFile(file, {
          algorithm: 'AES_CBC',
          key: pass,
          keyFormat: 'passphrase',
          padding: 'pkcs7',
          inputIsBase64: 'auto',
          fallbackChip,
        });
        const q = scoreDecryptedBytesQuality(res.binary);
        if (q.score >= 70) {
          rememberDecryptKey(pass);
          return {
            matched: true,
            detectedAlgorithm: 'AES_CBC',
            detectedKey: pass,
            detectedKeyFormat: 'passphrase',
            detectionSummary: `Auto-detected OpenSSL AES-CBC (Passphrase "${pass}" · ${q.reason})`,
            result: res,
          };
        }
      } catch {
        // try next passphrase
      }
    }
    return {
      matched: false,
      detectedAlgorithm: 'AES_CBC',
      detectedKey: preferredKey ?? '',
      detectedKeyFormat: 'passphrase',
      detectionSummary: 'Detected OpenSSL Salted__ AES-CBC encrypted file',
      result: null,
      suggestedHint:
        'Detected OpenSSL Salted__ AES-CBC container, but it uses a custom passphrase. Enter your passphrase and click Decrypt File Now.',
    };
  }

  // 3. Probe whole-file symmetric ciphers (DES-CBC, AES-CBC, AES-ECB, 3DES-CBC) with known/remembered keys
  const cipherLen = b64Whole ? Math.floor((b64Whole.replace(/=+$/, '').length * 3) / 4) : rawBuffer.length;
  const symmetricTrials: Array<{ algo: DecryptAlgorithm; keys: string[] }> = [];
  if (cipherLen >= 16 && cipherLen % 16 === 0) {
    symmetricTrials.push({ algo: 'AES_CBC', keys: aesCandidates });
    symmetricTrials.push({ algo: 'AES_ECB', keys: aesCandidates });
  }
  if (cipherLen >= 8 && cipherLen % 8 === 0) {
    symmetricTrials.push({ algo: 'DES_CBC_RAW', keys: desCandidates.slice(0, 12) });
    symmetricTrials.push({ algo: 'TRIPLE_DES_CBC', keys: aesCandidates.slice(0, 6) });
  }

  for (const trial of symmetricTrials) {
    for (const candidateKey of trial.keys) {
      for (const pad of ['pkcs7', 'nopadding'] as DecryptPadding[]) {
        try {
          const res = await decryptAnyFile(file, {
            algorithm: trial.algo,
            key: candidateKey,
            keyFormat: 'utf8',
            padding: pad,
            inputIsBase64: 'auto',
            fallbackChip,
          });
          const q = scoreDecryptedBytesQuality(res.binary);
          if (q.score >= 75) {
            rememberDecryptKey(candidateKey);
            return {
              matched: true,
              detectedAlgorithm: trial.algo,
              detectedKey: candidateKey,
              detectedKeyFormat: 'utf8',
              detectionSummary: `Auto-detected ${trial.algo.replace(/_/g, '-')} with key "${candidateKey}" (${q.reason})`,
              result: res,
            };
          }
        } catch {
          // continue probing
        }
      }
    }
  }

  // 4. Probe 1-byte XOR scrambling (0x01..0xFF) if file isn't already clean plaintext
  const originalQuality = scoreDecryptedBytesQuality(rawBuffer);
  if (originalQuality.score < 70) {
    const sampleLen = Math.min(rawBuffer.length, 256);
    const sampleBuf = new Uint8Array(sampleLen);
    let bestXorByte = -1;
    let bestXorScore = 0;
    let bestXorReason = '';

    for (let k = 1; k <= 255; k++) {
      for (let i = 0; i < sampleLen; i++) {
        sampleBuf[i] = rawBuffer[i] ^ k;
      }
      const q = scoreDecryptedBytesQuality(sampleBuf);
      if (q.score > bestXorScore) {
        bestXorScore = q.score;
        bestXorByte = k;
        bestXorReason = q.reason;
        if (q.score >= 95) break;
      }
    }

    if (bestXorByte > 0 && bestXorScore >= 75) {
      const hexKey = bestXorByte.toString(16).toUpperCase().padStart(2, '0');
      const res = await decryptAnyFile(file, {
        algorithm: 'XOR_KEY',
        key: hexKey,
        keyFormat: 'hex',
        fallbackChip,
      });
      return {
        matched: true,
        detectedAlgorithm: 'XOR_KEY',
        detectedKey: hexKey,
        detectedKeyFormat: 'hex',
        detectionSummary: `Auto-detected 1-byte XOR (0x${hexKey} · ${bestXorReason})`,
        result: res,
      };
    }
  }

  // 5. Check for pure Base64 encoded file (when not a MES .MEG/.MEC file with unknown DES key)
  if (b64Whole && !looksLikeMesBase64Lines) {
    try {
      const res = await decryptAnyFile(file, {
        algorithm: 'BASE64_DECODE',
        key: '',
        keyFormat: 'utf8',
        fallbackChip,
      });
      if (res.binary.length > 0) {
        return {
          matched: true,
          detectedAlgorithm: 'BASE64_DECODE',
          detectedKey: '',
          detectedKeyFormat: 'utf8',
          detectionSummary: `Auto-detected Base64 encoded file (${res.payloadFormat})`,
          result: res,
        };
      }
    } catch {
      // ignore
    }
  }

  // 6. Honest guidance when file uses a custom private key
  if (looksLikeMesBase64Lines) {
    return {
      matched: false,
      detectedAlgorithm: 'MES_DES_LINES',
      detectedKey: preferredKey || DEFAULT_DES_KEY,
      detectedKeyFormat: 'utf8',
      detectionSummary: 'Detected MES Burn DES-CBC format (custom 8-char DES key required)',
      result: null,
      suggestedHint: `Detected MES Burn line-by-line DES-CBC format, but none of the ${desCandidates.length} known DES keys unlocked it. Enter your custom 8-character DES key and click Decrypt File Now (once unlocked, Auto-Detect will remember your key).`,
    };
  }

  if (cipherLen >= 16 && cipherLen % 16 === 0) {
    return {
      matched: false,
      detectedAlgorithm: 'AES_CBC',
      detectedKey: preferredKey ?? '',
      detectedKeyFormat: 'utf8',
      detectionSummary: 'Detected 16-byte aligned encrypted binary (likely AES)',
      result: null,
      suggestedHint:
        'File looks like 16-byte block-aligned ciphertext (likely AES-CBC or AES-ECB) with a custom key. Select AES-CBC/ECB, enter your key & IV, and click Decrypt File Now.',
    };
  }

  return {
    matched: false,
    detectedAlgorithm: 'XOR_KEY',
    detectedKey: preferredKey ?? '',
    detectedKeyFormat: 'hex',
    detectionSummary: 'Unknown custom cipher or private key required',
    result: null,
    suggestedHint:
      'Could not automatically match a known cipher or default key. Choose the encryption algorithm manually and enter your key to decrypt.',
  };
}

export function bytesToIntelHex(bytes: Uint8Array, baseAddress = 0, bytesPerLine = 16): string {
  const lines: string[] = [];
  let currentUpper = -1;

  for (let offset = 0; offset < bytes.length; offset += bytesPerLine) {
    const absAddr = (baseAddress + offset) >>> 0;
    const upper = (absAddr >>> 16) & 0xffff;
    if (upper !== currentUpper) {
      currentUpper = upper;
      const hi = (upper >>> 8) & 0xff;
      const lo = upper & 0xff;
      const cksum = (-(2 + 0 + 0 + 4 + hi + lo)) & 0xff;
      lines.push(
        `:02000004${upper.toString(16).toUpperCase().padStart(4, '0')}${cksum
          .toString(16)
          .toUpperCase()
          .padStart(2, '0')}`
      );
    }

    const lowAddr = absAddr & 0xffff;
    const maxChunk = Math.min(bytesPerLine, bytes.length - offset, 0x10000 - lowAddr);
    const addrHi = (lowAddr >>> 8) & 0xff;
    const addrLo = lowAddr & 0xff;
    let sum = maxChunk + addrHi + addrLo;
    let dataHex = '';
    for (let i = 0; i < maxChunk; i++) {
      const b = bytes[offset + i];
      sum += b;
      dataHex += b.toString(16).toUpperCase().padStart(2, '0');
    }
    const cksum = (-sum) & 0xff;
    lines.push(
      `:${maxChunk.toString(16).toUpperCase().padStart(2, '0')}${lowAddr
        .toString(16)
        .toUpperCase()
        .padStart(4, '0')}00${dataHex}${cksum.toString(16).toUpperCase().padStart(2, '0')}`
    );

    if (maxChunk < bytesPerLine) {
      // Adjust loop stepping when crossing a 64KB segment boundary
      offset -= bytesPerLine - maxChunk;
    }
  }

  lines.push(':00000001FF');
  return lines.join('\r\n') + '\r\n';
}

export function bytesToMotorolaS19(bytes: Uint8Array, baseAddress = 0, bytesPerLine = 16): string {
  const lines: string[] = [];
  const maxAddr = (baseAddress + Math.max(0, bytes.length - 1)) >>> 0;
  const useS3 = maxAddr > 0xffffff;
  const useS2 = !useS3 && maxAddr > 0xffff;
  const addrBytes = useS3 ? 4 : useS2 ? 3 : 2;
  const recType = useS3 ? 'S3' : useS2 ? 'S2' : 'S1';

  // S0 header
  const hdrText = 'MESBURN';
  let hdrSum = 3 + hdrText.length;
  let hdrHex = '';
  for (let i = 0; i < hdrText.length; i++) {
    const c = hdrText.charCodeAt(i) & 0xff;
    hdrSum += c;
    hdrHex += c.toString(16).toUpperCase().padStart(2, '0');
  }
  const hdrCk = (~hdrSum) & 0xff;
  lines.push(
    `S0${(hdrText.length + 3).toString(16).toUpperCase().padStart(2, '0')}0000${hdrHex}${hdrCk
      .toString(16)
      .toUpperCase()
      .padStart(2, '0')}`
  );

  for (let offset = 0; offset < bytes.length; offset += bytesPerLine) {
    const chunkLen = Math.min(bytesPerLine, bytes.length - offset);
    const addr = (baseAddress + offset) >>> 0;
    const count = addrBytes + chunkLen + 1;
    let sum = count;
    let addrHex = '';
    for (let shift = (addrBytes - 1) * 8; shift >= 0; shift -= 8) {
      const ab = (addr >>> shift) & 0xff;
      sum += ab;
      addrHex += ab.toString(16).toUpperCase().padStart(2, '0');
    }
    let dataHex = '';
    for (let i = 0; i < chunkLen; i++) {
      const b = bytes[offset + i];
      sum += b;
      dataHex += b.toString(16).toUpperCase().padStart(2, '0');
    }
    const cksum = (~sum) & 0xff;
    lines.push(
      `${recType}${count.toString(16).toUpperCase().padStart(2, '0')}${addrHex}${dataHex}${cksum
        .toString(16)
        .toUpperCase()
        .padStart(2, '0')}`
    );
  }

  // Termination record (S9 / S8 / S7)
  const termType = useS3 ? 'S7' : useS2 ? 'S8' : 'S9';
  const termCount = addrBytes + 1;
  let termSum = termCount;
  let termAddrHex = '';
  for (let shift = (addrBytes - 1) * 8; shift >= 0; shift -= 8) {
    const ab = (baseAddress >>> shift) & 0xff;
    termSum += ab;
    termAddrHex += ab.toString(16).toUpperCase().padStart(2, '0');
  }
  const termCk = (~termSum) & 0xff;
  lines.push(
    `${termType}${termCount.toString(16).toUpperCase().padStart(2, '0')}${termAddrHex}${termCk
      .toString(16)
      .toUpperCase()
      .padStart(2, '0')}`
  );

  return lines.join('\r\n') + '\r\n';
}

export type SaveFormatKind =
  | 'hex'
  | 's19'
  | 'bin'
  | 'xml'
  | 'txt'
  | 'full_txt'
  | 'inee_bin'
  | 'json'
  | 'csv'
  | 'elf'
  | 'pdf'
  | 'zip'
  | 'png'
  | 'jpg';

export interface SaveFormatSuggestion {
  id: SaveFormatKind;
  extension: string;
  label: string;
  description: string;
  mimeType: string;
  recommended: boolean;
  isConverted?: boolean;
  defaultFileName: string;
  sizeBytes: number;
}

export interface DetectedDecryptedFileType {
  detectedLabel: string;
  detectedExtension: string;
  suggestions: SaveFormatSuggestion[];
}

export function suggestDecryptedSaveFormats(
  result: DecryptedFileResult
): DetectedDecryptedFileType {
  const bytes = result.binary;
  const text = result.payloadText;
  const base = result.baseName || 'decrypted_file';
  const suggestions: SaveFormatSuggestion[] = [];
  const added = new Set<SaveFormatKind>();

  const pushUnique = (item: SaveFormatSuggestion) => {
    if (!added.has(item.id)) {
      added.add(item.id);
      suggestions.push(item);
    }
  };

  let detectedLabel = 'Raw Binary Data';
  let detectedExtension = '.bin';

  // 1. Inspect magic bytes for known non-text file formats first
  const magicMatch = ((): {
    id: SaveFormatKind;
    ext: string;
    label: string;
    desc: string;
    mime: string;
  } | null => {
    if (bytes.length < 4) return null;
    if (bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
      return {
        id: 'elf',
        ext: '.elf',
        label: 'ELF Firmware / Executable (.elf)',
        desc: 'Detected ELF magic header (7F 45 4C 46) in decrypted output.',
        mime: 'application/x-elf',
      };
    }
    if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
      return {
        id: 'pdf',
        ext: '.pdf',
        label: 'PDF Document (.pdf)',
        desc: 'Detected PDF header (%PDF) in decrypted output.',
        mime: 'application/pdf',
      };
    }
    if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
      return {
        id: 'zip',
        ext: '.zip',
        label: 'ZIP Archive (.zip)',
        desc: 'Detected PK/ZIP archive header (50 4B 03 04) in decrypted output.',
        mime: 'application/zip',
      };
    }
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return {
        id: 'png',
        ext: '.png',
        label: 'PNG Image (.png)',
        desc: 'Detected PNG image signature in decrypted output.',
        mime: 'image/png',
      };
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
      return {
        id: 'jpg',
        ext: '.jpg',
        label: 'JPEG Image (.jpg)',
        desc: 'Detected JPEG image signature (FF D8 FF) in decrypted output.',
        mime: 'image/jpeg',
      };
    }
    return null;
  })();

  // 2. Check structured firmware / text formats
  if (result.payloadFormat === 'HEX' && text) {
    detectedLabel = 'Intel HEX Firmware';
    detectedExtension = '.hex';
    pushUnique({
      id: 'hex',
      extension: '.hex',
      label: 'Intel HEX Firmware (.hex)',
      description: 'Detected native Intel HEX records in decrypted firmware.',
      mimeType: 'text/plain;charset=utf-8',
      recommended: true,
      defaultFileName: `${base}_decrypted.hex`,
      sizeBytes: new TextEncoder().encode(text).length,
    });
    if (bytes.length > 0) {
      pushUnique({
        id: 'bin',
        extension: '.bin',
        label: 'Raw Flash Binary (.bin)',
        description: 'Decoded raw flash image bytes extracted from the Intel HEX records.',
        mimeType: 'application/octet-stream',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.bin`,
        sizeBytes: bytes.length,
      });
      pushUnique({
        id: 's19',
        extension: '.s19',
        label: 'Motorola S-Record (.s19)',
        description: 'Convert decoded binary image into Motorola S19/SREC format.',
        mimeType: 'text/plain;charset=utf-8',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.s19`,
        sizeBytes: Math.round(bytes.length * 2.5),
      });
    }
  } else if (result.payloadFormat === 'S19' && text) {
    detectedLabel = 'Motorola S-Record Firmware';
    detectedExtension = '.s19';
    pushUnique({
      id: 's19',
      extension: '.s19',
      label: 'Motorola S-Record (.s19)',
      description: 'Detected native Motorola S-Record lines in decrypted firmware.',
      mimeType: 'text/plain;charset=utf-8',
      recommended: true,
      defaultFileName: `${base}_decrypted.s19`,
      sizeBytes: new TextEncoder().encode(text).length,
    });
    if (bytes.length > 0) {
      pushUnique({
        id: 'bin',
        extension: '.bin',
        label: 'Raw Flash Binary (.bin)',
        description: 'Decoded raw flash image bytes extracted from S19 records.',
        mimeType: 'application/octet-stream',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.bin`,
        sizeBytes: bytes.length,
      });
      pushUnique({
        id: 'hex',
        extension: '.hex',
        label: 'Intel HEX Firmware (.hex)',
        description: 'Convert decoded binary image into Intel HEX format.',
        mimeType: 'text/plain;charset=utf-8',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.hex`,
        sizeBytes: Math.round(bytes.length * 2.4),
      });
    }
  } else if (result.payloadFormat === 'XML' && text) {
    detectedLabel = 'XML Firmware Document';
    detectedExtension = '.xml';
    pushUnique({
      id: 'xml',
      extension: '.xml',
      label: 'XML Firmware File (.xml)',
      description: 'Detected XML / <programData> firmware document.',
      mimeType: 'application/xml;charset=utf-8',
      recommended: true,
      defaultFileName: `${base}_decrypted.xml`,
      sizeBytes: new TextEncoder().encode(text).length,
    });
    if (bytes.length > 0) {
      pushUnique({
        id: 'bin',
        extension: '.bin',
        label: 'Raw Flash Binary (.bin)',
        description: 'Extracted binary flash bytes from the XML firmware.',
        mimeType: 'application/octet-stream',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.bin`,
        sizeBytes: bytes.length,
      });
      pushUnique({
        id: 'hex',
        extension: '.hex',
        label: 'Intel HEX Firmware (.hex)',
        description: 'Export decoded firmware bytes as Intel HEX.',
        mimeType: 'text/plain;charset=utf-8',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.hex`,
        sizeBytes: Math.round(bytes.length * 2.4),
      });
    }
  } else if (magicMatch) {
    detectedLabel = magicMatch.label.replace(/\s*\([^)]+\)$/, '');
    detectedExtension = magicMatch.ext;
    pushUnique({
      id: magicMatch.id,
      extension: magicMatch.ext,
      label: magicMatch.label,
      description: magicMatch.desc,
      mimeType: magicMatch.mime,
      recommended: true,
      defaultFileName: `${base}_decrypted${magicMatch.ext}`,
      sizeBytes: bytes.length,
    });
    pushUnique({
      id: 'bin',
      extension: '.bin',
      label: 'Raw Binary (.bin)',
      description: 'Save exact decrypted raw bytes with .bin extension.',
      mimeType: 'application/octet-stream',
      recommended: false,
      defaultFileName: `${base}_decrypted.bin`,
      sizeBytes: bytes.length,
    });
  } else if (result.payloadFormat === 'TEXT' && text) {
    const trimmed = text.trim();
    const isJson =
      (trimmed.startsWith('{') && trimmed.endsWith('}')) ||
      (trimmed.startsWith('[') && trimmed.endsWith(']'));
    let validJson = false;
    if (isJson) {
      try {
        JSON.parse(trimmed);
        validJson = true;
      } catch {
        validJson = false;
      }
    }

    const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const looksCsv =
      !validJson &&
      lines.length >= 2 &&
      lines.slice(0, 5).every((l) => l.includes(',')) &&
      new Set(lines.slice(0, 5).map((l) => l.split(',').length)).size === 1;

    const textByteLen = new TextEncoder().encode(text).length;

    if (validJson) {
      detectedLabel = 'JSON Data';
      detectedExtension = '.json';
      pushUnique({
        id: 'json',
        extension: '.json',
        label: 'JSON File (.json)',
        description: 'Detected valid JSON structure in decrypted text.',
        mimeType: 'application/json;charset=utf-8',
        recommended: true,
        defaultFileName: `${base}_decrypted.json`,
        sizeBytes: textByteLen,
      });
    } else if (looksCsv) {
      detectedLabel = 'CSV Spreadsheet';
      detectedExtension = '.csv';
      pushUnique({
        id: 'csv',
        extension: '.csv',
        label: 'CSV Table (.csv)',
        description: 'Detected consistent comma-separated rows in decrypted text.',
        mimeType: 'text/csv;charset=utf-8',
        recommended: true,
        defaultFileName: `${base}_decrypted.csv`,
        sizeBytes: textByteLen,
      });
    } else {
      detectedLabel = 'Plain Text';
      detectedExtension = '.txt';
    }

    pushUnique({
      id: 'txt',
      extension: '.txt',
      label: 'Plain Text (.txt)',
      description: 'Save decrypted UTF-8 readable text.',
      mimeType: 'text/plain;charset=utf-8',
      recommended: !validJson && !looksCsv,
      defaultFileName: `${base}_decrypted.txt`,
      sizeBytes: textByteLen,
    });
    pushUnique({
      id: 'bin',
      extension: '.bin',
      label: 'Raw Binary (.bin)',
      description: 'Save exact raw decrypted bytes as .bin.',
      mimeType: 'application/octet-stream',
      recommended: false,
      defaultFileName: `${base}_decrypted.bin`,
      sizeBytes: bytes.length,
    });
  } else {
    // Raw binary firmware or general binary
    let isArmVector = false;
    if (bytes.length >= 16) {
      const sp = (bytes[0] | (bytes[1] << 8) | (bytes[2] << 16) | (bytes[3] << 24)) >>> 0;
      const reset = (bytes[4] | (bytes[5] << 8) | (bytes[6] << 16) | (bytes[7] << 24)) >>> 0;
      isArmVector =
        sp >= 0x20000400 &&
        sp <= 0x20100000 &&
        (sp & 0x3) === 0 &&
        ((reset >= 0x08000001 && reset <= 0x08200000) ||
          (reset >= 0x00000041 && reset <= 0x00200000)) &&
        (reset & 0x1) === 1;
    }

    detectedLabel = isArmVector ? 'ARM Cortex-M Firmware Binary' : 'Raw Binary Firmware';
    detectedExtension = '.bin';

    pushUnique({
      id: 'bin',
      extension: '.bin',
      label: 'Raw Binary (.bin)',
      description: isArmVector
        ? 'Detected ARM Cortex-M firmware vector table in decrypted binary.'
        : 'Native raw binary bytes ready for flashing or inspection.',
      mimeType: 'application/octet-stream',
      recommended: true,
      defaultFileName: `${base}_decrypted.bin`,
      sizeBytes: bytes.length,
    });

    if (bytes.length > 0 && bytes.length <= 2 * 1024 * 1024) {
      pushUnique({
        id: 'hex',
        extension: '.hex',
        label: 'Intel HEX Firmware (.hex)',
        description: 'Convert raw binary bytes into Intel HEX format.',
        mimeType: 'text/plain;charset=utf-8',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.hex`,
        sizeBytes: Math.round(bytes.length * 2.4),
      });
      pushUnique({
        id: 's19',
        extension: '.s19',
        label: 'Motorola S-Record (.s19)',
        description: 'Convert raw binary bytes into Motorola S19 format.',
        mimeType: 'text/plain;charset=utf-8',
        recommended: false,
        isConverted: true,
        defaultFileName: `${base}_decrypted.s19`,
        sizeBytes: Math.round(bytes.length * 2.5),
      });
    }
  }

  // 3. Always include InEE EEPROM .bin when a merged .MEC package has one
  const inEeBytes = result.parsed?.meg?.inEeBinBytes;
  if (inEeBytes && inEeBytes.length > 0) {
    const rawName = result.parsed?.meg?.inEeBinName || `${base}_InEE.bin`;
    const safeInEeName = rawName.toLowerCase().endsWith('.bin') ? rawName : `${rawName}.bin`;
    pushUnique({
      id: 'inee_bin',
      extension: '.bin',
      label: 'Embedded InEE EEPROM (.bin)',
      description: 'Extract the secondary InEE EEPROM binary embedded inside this .MEC package.',
      mimeType: 'application/octet-stream',
      recommended: false,
      defaultFileName: safeInEeName,
      sizeBytes: inEeBytes.length,
    });
  }

  // 4. For MES Burn packages (.MEG / .MEC), also offer Full Decrypted Text (headers + CSM keys + payload)
  if (result.parsed?.meg && result.fullDecryptedText) {
    pushUnique({
      id: 'full_txt',
      extension: '.txt',
      label: 'Full Decrypted Package (.txt)',
      description: 'Includes MES Burn metadata headers, burn quota, CSM keys & complete payload.',
      mimeType: 'text/plain;charset=utf-8',
      recommended: false,
      defaultFileName: `${base}_decrypted_full.txt`,
      sizeBytes: new TextEncoder().encode(result.fullDecryptedText).length,
    });
  }

  return {
    detectedLabel,
    detectedExtension,
    suggestions,
  };
}




