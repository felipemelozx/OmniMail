import fs from 'fs';
import path from 'path';

const target = process.argv[2] || 'chrome';
const manifestSource = path.resolve(`manifest.${target}.json`);
const distDir = path.resolve('dist');
const manifestDest = path.join(distDir, 'manifest.json');

if (!fs.existsSync(manifestSource)) {
  console.error(`Error: Manifest file ${manifestSource} not found.`);
  process.exit(1);
}

if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

fs.copyFileSync(manifestSource, manifestDest);
console.log(`Copied ${manifestSource} -> ${manifestDest}`);

// Clean target directory before copying so stale hashed assets never accumulate
const targetDir = path.resolve(`dist-${target}`);
if (fs.existsSync(targetDir)) {
  fs.rmSync(targetDir, { recursive: true, force: true });
}
fs.cpSync(distDir, targetDir, { recursive: true });
console.log(`Packaged ready-to-load folder for ${target}: ${targetDir}`);
