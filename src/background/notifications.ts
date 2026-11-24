import { IEmail, ISettings, NotificationMode } from '../common/types';

// Map notification ID to destination URL
const notificationUrls = new Map<string, string>();

/**
 * Play a synthesized audio chime via Web Audio API.
 * Works natively in Firefox background pages or via Chrome Offscreen Document.
 */
export async function playNotificationSound(): Promise<void> {
  // If running in an environment with direct AudioContext (e.g. Firefox event/background page)
  if (typeof window !== 'undefined' && (window.AudioContext || (window as any).webkitAudioContext)) {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      const now = ctx.currentTime;

      // Tone 1: 587.33 Hz (D5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0.25, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      // Tone 2: 880 Hz (A5)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.1);
      gain2.gain.setValueAtTime(0.3, now + 0.1);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.55);
      return;
    } catch {
      // Fallback to offscreen
    }
  }

  // Chrome MV3 Service Worker (uses chrome.offscreen)
  if (chrome.offscreen) {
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
  // Always use absolute chrome-extension:// URL for Chrome icon compatibility
  const iconUrl = chrome.runtime.getURL('icons/icon-128.png');

  try {
    // Attempt with action buttons
    await chrome.notifications.create(notifId, {
      type: 'basic',
      iconUrl,
      title: options.title,
      message: options.message,
      contextMessage: options.contextMessage,
      priority: 2,
      buttons: [{ title: 'Abrir no Gmail' }],
    });
  } catch {
    try {
      // Fallback without buttons (for Linux notification servers that reject action buttons)
      await chrome.notifications.create(notifId, {
        type: 'basic',
        iconUrl,
        title: options.title,
        message: options.message,
        priority: 2,
      });
    } catch (err) {
      console.error('Failed to create notification:', err);
    }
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
        notificationUrls.set(notifId, email.link);

        await createDesktopNotification(notifId, {
          title: `${email.authorName || 'Novo e-mail'} (${email.accountEmail})`,
          message: email.title || 'Sem assunto',
          contextMessage: email.summary ? email.summary.slice(0, 80) : undefined,
        });
      }
    } else {
      const notifId = `emails_batch_${Date.now()}`;
      notificationUrls.set(notifId, newEmails[0].link);

      await createDesktopNotification(notifId, {
        title: `${newEmails.length} novos e-mails recebidos`,
        message: `${newEmails[0].authorName}: ${newEmails[0].title}`,
        contextMessage: `+ ${newEmails.length - 1} outras mensagens não lidas`,
      });
    }
  }
}

export function handleNotificationClick(notifId: string): void {
  const url = notificationUrls.get(notifId);
  if (url) {
    chrome.tabs.create({ url });
    chrome.notifications.clear(notifId);
    notificationUrls.delete(notifId);
  }
}

export function handleNotificationButtonClick(notifId: string, _buttonIndex: number): void {
  handleNotificationClick(notifId);
}
