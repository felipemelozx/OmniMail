import { IEmail, ISettings, NotificationMode } from '../common/types';
import { playDirectChime } from '../common/chimeAudio';

const NOTIF_URLS_KEY = 'omnimail_notification_urls';
const MAX_STORED_NOTIF_URLS = 50;

// In-memory fallback map for notification ID -> destination URL
const notificationUrls = new Map<string, string>();

async function saveNotificationUrl(notifId: string, url: string): Promise<void> {
  notificationUrls.set(notifId, url);
  try {
    const area = chrome.storage?.session ?? chrome.storage?.local;
    if (!area) return;
    const res = await area.get(NOTIF_URLS_KEY);
    const map: Record<string, string> = (res[NOTIF_URLS_KEY] as Record<string, string>) || {};
    map[notifId] = url;
    const entries = Object.entries(map).slice(-MAX_STORED_NOTIF_URLS);
    await area.set({ [NOTIF_URLS_KEY]: Object.fromEntries(entries) });
  } catch {
    // Fallback to in-memory map
  }
}

async function popNotificationUrl(notifId: string): Promise<string | undefined> {
  const memUrl = notificationUrls.get(notifId);
  notificationUrls.delete(notifId);
  try {
    const area = chrome.storage?.session ?? chrome.storage?.local;
    if (!area) return memUrl;
    const res = await area.get(NOTIF_URLS_KEY);
    const map: Record<string, string> = (res[NOTIF_URLS_KEY] as Record<string, string>) || {};
    const storedUrl = map[notifId];
    if (storedUrl) {
      delete map[notifId];
      await area.set({ [NOTIF_URLS_KEY]: map });
    }
    return memUrl || storedUrl;
  } catch {
    return memUrl;
  }
}

/**
 * Play a synthesized audio chime via Web Audio API or HTML5 Audio.
 * Works natively in Firefox/Zen Browser or via Chrome Offscreen Document.
 */
export async function playNotificationSound(): Promise<void> {
  // First attempt direct playback (works in Firefox/Zen Browser event pages & DOM contexts)
  const played = await playDirectChime();
  if (played) return;

  // Chrome MV3 Service Worker (uses chrome.offscreen; dead-code eliminated in Firefox build)
  if (!__IS_FIREFOX__ && chrome.offscreen) {
    try {
      const hasDoc = await chrome.offscreen.hasDocument();
      if (!hasDoc) {
        await chrome.offscreen.createDocument({
          url: 'src/offscreen/index.html',
          reasons: [chrome.offscreen.Reason.AUDIO_PLAYBACK],
          justification: 'Play notification sound for new emails',
        });
      }
      chrome.runtime.sendMessage({
        target: 'offscreen',
        type: 'PLAY_CHIME',
      });
    } catch (err) {
      console.warn('Failed to play chime via offscreen document:', err);
    }
  }
}

/**
 * Creates a desktop notification with absolute icon URL and fallback without buttons.
 */
async function createDesktopNotification(
  notifId: string,
  options: {
    title: string;
    message: string;
    contextMessage?: string;
  }
): Promise<void> {
  // Always use absolute extension URL for icon compatibility
  const iconUrl = chrome.runtime.getURL('icons/icon-128.png');
  const supportsButtons = Boolean(chrome.notifications.onButtonClicked);

  if (supportsButtons) {
    try {
      await chrome.notifications.create(notifId, {
        type: 'basic',
        iconUrl,
        title: options.title,
        message: options.message,
        contextMessage: options.contextMessage,
        priority: 2,
        buttons: [{ title: 'Abrir no Gmail' }],
      });
      return;
    } catch {
      // Fallback below (e.g. Linux notification servers that reject action buttons)
    }
  }

  try {
    const fullMessage = options.contextMessage
      ? `${options.message}\n${options.contextMessage}`
      : options.message;
    await chrome.notifications.create(notifId, {
      type: 'basic',
      iconUrl,
      title: options.title,
      message: fullMessage,
      priority: 2,
    });
  } catch (err) {
    console.error('Failed to create notification:', err);
  }
}

export async function notifyNewEmails(
  newEmails: IEmail[],
  settings: ISettings
): Promise<void> {
  if (newEmails.length === 0) return;

  // Resolve active mode
  let mode: NotificationMode = settings.notificationMode;
  if (!mode) {
    if (!settings.notificationsEnabled) {
      mode = settings.soundEnabled ? 'sound-only' : 'none';
    } else {
      mode = settings.soundEnabled ? 'all' : 'visual-only';
    }
  }

  if (mode === 'none') return;

  // 1. Play sound if mode allows
  if (mode === 'all' || mode === 'sound-only') {
    await playNotificationSound();
  }

  // 2. Show desktop notification if mode allows
  if (mode === 'all' || mode === 'visual-only') {
    if (newEmails.length <= 2) {
      for (const email of newEmails) {
        const notifId = `email_${email.id}_${Date.now()}`;
        await saveNotificationUrl(notifId, email.link);

        await createDesktopNotification(notifId, {
          title: `${email.authorName || 'Novo e-mail'} (${email.accountEmail})`,
          message: email.title || 'Sem assunto',
          contextMessage: email.summary ? email.summary.slice(0, 80) : undefined,
        });
      }
    } else {
      const notifId = `emails_batch_${Date.now()}`;
      await saveNotificationUrl(notifId, newEmails[0].link);

      await createDesktopNotification(notifId, {
        title: `${newEmails.length} novos e-mails recebidos`,
        message: `${newEmails[0].authorName}: ${newEmails[0].title}`,
        contextMessage: `+ ${newEmails.length - 1} outras mensagens não lidas`,
      });
    }
  }
}

export async function handleNotificationClick(notifId: string): Promise<void> {
  const url = await popNotificationUrl(notifId);
  if (url) {
    await chrome.tabs.create({ url });
    await chrome.notifications.clear(notifId);
  }
}

export function handleNotificationButtonClick(notifId: string, _buttonIndex: number): void {
  void handleNotificationClick(notifId);
}
