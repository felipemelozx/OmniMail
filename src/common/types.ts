export interface IEmail {
  id: string;
  accountIndex: number;
  accountEmail: string;
  title: string;
  summary: string;
  authorName: string;
  authorEmail: string;
  issued: string; // ISO date string
  link: string;
  isRead?: boolean;
}

export interface IAccount {
  index: number;
  email: string;
  title: string;
  unreadCount: number;
  lastChecked: number;
  status: 'connected' | 'unauthorized' | 'error';
  errorMessage?: string;
}

export interface ISettings {
  pollIntervalMinutes: number;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  theme: 'light' | 'dark' | 'system';
  ignoredAccounts: string[];
}

export const DEFAULT_SETTINGS: ISettings = {
  pollIntervalMinutes: 1,
  notificationsEnabled: true,
  soundEnabled: true,
  theme: 'system',
  ignoredAccounts: [],
};

export type ExtensionMessage =
  | { type: 'GET_DATA' }
  | { type: 'REFRESH_NOW' }
  | { type: 'GET_SETTINGS' }
  | { type: 'UPDATE_SETTINGS'; payload: Partial<ISettings> }
  | { type: 'MARK_AS_READ_LOCAL'; payload: { emailId: string } };

export interface ExtensionDataResponse {
  accounts: IAccount[];
  emails: IEmail[];
  lastUpdated: number;
  isLoading: boolean;
}
