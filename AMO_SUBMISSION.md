# Mozilla Add-ons (AMO) Submission Guide — OmniMail

This guide documents everything needed to publish **OmniMail** on [addons.mozilla.org (AMO)](https://addons.mozilla.org/developers/).

---

## 1. Generating the Release Packages

Run a single command to compile, lint with Mozilla's official `web-ext lint` (`addons-linter`), and package both the extension archive and the source code archive:

```bash
npm run package:firefox
```

This creates two files inside `release/`:
1. **`release/omnimail-firefox-v1.0.0.zip`** — Upload this as the **Add-on file** on AMO.
2. **`release/omnimail-source-v1.0.0.zip`** — Upload this as the **Source code archive** when AMO asks *"Does your add-on require source code submission?"* (Answer **Yes**, because the extension is compiled with TypeScript, React, Tailwind CSS, and Vite).

---

## 2. Step-by-Step Submission on AMO Developer Hub

1. Sign in to [AMO Developer Hub](https://addons.mozilla.org/developers/) and click **Submit a New Add-on**.
2. Choose **On this site** (public listing on addons.mozilla.org).
3. Upload **`release/omnimail-firefox-v1.0.0.zip`**.
   - Target platform: **Firefox** (Desktop, `strict_min_version: 140.0`).
4. When asked whether your submission contains minified, bundled, or transpiled code:
   - Select **Yes** and upload **`release/omnimail-source-v1.0.0.zip`**.
5. Paste the **Notes to Reviewers** from Section 3 below into the reviewer notes field.
6. Fill in the **Store Listing Details** using Section 4 below:
   - **License**: MIT License (matches `LICENSE`).
   - **Privacy Policy**: Paste the contents of `PRIVACY.md` (or link to `https://github.com/felipemelozx/OmniMail/blob/main/PRIVACY.md`).
   - **Homepage / Support Site**: `https://github.com/felipemelozx/OmniMail`
   - **Support Email / Issues**: `https://github.com/felipemelozx/OmniMail/issues`
   - **Screenshots**: Capture 2–4 clean screenshots (1280×800 or popup views showing light/dark mode, multi-account tabs, inline email viewer, and options page).

---

## 3. Notes to Reviewers (Ready to Paste on AMO)

Copy and paste the text below into the **Notes to Reviewers** field during AMO submission:

```text
### Reproducible Build Instructions
Environment:
- OS: Linux (compatible with macOS and Windows)
- Node.js: >= 18.x (built with Node.js 25.6.1 / npm 11.9.0; Vite 6, TypeScript 5.7)

Steps from the submitted source archive:
1. Extract the source archive into a clean directory.
2. Run: npm ci
3. Run: npm run build:firefox
4. Output in dist-firefox/ matches the submitted extension ZIP.
(Note: npm run package:firefox runs build:firefox, web-ext lint --source-dir=dist-firefox, and zips dist-firefox/ into release/omnimail-firefox-v<version>.zip.)

### Permissions Justification
- host_permissions (https://mail.google.com/*): Reads Gmail unread Atom feeds (/mail/u/{index}/feed/atom/), fetches message content (view=om) when opened in the popup, and executes user-initiated mailbox actions (read/unread/archive/trash/spam).
- alarms: Schedules periodic background polling for unread messages.
- notifications: Displays desktop alerts for new emails.
- storage: Persists user settings, unread cache, and temporary notification URL mappings locally (storage.local / storage.session).
- cookies: Reads the GMAIL_AT session cookie on https://mail.google.com/ locally to authenticate user-initiated Gmail actions without external OAuth servers.
- declarativeNetRequest: Registers one dynamic rule (id 1001) scoped strictly to ||mail.google.com/mail/* (xmlhttprequest) to strip Origin and set Referer: https://mail.google.com/.
- tabs & scripting: Opens selected emails in a new tab and provides a same-origin fallback (chrome.scripting.executeScript) exclusively on already-open *://mail.google.com/* tabs when strict cookie partitioning blocks background fetches.

### Security & Privacy
- Zero data collection or external servers (data_collection_permissions.required: ["none"]).
- HTML email bodies render inside a sandboxed <iframe sandbox="allow-popups allow-popups-to-escape-sandbox"> with <script> tags stripped and a restrictive CSP meta tag (default-src 'none').
- No remote code is loaded or executed. Audio chimes are synthesized locally as PCM WAV data URIs.

### Testing Notes
1. Sign in to one or more Gmail accounts at https://mail.google.com/.
2. Click the OmniMail toolbar icon to view unread emails across accounts, switch tabs, read inline, or run quick actions.
3. Open Options to configure check interval, notifications, theme, and ignored accounts.
```

---

## 4. AMO Store Listing Metadata (Ready to Paste)

### Name (max 45 chars)
`OmniMail - Multi-Account & Notifier`

### Summary (max 250 chars)
- **Português (Brasil):**
  `Monitore e gerencie e-mails não lidos de todas as suas contas do Gmail em tempo real, sem precisar configurar OAuth ou APIs. 100% local e privado.`
- **English:**
  `Monitor and manage unread emails from all your signed-in Gmail accounts in real time with instant notifications — zero OAuth setup, 100% local and private.`

### Categories (up to 2)
- `Alerts & Updates`
- `Social & Communication` (or `Productivity`)

### Tags (examples)
`gmail`, `email`, `notifier`, `multi-account`, `inbox`, `productivity`, `privacy`

### Description
- **Português (Brasil):**
  ```text
  O OmniMail é uma extensão leve, rápida e focada em privacidade para acompanhar todas as suas contas do Gmail logadas no navegador sem precisar manter várias abas abertas ou configurar chaves OAuth.

  Principais recursos:
  • Detecção automática de múltiplas contas do Gmail conectadas no navegador (/u/0/, /u/1/, etc.)
  • Caixa de entrada unificada ou filtrada por conta, com contador individual e badge global
  • Leitor inline em iframe isolado (sandbox) sem execução de scripts de e-mails
  • Ações rápidas sincronizadas com o Gmail: marcar como lido/não lido, arquivar, lixeira e spam
  • Notificações personalizáveis: completo (banner + som), apenas som, apenas visual ou desativado
  • Temas Claro, Escuro e Automático (conforme o sistema)
  • Opção de silenciar contas específicas

  Privacidade em primeiro lugar:
  O OmniMail funciona 100% localmente no seu navegador. Nenhum e-mail, senha, cookie ou dado pessoal é coletado ou enviado para servidores externos.
  ```
- **English:**
  ```text
  OmniMail is a fast, lightweight, privacy-first extension that monitors all your signed-in Gmail accounts in real time without keeping multiple tabs open or configuring OAuth API keys.

  Key Features:
  • Automatic detection of all active Gmail accounts in your browser (/u/0/, /u/1/, etc.)
  • Unified inbox view and per-account tabs with individual and global unread counters
  • Sandboxed inline email viewer with script execution disabled
  • Quick actions synced with Gmail: mark read/unread, archive, trash, and report spam
  • Customizable notifications: full (desktop alert + chime), sound-only, visual-only, or silent
  • Light, Dark, and System themes
  • Ability to mute/ignore specific accounts

  Privacy First:
  OmniMail operates 100% locally in your browser. No emails, credentials, cookies, or personal data are collected or sent to any external server.
  ```

---

## 5. Automated Publishing via GitHub Actions

The repository includes two workflows under `.github/workflows/`:

- **`ci.yml`**: Runs on pushes and pull requests to `main` to verify version alignment, build Chrome & Firefox bundles, run `web-ext lint`, and validate AMO metadata generation.
- **`publish-firefox-amo.yml`**: Publishes new **listed** versions to Mozilla Add-ons (AMO), uploads the clean source archive (`--upload-source-code`), attaches reviewer/release notes (`--amo-metadata`), saves workflow artifacts, and creates/updates the GitHub Release.

### One-Time Setup (GitHub Secrets)

1. Generate API credentials at [AMO Developer Hub — Manage API Keys](https://addons.mozilla.org/developers/addon/api/key/).
2. In your GitHub repository, open **Settings → Secrets and variables → Actions** and add:
   - `AMO_JWT_ISSUER`: JWT issuer (API Key) from AMO
   - `AMO_JWT_SECRET`: JWT secret (API Secret) from AMO

### Publishing a New Release

1. Update the `"version"` field in `package.json`, `manifest.firefox.json`, and `manifest.chrome.json` (e.g., `1.0.1`).
2. Commit and push to `main`.
3. Create and push the matching SemVer tag:
   ```bash
   git tag v1.0.1
   git push origin v1.0.1
   ```
4. The workflow validates that the tag matches `package.json` and `manifest.firefox.json`, builds and lints the package, uploads both the extension and source archive to AMO with `--approval-timeout=0`, and attaches both ZIPs to the GitHub Release.

### Manual Run & Dry Run

You can also trigger **Publish Firefox Extension (AMO)** manually from the **Actions** tab (`workflow_dispatch`):
- Enable **`dry_run`** to test build, lint, packaging, and `amo-metadata.json` generation without uploading to AMO or creating a GitHub Release.
- Optionally pass **`release_notes`** to override the automatically generated git commit changelog (published to both `en-US` and `pt-BR`).
