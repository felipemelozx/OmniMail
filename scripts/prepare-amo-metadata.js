import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';

const rootDir = path.resolve('.');
const releaseDir = path.join(rootDir, 'release');
const manifestPath = path.join(rootDir, 'manifest.firefox.json');
const amoGuidePath = path.join(rootDir, 'AMO_SUBMISSION.md');

const MAX_APPROVAL_NOTES_LENGTH = 3000;

function runGit(args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function getNpmVersion() {
  try {
    const isWin = process.platform === 'win32';
    const npmCmd = isWin ? 'npm.cmd' : 'npm';
    return execFileSync(npmCmd, ['--version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

function extractReviewerNotes(markdown) {
  const sectionMatch = markdown.match(/##\s+3\.\s+Notes to Reviewers[\s\S]*?```text\r?\n([\s\S]*?)\r?\n```/);
  if (!sectionMatch || !sectionMatch[1]) {
    console.error('Error: Could not extract "Notes to Reviewers" (Section 3 ```text block) from AMO_SUBMISSION.md.');
    process.exit(1);
  }

  const nodeVersion = process.version.replace(/^v/, '');
  const npmVersion = getNpmVersion();
  const osInfo = `${os.type()} ${os.arch()}`;

  let notes = sectionMatch[1].trim();
  notes = notes.replace(
    /^- OS:.*$/m,
    `- OS: ${osInfo} (compatible with Linux, macOS, and Windows)`
  );
  notes = notes.replace(
    /^- Node\.js:.*$/m,
    `- Node.js: >= 18.x (built with Node.js ${nodeVersion} / npm ${npmVersion}; Vite 6, TypeScript 5.7)`
  );

  if (notes.length > MAX_APPROVAL_NOTES_LENGTH) {
    console.error(
      `Error: Extracted approval_notes is ${notes.length} characters, exceeding AMO's ${MAX_APPROVAL_NOTES_LENGTH}-character limit.`
    );
    process.exit(1);
  }

  return notes;
}

function buildReleaseNotes(version) {
  const overrideNotes = (process.env.RELEASE_NOTES || '').trim();
  if (overrideNotes) {
    return overrideNotes;
  }

  const previousTag = runGit(['describe', '--tags', '--abbrev=0', '--match', 'v*', 'HEAD^']);
  const range = previousTag ? `${previousTag}..HEAD` : 'HEAD';
  const rawLog = runGit(['log', range, '--no-merges', '--max-count=30', '--pretty=format:- %s']);

  if (!rawLog) {
    return `Release v${version}`;
  }

  const header = previousTag
    ? `Changes since ${previousTag}:`
    : `Changes in v${version}:`;

  return `${header}\n\n${rawLog}`;
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const version = manifest.version;
const amoGuide = fs.readFileSync(amoGuidePath, 'utf8');

const approvalNotes = extractReviewerNotes(amoGuide);
const releaseNotes = buildReleaseNotes(version);

const amoMetadata = {
  version: {
    approval_notes: approvalNotes,
    release_notes: {
      'en-US': releaseNotes,
      'pt-BR': releaseNotes,
    },
  },
};

fs.mkdirSync(releaseDir, { recursive: true });

const metadataPath = path.join(releaseDir, 'amo-metadata.json');
fs.writeFileSync(metadataPath, JSON.stringify(amoMetadata, null, 2) + '\n', 'utf8');

const releaseNotesPath = path.join(releaseDir, 'release-notes.md');
fs.writeFileSync(releaseNotesPath, `${releaseNotes}\n`, 'utf8');

console.log(`Generated AMO metadata:  ${metadataPath} (approval_notes: ${approvalNotes.length} chars)`);
console.log(`Generated release notes: ${releaseNotesPath}`);
