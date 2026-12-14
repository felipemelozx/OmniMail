import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { execFileSync } from 'child_process';

const rootDir = path.resolve('.');
const distFirefoxDir = path.join(rootDir, 'dist-firefox');
const releaseDir = path.join(rootDir, 'release');
const manifestPath = path.join(distFirefoxDir, 'manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.error('Error: dist-firefox/manifest.json not found. Run "npm run build:firefox" first.');
  process.exit(1);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const version = manifest.version || '1.0.0';

fs.mkdirSync(releaseDir, { recursive: true });

// 1. Build the official Firefox extension package using web-ext
const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';
const extZipName = `omnimail-firefox-v${version}.zip`;

execFileSync(
  npxCmd,
  [
    'web-ext',
    'build',
    '--source-dir=dist-firefox',
    '--artifacts-dir=release',
    `--filename=${extZipName}`,
    '--overwrite-dest',
  ],
  { stdio: 'inherit' }
);

// 2. Build the clean AMO source code archive (required when using bundlers/TypeScript)
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function createZip(entries, outputPath) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { zipPath, data } of entries) {
    const nameBuf = Buffer.from(zipPath.replace(/\\/g, '/'), 'utf8');
    const compressed = zlib.deflateRawSync(data, { level: 9 });
    const crc = crc32(data);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(0x0314, 4); // version made by (UNIX)
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 filename flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE((0o100644 << 16) >>> 0, 38); // regular file permissions
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outputPath, Buffer.concat([...localParts, centralDirBuf, eocd]));
}

const sourceFiles = [
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.ts',
  'tailwind.config.js',
  'postcss.config.js',
  'manifest.firefox.json',
  'manifest.chrome.json',
  'README.md',
  'LICENSE',
  'PRIVACY.md',
  'AMO_SUBMISSION.md',
];

const sourceDirs = ['src', 'public', 'scripts'];

function collectDirFiles(dirRel, acc) {
  const fullDir = path.join(rootDir, dirRel);
  if (!fs.existsSync(fullDir)) return;
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const rel = path.join(dirRel, entry.name);
    if (entry.isDirectory()) {
      collectDirFiles(rel, acc);
    } else if (entry.isFile() && entry.name !== '.DS_Store') {
      acc.push(rel);
    }
  }
}

const includedRelPaths = [];
for (const file of sourceFiles) {
  if (fs.existsSync(path.join(rootDir, file))) {
    includedRelPaths.push(file);
  }
}
for (const dir of sourceDirs) {
  collectDirFiles(dir, includedRelPaths);
}

const zipEntries = includedRelPaths.map((relPath) => ({
  zipPath: relPath,
  data: fs.readFileSync(path.join(rootDir, relPath)),
}));

const sourceZipName = `omnimail-source-v${version}.zip`;
const sourceZipPath = path.join(releaseDir, sourceZipName);
createZip(zipEntries, sourceZipPath);

console.log(`Created AMO extension package: ${path.join(releaseDir, extZipName)}`);
console.log(`Created AMO source archive:    ${sourceZipPath} (${zipEntries.length} files)`);
