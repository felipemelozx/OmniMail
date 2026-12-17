# OmniMail

A lightweight, privacy-first browser extension for monitoring and managing multiple Gmail accounts in real time across Google Chrome, Brave, Microsoft Edge, Mozilla Firefox (140+), and Zen Browser.

OmniMail works directly with your browser's active Gmail sessions (`/u/0/`, `/u/1/`, etc.)—no Google Cloud Console project, OAuth setup, backend server, or telemetry required.

## Features

- **Automatic Multi-Account Detection**: Monitors all signed-in Gmail sessions simultaneously.
- **Unified Inbox & Account Tabs**: Switch between an aggregated timeline and individual account tabs, with per-tab and global unread badge counts.
- **Sandboxed Email Viewer**: Read HTML and plain-text emails inline with styles, remote images, and attachment listings inside an isolated iframe.
- **Quick Mailbox Actions**: Mark as read/unread, archive, move to trash, mark as spam, or open the thread directly in Gmail.
- **Configurable Notifications**: Choose between `all` (banner + chime), `sound-only`, `visual-only`, or `none`, with built-in test controls in Options.
- **Themes & Account Muting**: Supports Light, Dark, and System themes, plus per-account muting to silence specific mailboxes.

## Architecture

OmniMail separates the React UI from background polling, storage, and Gmail session access:

```mermaid
flowchart TD
    User([User / Browser]) -->|Opens| Popup[Popup UI - React / Tailwind]
    User -->|Configures| Options[Options Page]

    subgraph Extension Runtime
        Popup <-->|Runtime Messaging| Background[Background Worker / Event Page]
        Options <-->|Reads & Writes| Storage[(storage.local / storage.session)]
        Background <--> Storage
        Background -->|Chromium MV3 Audio| Offscreen[Offscreen Document]
        Background -->|Badge & Alerts| Notifications[Browser Notifications API]
    end

    subgraph Browser Gmail Session
        Background -->|Atom Feed & RFC 822| GmailFeed["Gmail Session (/u/0..n/)"]
        Background -.->|Same-Origin Fallback| GmailTabBridge[Active Gmail Tab]
    end
```

- **Popup & Options UI**: Built with React 19, TypeScript, Tailwind CSS, and Lucide icons.
- **Background Worker**: Schedules periodic checks via `alarms`, parses Atom feeds and MIME messages, updates extension badges, and dispatches notifications.
- **Offscreen Document**: Handles notification chime playback under Chromium Manifest V3 restrictions.
- **Local Storage**: Stores preferences, unread message cache, and temporary notification-to-URL mappings exclusively on your device.

## Development & Installation

### Prerequisites

- Node.js >= 18
- npm

### Build Commands

```bash
git clone https://github.com/felipemelozx/OmniMail.git
cd OmniMail
npm ci
```

Build or package for your target browser:

```bash
# Build for Chrome, Brave, or Edge (outputs to dist-chrome/)
npm run build:chrome

# Build for Firefox or Zen Browser (outputs to dist-firefox/)
npm run build:firefox

# Build both browser targets
npm run build:all

# Lint the Firefox build with web-ext
npm run lint:firefox

# Build, lint, and generate AMO extension & source ZIPs in release/
npm run package:firefox
```

### Load Unpacked Locally

- **Chrome / Brave / Edge**: Open `chrome://extensions/`, enable **Developer mode**, click **Load unpacked**, and select `dist-chrome/`.
- **Firefox / Zen Browser**: Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `dist-firefox/manifest.json`.

## Configuration

All preferences are available on the extension's Options page and persisted locally:

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `pollIntervalMinutes` | `number` | `1` | Background check interval in minutes (`0.5`, `1`, `2`, or `5`). |
| `notificationMode` | `string` | `'all'` | Alert mode (`'all'`, `'sound-only'`, `'visual-only'`, or `'none'`). |
| `theme` | `string` | `'system'` | UI color scheme (`'light'`, `'dark'`, or `'system'`). |
| `ignoredAccounts` | `string[]` | `[]` | Muted Gmail addresses excluded from email lists and notifications. |

## Privacy & Security

- **100% Local**: No backend server, remote database, analytics, or telemetry.
- **Session-Based**: Uses your browser's existing authenticated Gmail cookies without asking for or storing passwords or OAuth credentials.
- **Sandboxed Rendering**: Email HTML is rendered inside a restricted iframe to isolate message content from extension APIs.

See [PRIVACY.md](PRIVACY.md) for the full privacy policy and [AMO_SUBMISSION.md](AMO_SUBMISSION.md) for Mozilla Add-ons packaging and GitHub Actions release automation details.

## License

Licensed under the MIT License. See [LICENSE](LICENSE) for details.

Created by Felipe Melo.
