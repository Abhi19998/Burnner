function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    for (let j = 0; j < slice.length; j++) {
      binary += String.fromCharCode(slice[j]);
    }
  }
  return btoa(binary);
}

interface NativeFileSaverPlugin {
  saveFile?: (opts: {
    fileName: string;
    dataBase64: string;
    mimeType?: string;
  }) => Promise<{ savedPath?: string }>;
}

function getNativeSaverPlugin(): NativeFileSaverPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (
    window as unknown as {
      Capacitor?: {
        isNativePlatform?: () => boolean;
        Plugins?: { WebConnectServer?: NativeFileSaverPlugin };
      };
    }
  ).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  const plugin = cap.Plugins?.WebConnectServer;
  return plugin && typeof plugin.saveFile === 'function' ? plugin : null;
}

export async function saveBytesToDevice(
  bytes: Uint8Array,
  fileName: string,
  mimeType = 'application/octet-stream'
): Promise<string> {
  const nativePlugin = getNativeSaverPlugin();
  if (nativePlugin?.saveFile) {
    try {
      const res = await nativePlugin.saveFile({
        fileName,
        dataBase64: bytesToBase64(bytes),
        mimeType,
      });
      return res?.savedPath || `Downloads/MESBurn/${fileName}`;
    } catch {
      // Fall through to browser download if native plugin is older APK
    }
  }

  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return fileName;
}

export async function saveTextToDevice(
  text: string,
  fileName: string,
  mimeType = 'text/plain;charset=utf-8'
): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  return saveBytesToDevice(bytes, fileName, mimeType);
}
