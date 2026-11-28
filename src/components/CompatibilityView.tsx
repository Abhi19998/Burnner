import { useState } from 'react';
import {
  Check,
  Download,
  Globe,
  Laptop,
  Server,
  Smartphone,
  Terminal,
  Usb,
  Copy,
} from 'lucide-react';
import { ALL_CHIPS, CHIP_FAMILIES, PROGRAMMERS } from '../data/chips';
import { generateWindowsBridgeScript, hardwareTransport } from '../lib/hardwareTransport';
import type { Translations } from '../lib/i18n';

interface CompatibilityViewProps {
  t: Translations;
  onJumpToChip: (chipId: string) => void;
}

export function CompatibilityView({ t, onJumpToChip }: CompatibilityViewProps) {
  const [copied, setCopied] = useState(false);
  const caps = hardwareTransport.getCapabilities();

  const handleDownloadBridge = () => {
    const script = generateWindowsBridgeScript();
    const blob = new Blob([script], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mesburn-bridge.mjs';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText('npm install ws && node mesburn-bridge.mjs');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100 tracking-tight">
          {t.compatTitle}
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Runs as a responsive website and installable mobile PWA. Open USB/Serial protocols flash directly;
          proprietary Windows vendor tools (<span className="font-mono text-xs">RFP.dll</span>,{' '}
          <span className="font-mono text-xs">DSLite.exe</span>,{' '}
          <span className="font-mono text-xs">esburnercli.exe</span>,{' '}
          <span className="font-mono text-xs">JFlash.exe</span>) connect via the local Windows PC Bridge or Wi-Fi
          WebConnect.
        </p>
      </div>

      {/* Current Device Runtime Capability Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
            <Smartphone className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Phone (Android & iOS)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            <strong>Android Chrome + USB-OTG:</strong> Direct CH341A 24Cxx EEPROM read/burn/verify, ST-LINK &
            CMSIS-DAP hardware probe, plus 100% offline .MEG decrypt, checksums & Mecmerge.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
            <strong>iPhone / iPad Safari:</strong> Offline verification, Mecmerge & full 111-chip flashing over
            Wi-Fi using WebConnect or Windows PC Bridge.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
            <Globe className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Desktop Chrome (WebConnect)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Open the Wi-Fi WebConnect IP URL in Chrome on your PC to access the USB programmer connected to your
            PC directly via WebUSB/WebSerial and sync live with your phone.
          </p>
          <div className="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 font-mono">
            This browser: WebUSB {caps.hasWebUsb ? 'Supported' : 'Unavailable'} · WebSerial{' '}
            {caps.hasWebSerial ? 'Supported' : 'Unavailable'}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100 font-semibold text-sm">
            <Server className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <span>Windows PC Bridge (All 111 Chips)</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
            Bridges any phone or browser on your shop-floor Wi-Fi to your existing{' '}
            <span className="font-mono">C:\Ccs_base_test\</span> vendor tools (TI DSP, Renesas RFP, STM8 SWIM,
            Eastsoft, Fortior, SinOne, J-Link).
          </p>
          <button
            type="button"
            onClick={handleDownloadBridge}
            className="mt-3 inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium whitespace-nowrap transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.downloadBridgeScript}</span>
          </button>
        </div>
      </div>

      {/* Windows PC Bridge 3-step guide */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Windows PC Bridge Quick Setup (Enables All 111 Chips on Any Phone)
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCopyCmd}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 self-start sm:self-auto whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Command'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-slate-600 dark:text-slate-300">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">1. Place Script on Windows PC</div>
            Download <span className="font-mono text-slate-800 dark:text-slate-200">mesburn-bridge.mjs</span> on the PC that already
            has <span className="font-mono text-slate-800 dark:text-slate-200">C:\Ccs_base_test\</span> and your USB programmers
            attached.
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">2. Start WebSocket Bridge</div>
            Run{' '}
            <code className="font-mono bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-teal-300 px-1.5 py-0.5 rounded">
              npm install ws &amp;&amp; node mesburn-bridge.mjs
            </code>{' '}
            in PowerShell. It prints your LAN address (e.g.{' '}
            <span className="font-mono text-slate-800 dark:text-slate-200">ws://192.168.1.100:8765</span>).
          </div>
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">3. Connect From Phone or Web</div>
            Open the Workbench tab on Android, iPhone, or any desktop browser, select{' '}
            <strong>PC Bridge</strong>, paste the LAN URL, and flash with live console logs & verification.
          </div>
        </div>
      </div>

      {/* 12 MCU Families Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Laptop className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              12 MCU Families ({ALL_CHIPS.length} Supported ICs)
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">Tap any family to open in Quick Burn</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-4">Family</th>
                <th className="py-2.5 px-4">Chips</th>
                <th className="py-2.5 px-4">Protocol / Original Tool</th>
                <th className="py-2.5 px-4">Phone OTG & Web Direct</th>
                <th className="py-2.5 px-4">PC Bridge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {CHIP_FAMILIES.map((fam) => {
                const count = ALL_CHIPS.filter((c) => c.family === fam.id).length;
                const firstChip = ALL_CHIPS.find((c) => c.family === fam.id);
                return (
                  <tr
                    key={fam.id}
                    onClick={() => firstChip && onJumpToChip(firstChip.id)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer transition-colors"
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {fam.label}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums">{count}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-800 dark:text-slate-200 font-medium">{fam.protocol}</div>
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{fam.desktopBackend}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs">{fam.phoneDirectNote}</td>
                    <td className="py-3 px-4 text-teal-700 dark:text-teal-400 font-medium whitespace-nowrap">Full Support</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 13 USB Programmer VID/PID Registry */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
          <Usb className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            USB Programmer VID/PID Registry (Extracted from MES Burn FindDevices)
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-4">Programmer</th>
                <th className="py-2.5 px-4">USB VID:PID</th>
                <th className="py-2.5 px-4">Interface</th>
                <th className="py-2.5 px-4">Transport Capability</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {PROGRAMMERS.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/60">
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{p.name}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                    {p.vidHex}:{p.pidHex}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">{p.protocol}</td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{p.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
