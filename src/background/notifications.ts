import { IEmail, ISettings } from '../common/types';

// Map notification ID to destination URL
const notificationUrls = new Map<string, string>();

export async function notifyNewEmails(
  newEmails: IEmail[],
  settings: ISettings
): Promise<void> {
  if (!settings.notificationsEnabled || newEmails.length === 0) {
    return;
  }

  // If there's 1 or 2 new emails, notify individually with rich snippet
  if (newEmails.length <= 2) {
    for (const email of newEmails) {
      const notifId = `email_${email.id}_${Date.now()}`;
      notificationUrls.set(notifId, email.link);

      try {
        await chrome.notifications.create(notifId, {
          type: 'basic',
          iconUrl: 'icons/icon-128.png',
          title: `${email.authorName || 'Novo e-mail'} (${email.accountEmail})`,
          message: email.title || 'Sem assunto',
          contextMessage: email.summary ? email.summary.slice(0, 80) : undefined,
          priority: 2,
          requireInteraction: false,
          buttons: [
            { title: 'Abrir no Gmail' }
          ]
        });
      } catch (err) {
        console.error('Error creating notification:', err);
      }
    }
  } else {
    // If there are 3 or more new emails at once, show an aggregated summary
    const notifId = `emails_batch_${Date.now()}`;
    const firstLink = newEmails[0].link;
    notificationUrls.set(notifId, firstLink);

    try {
      await chrome.notifications.create(notifId, {
        type: 'basic',
        iconUrl: 'icons/icon-128.png',
        title: `${newEmails.length} novos e-mails recebidos`,
        message: `${newEmails[0].authorName}: ${newEmails[0].title}`,
        contextMessage: `+ ${newEmails.length - 1} outras mensagens não lidas`,
        priority: 2,
        requireInteraction: false,
        buttons: [
          { title: 'Abrir Caixa de Entrada' }
        ]
      });
    } catch (err) {
      console.error('Error creating batch notification:', err);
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
