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
  getReadTombstones,
  saveReadTombstones,
  getPendingActions,
  savePendingActions,
  READ_TOMBSTONE_TTL_MS,
} from '../common/storage';
import { checkAllAccounts } from './gmailService';
import { updateBadge } from './badge';
import {
  notifyNewEmails,
  playNotificationSound,
  handleNotificationClick,
  handleNotificationButtonClick,
} from './notifications';
import { ExtensionMessage, ExtensionDataResponse, IEmail, IAccount, EmailActionType } from '../common/types';
import { fetchEmailBody, performEmailAction } from './gmailActions';

/** Serializes read-modify-write cycles on shared storage (service worker is single-threaded but async). */
let storageLock: Promise<unknown> = Promise.resolve();
function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = storageLock.then(fn, fn);
  storageLock = run.catch(() => undefined);
  return run;
}

async function totalUnreadFor(accounts: IAccount[]): Promise<number> {
  const settings = await getSettings();
  return accounts
    .filter((a) => !settings.ignoredAccounts.includes(a.email))
    .reduce((sum, a) => sum + (a.unreadCount || 0), 0);
}

/** Apply an action to local storage + badge immediately (optimistic, before Gmail confirms). */
function applyLocalAction(
  target: IEmail,
  action: EmailActionType
): Promise<{ emails: IEmail[]; accounts: IAccount[] }> {
  return withLock(async () => {
    const [stored, accounts, tombstones] = await Promise.all([
      getStoredEmails(),
      getStoredAccounts(),
      getReadTombstones(),
    ]);
    const account = accounts.find((a) => a.email === target.accountEmail);
    const existing = stored.find((e) => e.id === target.id);
    let emails = stored;

    if (action === 'unread') {
      delete tombstones[target.id];
      if (!existing) {
        emails = [{ ...target, isRead: false }, ...stored].sort(
          (a, b) => new Date(b.issued).getTime() - new Date(a.issued).getTime()
        );
        if (account) account.unreadCount += 1;
      } else if (existing.isRead) {
        existing.isRead = false;
        if (account) account.unreadCount += 1;
      }
    } else {
      // read / archive / trash / spam all remove the email from the persisted unread list
      if (existing) {
        emails = stored.filter((e) => e.id !== target.id);
        if (account) account.unreadCount = Math.max(0, account.unreadCount - 1);
      }
      if (action === 'read') tombstones[target.id] = Date.now() + READ_TOMBSTONE_TTL_MS;
    }

    await Promise.all([saveStoredEmails(emails), saveStoredAccounts(accounts), saveReadTombstones(tombstones)]);
    await updateBadge(await totalUnreadFor(accounts));
    return { emails, accounts };
  });
}

const MAX_ACTION_ATTEMPTS = 5;
let isFlushing = false;

function enqueuePending(email: IEmail, action: EmailActionType): Promise<void> {
  return withLock(async () => {
    const list = (await getPendingActions()).filter((p) => p.email.id !== email.id);
    list.push({ email, action, attempts: 0 });
    await savePendingActions(list);
  });
}

function dropPending(emailId: string): Promise<void> {
  return withLock(async () => {
    const list = await getPendingActions();
    await savePendingActions(list.filter((p) => p.email.id !== emailId));
  });
}

/** Push queued Gmail actions; failures stay queued and are retried (alarm / startup / next check). */
async function flushPendingActions(): Promise<void> {
  if (isFlushing) return;
  isFlushing = true;
  try {
    const snapshot = await getPendingActions();
    for (const item of snapshot) {
      let ok = false;
      try {
        await performEmailAction(item.email, item.action);
        ok = true;
      } catch (err) {
        console.warn('Pending Gmail action failed, will retry:', err);
      }
      await withLock(async () => {
        const list = await getPendingActions();
        const idx = list.findIndex((p) => p.email.id === item.email.id && p.action === item.action);
        if (idx === -1) return;
        if (ok) list.splice(idx, 1);
        else {
          list[idx].attempts += 1;
          if (list[idx].attempts >= MAX_ACTION_ATTEMPTS) list.splice(idx, 1);
        }
        await savePendingActions(list);
      });
    }
  } finally {
    isFlushing = false;
  }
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
    await flushPendingActions();
    const settings = await getSettings();
    const checked = await checkAllAccounts(settings);
    const accounts = checked.accounts;

    // Hide emails recently marked as read (Gmail/Atom may lag behind our action)
    const tombstones = await getReadTombstones();
    const emails = checked.emails.filter((e) => !tombstones[e.id]);
    const hidden = checked.emails.filter((e) => tombstones[e.id]);
    for (const h of hidden) {
      const acc = accounts.find((a) => a.email === h.accountEmail);
      if (acc) acc.unreadCount = Math.max(0, acc.unreadCount - 1);
    }
    await saveReadTombstones(tombstones);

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

    // Save state (re-filter against tombstones created while the check was running)
    await withLock(async () => {
      const fresh = await getReadTombstones();
      const finalEmails = emails.filter((e) => !fresh[e.id]);
      const removed = emails.length - finalEmails.length;
      if (removed > 0) {
        for (const e of emails.filter((x) => fresh[x.id])) {
          const acc = accounts.find((a) => a.email === e.accountEmail);
          if (acc) acc.unreadCount = Math.max(0, acc.unreadCount - 1);
        }
        await updateBadge(await totalUnreadFor(accounts));
      }
      await saveStoredAccounts(accounts);
      await saveStoredEmails(finalEmails);
      await saveLastCheckTime(Date.now());
    });

    const [finalAccounts, finalEmails] = await Promise.all([getStoredAccounts(), getStoredEmails()]);
    return { accounts: finalAccounts, emails: finalEmails };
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
    await flushPendingActions();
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

        if (message.type === 'GET_EMAIL_BODY') {
          const emails = await getStoredEmails();
          const target = emails.find((e) => e.id === message.payload.emailId) || message.payload.email;
          if (!target) throw new Error('Email não encontrado.');
          const body = await fetchEmailBody(target);
          sendResponse(body);
          return;
        }

        if (message.type === 'EMAIL_ACTION') {
          const { emailId, action } = message.payload;
          const emails = await getStoredEmails();
          const target = emails.find((e) => e.id === emailId) || message.payload.email;
          if (!target) throw new Error('Email não encontrado.');

          if (action === 'read') {
            // Optimistic + durable: apply locally, queue for Gmail, answer right away.
            const updated = await applyLocalAction(target, 'read');
            await enqueuePending(target, 'read');
            sendResponse({ success: true, ...updated });
            await flushPendingActions();
            return;
          }

          // Other actions: a queued read for the same email is superseded
          await dropPending(emailId);
          await performEmailAction(target, action);
          const updated = await applyLocalAction(target, action);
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
