import { execFileSync } from 'child_process';

const target = process.argv[2] || 'chrome';
const isWin = process.platform === 'win32';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

const env = { ...process.env, BUILD_TARGET: target };

execFileSync(npxCmd, ['tsc'], { stdio: 'inherit', env });
execFileSync(npxCmd, ['vite', 'build'], { stdio: 'inherit', env });
execFileSync(process.execPath, ['scripts/build-manifest.js', target], { stdio: 'inherit', env });
