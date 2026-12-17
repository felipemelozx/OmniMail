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

export type NotificationMode = 'all' | 'sound-only' | 'visual-only' | 'none';

export interface ISettings {
  pollIntervalMinutes: number;
  notificationMode: NotificationMode;
  notificationsEnabled: boolean;
  soundEnabled: boolean;
  theme: 'light' | 'dark' | 'system';
  ignoredAccounts: string[];
}

export type EmailActionType = 'read' | 'unread' | 'archive' | 'trash' | 'spam';

/** A Gmail action that was applied locally but still needs to be synced to Gmail. */
export interface IPendingAction {
  email: IEmail;
  action: EmailActionType;
  attempts: number;
}

export interface IEmailAttachment {
  name: string;
  mimeType: string;
  size: number;
  partId: string;
  downloadUrl: string;
}

export interface IEmailBody {
  emailId: string;
  subject: string;
  from: string;
  to: string;
  cc: string;
  date: string;
  html?: string;
  text?: string;
  attachments: IEmailAttachment[];
}

export type ExtensionMessage =
  | { type: 'GET_DATA' }
  | { type: 'REFRESH_NOW' }
  | { type: 'GET_SETTINGS' }
  | { type: 'UPDATE_SETTINGS'; payload: Partial<ISettings> }
  | { type: 'GET_EMAIL_BODY'; payload: { emailId: string; email?: IEmail } }
  | { type: 'EMAIL_ACTION'; payload: { emailId: string; action: EmailActionType; email?: IEmail } }
  | { type: 'PLAY_TEST_SOUND' };

export interface ExtensionDataResponse {
  accounts: IAccount[];
  emails: IEmail[];
  lastUpdated: number;
  isLoading: boolean;
}
