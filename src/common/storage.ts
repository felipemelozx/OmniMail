import { ISettings, IAccount, IEmail } from './types';

export const DEFAULT_SETTINGS: ISettings = {
  pollIntervalMinutes: 1,
  notificationMode: 'all',
  notificationsEnabled: true,
  soundEnabled: true,
  theme: 'system',
  ignoredAccounts: [],
};

const STORAGE_KEYS = {
  SETTINGS: 'gmail_checker_settings',
  ACCOUNTS: 'gmail_checker_accounts',
  EMAILS: 'gmail_checker_emails',
  SEEN_IDS: 'gmail_checker_seen_ids',
  LAST_CHECK: 'gmail_checker_last_check',
};

export async function getSettings(): Promise<ISettings> {
  try {
    const res = await chrome.storage.local.get(STORAGE_KEYS.SETTINGS);
    return { ...DEFAULT_SETTINGS, ...(res[STORAGE_KEYS.SETTINGS] || {}) };
  } catch (err) {
    console.error('Error reading settings from storage:', err);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Partial<ISettings>): Promise<ISettings> {
  const current = await getSettings();
  const updated = { ...current, ...settings };
  await chrome.storage.local.set({ [STORAGE_KEYS.SETTINGS]: updated });
  return updated;
}

export async function getStoredAccounts(): Promise<IAccount[]> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.ACCOUNTS);
  return (res[STORAGE_KEYS.ACCOUNTS] as IAccount[]) || [];
}

export async function saveStoredAccounts(accounts: IAccount[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.ACCOUNTS]: accounts });
}

export async function getStoredEmails(): Promise<IEmail[]> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.EMAILS);
  return (res[STORAGE_KEYS.EMAILS] as IEmail[]) || [];
}

export async function saveStoredEmails(emails: IEmail[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.EMAILS]: emails });
}

export async function getSeenEmailIds(): Promise<string[]> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.SEEN_IDS);
  return (res[STORAGE_KEYS.SEEN_IDS] as string[]) || [];
}

export async function saveSeenEmailIds(ids: string[]): Promise<void> {
  // Keep only the most recent 1000 IDs to avoid unbounded growth
  const trimmed = ids.slice(-1000);
  await chrome.storage.local.set({ [STORAGE_KEYS.SEEN_IDS]: trimmed });
}

export async function getLastCheckTime(): Promise<number> {
  const res = await chrome.storage.local.get(STORAGE_KEYS.LAST_CHECK);
  return (res[STORAGE_KEYS.LAST_CHECK] as number) || 0;
}

export async function saveLastCheckTime(time: number): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.LAST_CHECK]: time });
}
