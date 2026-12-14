import {
  getSettings,
  saveSettings,
  getStoredAccounts,
  getStoredEmails,
  saveStoredAccounts,
  saveStoredEmails,
  getSeenEmailIds,
  saveSeenEmailIds,
  saveLastCheckTime,
  getLastCheckTime,
} from '../common/storage';
import { checkAllAccounts } from './gmailService';
import { updateBadge } from './badge';
import {
  notifyNewEmails,
  playNotificationSound,
  handleNotificationClick,
  handleNotificationButtonClick,
} from './notifications';
import { ExtensionMessage, ExtensionDataResponse, IEmail, EmailActionType } from '../common/types';
import { fetchEmailBody, performEmailAction } from './gmailActions';

/** Mirror a successful Gmail action into local storage + badge (no full refresh needed). */
async function applyLocalAction(
  emailId: string,
  action: EmailActionType
): Promise<{ emails: IEmail[]; accounts: Awaited<ReturnType<typeof getStoredAccounts>> }> {
  const [emails, accounts, settings] = await Promise.all([getStoredEmails(), getStoredAccounts(), getSettings()]);
  const target = emails.find((e) => e.id === emailId);
  if (!target) return { emails, accounts };

  const account = accounts.find((a) => a.email === target.accountEmail);
  const wasUnread = !target.isRead;
  let nextEmails = emails;

  if (action === 'read') {
    target.isRead = true;
    if (account && wasUnread) account.unreadCount = Math.max(0, account.unreadCount - 1);
  } else if (action === 'unread') {
    target.isRead = false;
    if (account && !wasUnread) account.unreadCount += 1;
  } else {
    nextEmails = emails.filter((e) => e.id !== emailId);
    if (account && wasUnread) account.unreadCount = Math.max(0, account.unreadCount - 1);
  }

  await Promise.all([saveStoredEmails(nextEmails), saveStoredAccounts(accounts)]);
  const totalUnread = accounts
    .filter((a) => !settings.ignoredAccounts.includes(a.email))
    .reduce((sum, a) => sum + (a.unreadCount || 0), 0);
  await updateBadge(totalUnread);

  return { emails: nextEmails, accounts };
}

const ALARM_NAME = 'GMAIL_CHECK_ALARM';
let isChecking = false;

async function setupNetRules(): Promise<void> {
  if (!chrome.declarativeNetRequest) return;
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: [1001],
      addRules: [
        {
          id: 1001,
          priority: 1,
          action: {
            type: 'modifyHeaders' as chrome.declarativeNetRequest.RuleActionType,
            requestHeaders: [
              {
                header: 'Origin',
                operation: 'remove' as chrome.declarativeNetRequest.HeaderOperation,
              },
              {
                header: 'Referer',
                operation: 'set' as chrome.declarativeNetRequest.HeaderOperation,
                value: 'https://mail.google.com/',
              },
            ],
          },
          condition: {
            urlFilter: '||mail.google.com/mail/*',
            resourceTypes: ['xmlhttprequest' as chrome.declarativeNetRequest.ResourceType],
          },
        },
      ],
    });
  } catch (err) {
    console.warn('DeclarativeNetRequest setup warning:', err);
  }
}

// Ensure rules are registered immediately
setupNetRules();

async function setupAlarm(intervalMinutes: number): Promise<void> {
  const period = Math.max(0.5, intervalMinutes || 1);
  await chrome.alarms.clear(ALARM_NAME);
  chrome.alarms.create(ALARM_NAME, {
    periodInMinutes: period,
    delayInMinutes: 0.1,
  });
}

export async function performCheck(): Promise<{
  accounts: any[];
  emails: IEmail[];
}> {
  if (isChecking) {
    const [accs, ems] = await Promise.all([getStoredAccounts(), getStoredEmails()]);
    return { accounts: accs, emails: ems };
  }

  isChecking = true;
  try {
    const settings = await getSettings();
    const { accounts, emails } = await checkAllAccounts(settings);

    // Compute total unread count for badge
    const totalUnread = accounts.reduce((acc, curr) => {
      if (settings.ignoredAccounts.includes(curr.email)) return acc;
      return acc + (curr.unreadCount || 0);
    }, 0);

    await updateBadge(totalUnread);

    // Detect new email notifications
    const seenIds = await getSeenEmailIds();
    const isFirstRun = seenIds.length === 0;

    const currentIds = emails.map((e) => e.id);
    const newEmails = emails.filter((e) => !seenIds.includes(e.id));

    if (!isFirstRun && newEmails.length > 0) {
      await notifyNewEmails(newEmails, settings);
    }

    // Update seen IDs
    const updatedSeenIds = Array.from(new Set([...seenIds, ...currentIds]));
    await saveSeenEmailIds(updatedSeenIds);

    // Save state
    await saveStoredAccounts(accounts);
    await saveStoredEmails(emails);
    await saveLastCheckTime(Date.now());

    return { accounts, emails };
  } catch (err) {
    console.error('Error during Gmail check:', err);
    const [accs, ems] = await Promise.all([getStoredAccounts(), getStoredEmails()]);
    return { accounts: accs, emails: ems };
  } finally {
    isChecking = false;
  }
}

// Background startup and lifecycle
chrome.runtime.onInstalled.addListener(async () => {
  await setupNetRules();
  const settings = await getSettings();
  await setupAlarm(settings.pollIntervalMinutes);
  await performCheck();
});

chrome.runtime.onStartup.addListener(async () => {
  await setupNetRules();
  const settings = await getSettings();
  await setupAlarm(settings.pollIntervalMinutes);
  await performCheck();
});

// Periodic alarm handler
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await performCheck();
  }
});

// Notification click events (onButtonClicked is not supported on Firefox)
chrome.notifications.onClicked.addListener(handleNotificationClick);
chrome.notifications.onButtonClicked?.addListener(handleNotificationButtonClick);

// Message listener for popup & options UI
chrome.runtime.onMessage.addListener(
  (
    message: ExtensionMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: any) => void
  ) => {
    (async () => {
      try {
        if (message.type === 'GET_DATA') {
          const [accounts, emails, lastUpdated] = await Promise.all([
            getStoredAccounts(),
            getStoredEmails(),
            getLastCheckTime(),
          ]);

          const response: ExtensionDataResponse = {
            accounts,
            emails,
            lastUpdated,
            isLoading: isChecking,
          };
          sendResponse(response);
          return;
        }

        if (message.type === 'REFRESH_NOW') {
          const { accounts, emails } = await performCheck();
          const response: ExtensionDataResponse = {
            accounts,
            emails,
            lastUpdated: Date.now(),
            isLoading: false,
          };
          sendResponse(response);
          return;
        }

        if (message.type === 'GET_SETTINGS') {
          const settings = await getSettings();
          sendResponse(settings);
          return;
        }

        if (message.type === 'UPDATE_SETTINGS') {
          const updated = await saveSettings(message.payload);
          if (message.payload.pollIntervalMinutes !== undefined) {
            await setupAlarm(updated.pollIntervalMinutes);
          }
          sendResponse(updated);
          return;
        }

        if (message.type === 'PLAY_TEST_SOUND') {
          await playNotificationSound();
          sendResponse({ success: true });
          return;
        }

        if (message.type === 'MARK_AS_READ_LOCAL') {
          const emails = await getStoredEmails();
          const target = emails.find((e) => e.id === message.payload.emailId);
          if (target) {
            target.isRead = true;
            await saveStoredEmails(emails);
          }
          sendResponse({ success: true });
          return;
        }

        if (message.type === 'GET_EMAIL_BODY') {
          const emails = await getStoredEmails();
          const target = emails.find((e) => e.id === message.payload.emailId);
          if (!target) throw new Error('Email não encontrado.');
          const body = await fetchEmailBody(target);
          sendResponse(body);
          return;
        }

        if (message.type === 'EMAIL_ACTION') {
          const emails = await getStoredEmails();
          const target = emails.find((e) => e.id === message.payload.emailId);
          if (!target) throw new Error('Email não encontrado.');
          await performEmailAction(target, message.payload.action);
          const updated = await applyLocalAction(target.id, message.payload.action);
          sendResponse({ success: true, ...updated });
          return;
        }

        sendResponse({ error: 'Unknown message type' });
      } catch (err: any) {
        console.error('Error handling extension message:', err);
        sendResponse({ error: err?.message || 'Internal error' });
      }
    })();

    return true; // Keep message channel open for async response
  }
);
