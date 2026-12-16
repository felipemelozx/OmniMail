import fs from 'fs';
import path from 'path';

const rootDir = path.resolve('.');
const pkgPath = path.join(rootDir, 'package.json');
const firefoxManifestPath = path.join(rootDir, 'manifest.firefox.json');
const chromeManifestPath = path.join(rootDir, 'manifest.chrome.json');

const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const firefoxManifest = JSON.parse(fs.readFileSync(firefoxManifestPath, 'utf8'));
const chromeManifest = fs.existsSync(chromeManifestPath)
  ? JSON.parse(fs.readFileSync(chromeManifestPath, 'utf8'))
  : null;

const pkgVersion = pkg.version;
const firefoxVersion = firefoxManifest.version;
const geckoId = firefoxManifest.browser_specific_settings?.gecko?.id;

const versionRegex = /^\d+(\.\d+){1,3}$/;

if (!firefoxVersion || !versionRegex.test(firefoxVersion)) {
  console.error(
    `Error: Invalid version "${firefoxVersion}" in manifest.firefox.json. Expected numeric dot-separated version (e.g. 1.0.1).`
  );
  process.exit(1);
}

if (pkgVersion !== firefoxVersion) {
  console.error(
    `Error: Version mismatch between package.json (${pkgVersion}) and manifest.firefox.json (${firefoxVersion}).`
  );
  process.exit(1);
}

if (!geckoId) {
  console.error(
    'Error: Missing browser_specific_settings.gecko.id in manifest.firefox.json (required for AMO MV3 publishing).'
  );
  process.exit(1);
}

if (chromeManifest && chromeManifest.version !== firefoxVersion) {
  console.warn(
    `Warning: manifest.chrome.json version (${chromeManifest.version}) differs from manifest.firefox.json (${firefoxVersion}).`
  );
}

const tagArg = process.argv.find((arg) => arg.startsWith('--tag='));
let gitTag = tagArg ? tagArg.slice('--tag='.length).trim() : '';

if (!gitTag && process.env.GITHUB_REF_TYPE === 'tag' && process.env.GITHUB_REF_NAME) {
  gitTag = process.env.GITHUB_REF_NAME.trim();
}

if (gitTag) {
  if (!gitTag.startsWith('v')) {
    console.error(`Error: Git tag "${gitTag}" must start with "v" (e.g. v${firefoxVersion}).`);
    process.exit(1);
  }
  const tagVersion = gitTag.slice(1);
  if (tagVersion !== firefoxVersion) {
    console.error(
      `Error: Git tag "${gitTag}" (${tagVersion}) does not match manifest.firefox.json / package.json (${firefoxVersion}).\n` +
        'Update package.json and manifest.firefox.json to match the release tag before publishing so the AMO source archive stays reproducible.'
    );
    process.exit(1);
  }
  console.log(`Verified git tag ${gitTag} matches package.json and manifest.firefox.json (${firefoxVersion}).`);
} else {
  console.log(`Verified package.json and manifest.firefox.json versions match (${firefoxVersion}).`);
}

console.log(`Gecko Add-on ID: ${geckoId}`);

if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${firefoxVersion}\n`);
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `gecko_id=${geckoId}\n`);
}
