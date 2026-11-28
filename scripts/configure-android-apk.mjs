import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const androidDir = path.join(rootDir, 'android');
const manifestPath = path.join(androidDir, 'app', 'src', 'main', 'AndroidManifest.xml');
const resDir = path.join(androidDir, 'app', 'src', 'main', 'res');
const buildGradlePath = path.join(androidDir, 'app', 'build.gradle');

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

fs.writeFileSync(manifestPath, manifest, 'utf8');
console.log('[APK Config] Patched AndroidManifest.xml (USB-OTG host + LAN Wi-Fi permissions).');

// 2. Copy MES Burn PNG icons into Android mipmap launcher folders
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

// 3. Stamp build number from GitHub Actions run number when present
if (fs.existsSync(buildGradlePath)) {
  const runNum = Number(process.env.GITHUB_RUN_NUMBER) || 1;
  let gradle = fs.readFileSync(buildGradlePath, 'utf8');
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${runNum}`);
  gradle = gradle.replace(/versionName\s+"[^"]+"/, `versionName "2.6.${runNum}"`);
  fs.writeFileSync(buildGradlePath, gradle, 'utf8');
  console.log(`[APK Config] Set Android versionCode=${runNum}, versionName="2.6.${runNum}".`);
}
