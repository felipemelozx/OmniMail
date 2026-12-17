import React, { useEffect, useRef, useState, useMemo } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Header } from './components/Header';
import { AccountTabs } from './components/AccountTabs';
import { EmailList } from './components/EmailList';
import { EmailView } from './components/EmailView';
import { IAccount, IEmail, ISettings, ExtensionDataResponse, EmailActionType } from '../common/types';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../common/storage';

const GMAIL_ORIGIN = 'https://mail.google.com/*';
const STALE_AFTER_MS = 15 * 1000;

export const App: React.FC = () => {
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [emails, setEmails] = useState<IEmail[]>([]);
  const [settings, setSettings] = useState<ISettings>(DEFAULT_SETTINGS);
  const [selectedAccount, setSelectedAccount] = useState<string | 'all'>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [viewingEmailId, setViewingEmailId] = useState<string | null>(null);
  const [hasHostPermission, setHasHostPermission] = useState<boolean>(true);

  // Apply dark mode theme
  useEffect(() => {
    const isDark =
      settings.theme === 'dark' ||
      (settings.theme === 'system' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);

    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [settings.theme]);

  // Emails read during this popup session: kept (dimmed) in the list until the user refreshes
  const sessionReadRef = useRef<Map<string, IEmail>>(new Map());

  /** Merge persisted unread emails with emails read during this session. */
  const mergeWithSessionRead = (stored: IEmail[]): IEmail[] => {
    const storedIds = new Set(stored.map((e) => e.id));
    const kept = Array.from(sessionReadRef.current.values()).filter((e) => !storedIds.has(e.id));
    return [...stored, ...kept].sort(
      (a, b) => new Date(b.issued).getTime() - new Date(a.issued).getTime()
    );
  };

  const applyData = (data: { accounts?: IAccount[]; emails?: IEmail[] }, resetSession = false) => {
    if (resetSession) sessionReadRef.current.clear();
    if (data.accounts) setAccounts(data.accounts);
    if (data.emails) setEmails(mergeWithSessionRead(data.emails));
  };

  const silentRefreshIfStale = (lastUpdated: number) => {
    if (Date.now() - (lastUpdated || 0) < STALE_AFTER_MS) return;
    chrome.runtime.sendMessage({ type: 'REFRESH_NOW' }, (response: ExtensionDataResponse) => {
      if (chrome.runtime.lastError || !response) return;
      applyData(response);
    });
  };

  const loadData = () => {
    setIsLoading(true);
    chrome.runtime.sendMessage({ type: 'GET_DATA' }, (response: ExtensionDataResponse) => {
      if (chrome.runtime.lastError) {
        setIsLoading(false);
        return;
      }
      if (response) {
        applyData(response);
        silentRefreshIfStale(response.lastUpdated);
      }
      setIsLoading(false);
    });

    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (res: ISettings) => {
      if (chrome.runtime.lastError) return;
      if (res) {
        setSettings(res);
      }
    });
  };

  useEffect(() => {
    if (chrome.permissions?.contains) {
      chrome.permissions
        .contains({ origins: [GMAIL_ORIGIN] })
        .then((granted) => setHasHostPermission(granted))
        .catch(() => setHasHostPermission(true));
    }
    loadData();

    // Live updates when the background script changes stored data
    const onChanged = (changes: { [key: string]: chrome.storage.StorageChange }, area: string) => {
      if (area !== 'local') return;
      const next: { accounts?: IAccount[]; emails?: IEmail[] } = {};
      if (changes[STORAGE_KEYS.ACCOUNTS]) next.accounts = (changes[STORAGE_KEYS.ACCOUNTS].newValue as IAccount[]) || [];
      if (changes[STORAGE_KEYS.EMAILS]) next.emails = (changes[STORAGE_KEYS.EMAILS].newValue as IEmail[]) || [];
      if (next.accounts || next.emails) applyData(next);
      if (changes[STORAGE_KEYS.SETTINGS]) {
        setSettings({ ...DEFAULT_SETTINGS, ...(changes[STORAGE_KEYS.SETTINGS].newValue || {}) });
      }
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefresh = () => {
    setIsLoading(true);
    chrome.runtime.sendMessage({ type: 'REFRESH_NOW' }, (response: ExtensionDataResponse) => {
      if (chrome.runtime.lastError) {
        setIsLoading(false);
        return;
      }
      if (response) {
        applyData(response, true);
      }
      setIsLoading(false);
    });
  };

  const handleRequestHostPermission = async () => {
    if (!chrome.permissions?.request) return;
    try {
      const granted = await chrome.permissions.request({ origins: [GMAIL_ORIGIN] });
      setHasHostPermission(granted);
      if (granted) {
        handleRefresh();
      }
    } catch {
      // ignore
    }
  };

  const handleOpenGmail = () => {
    let url = 'https://mail.google.com/mail/u/0/#inbox';
    if (selectedAccount !== 'all') {
      const targetAcc = accounts.find((a) => a.email === selectedAccount);
      if (targetAcc) {
        url = `https://mail.google.com/mail/u/${targetAcc.index}/#inbox`;
      }
    }
    chrome.tabs.create({ url });
  };

  const handleOpenSettings = () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL('src/options/index.html') });
    }
  };

  // Filtered emails based on current tab selection
  const filteredEmails = useMemo(() => {
    return emails.filter((email) => {
      if (selectedAccount === 'all') return true;
      return email.accountEmail === selectedAccount;
    });
  }, [emails, selectedAccount]);

  // Compute total unread for currently active filter
  const activeUnreadCount = filteredEmails.filter((e) => !e.isRead).length;

  // Selected email for reading
  const viewingEmailIndex = filteredEmails.findIndex((e) => e.id === viewingEmailId);
  const viewingEmail = viewingEmailIndex !== -1 ? filteredEmails[viewingEmailIndex] : emails.find((e) => e.id === viewingEmailId) || null;

  const handlePrevEmail = () => {
    if (viewingEmailIndex > 0) {
      setViewingEmailId(filteredEmails[viewingEmailIndex - 1].id);
    }
  };

  const handleNextEmail = () => {
    if (viewingEmailIndex !== -1 && viewingEmailIndex < filteredEmails.length - 1) {
      setViewingEmailId(filteredEmails[viewingEmailIndex + 1].id);
    }
  };

  const handleActionDone = (
    action: EmailActionType,
    data: { emails: IEmail[]; accounts: IAccount[] }
  ) => {
    if (data.accounts) setAccounts(data.accounts);

    if (action === 'read' || action === 'unread') {
      // Keep the email in this session's list (dimmed when read); refresh/reopen drops it
      const current = emails.find((e) => e.id === viewingEmailId);
      if (current) {
        if (action === 'read') sessionReadRef.current.set(current.id, { ...current, isRead: true });
        else sessionReadRef.current.delete(current.id);
        const updated = { ...current, isRead: action === 'read' };
        setEmails((prev) => {
          const exists = prev.some((e) => e.id === updated.id);
          return exists ? prev.map((e) => (e.id === updated.id ? updated : e)) : [updated, ...prev];
        });
      }
    } else {
      if (viewingEmailId) sessionReadRef.current.delete(viewingEmailId);
      setEmails((prev) => prev.filter((e) => e.id !== viewingEmailId));
    }

    // If archived, trashed, or marked as spam, navigate to next or previous email, or close view
    if (action === 'archive' || action === 'trash' || action === 'spam') {
      if (viewingEmailIndex !== -1) {
        if (viewingEmailIndex < filteredEmails.length - 1) {
          setViewingEmailId(filteredEmails[viewingEmailIndex + 1].id);
        } else if (viewingEmailIndex > 0) {
          setViewingEmailId(filteredEmails[viewingEmailIndex - 1].id);
        } else {
          setViewingEmailId(null);
        }
      } else {
        setViewingEmailId(null);
      }
    }
  };

  return (
    <div className="flex flex-col h-full w-full bg-white dark:bg-zinc-900 overflow-hidden min-h-0">
      {viewingEmail ? (
        <EmailView
          email={viewingEmail}
          position={viewingEmailIndex !== -1 ? viewingEmailIndex : 0}
          total={filteredEmails.length || 1}
          onBack={() => setViewingEmailId(null)}
          onPrev={handlePrevEmail}
          onNext={handleNextEmail}
          onActionDone={handleActionDone}
        />
      ) : (
        <>
          <Header
            unreadCount={activeUnreadCount}
            isLoading={isLoading}
            onRefresh={handleRefresh}
            onOpenGmail={handleOpenGmail}
            onOpenSettings={handleOpenSettings}
          />

          {!hasHostPermission && (
            <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200 flex-shrink-0">
              <div className="flex items-center space-x-2 min-w-0">
                <ShieldAlert className="w-4 h-4 flex-shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="leading-snug">
                  Permissão para <strong>mail.google.com</strong> necessária para verificar e-mails.
                </span>
              </div>
              <button
                onClick={handleRequestHostPermission}
                className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-medium whitespace-nowrap flex-shrink-0 transition"
              >
                Permitir
              </button>
            </div>
          )}

          <AccountTabs
            accounts={accounts}
            selectedAccount={selectedAccount}
            onSelectAccount={setSelectedAccount}
            totalUnread={emails.filter((e) => !e.isRead).length}
          />

          <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
            <EmailList
              emails={emails}
              accounts={accounts}
              selectedAccount={selectedAccount}
              isLoading={isLoading}
              onSelectEmail={(id) => setViewingEmailId(id)}
              onOpenGmail={handleOpenGmail}
              onRefresh={handleRefresh}
            />
          </main>

          <footer className="px-4 py-2.5 bg-gray-50 dark:bg-zinc-950 border-t border-gray-200 dark:border-zinc-800 flex items-center justify-between text-xs text-gray-500 dark:text-zinc-400 select-none flex-shrink-0">
            <span>OmniMail v1.0.0</span>
            <button
              onClick={handleOpenGmail}
              className="text-red-600 dark:text-red-400 hover:underline font-medium"
            >
              Ir para Caixa de Entrada
            </button>
          </footer>
        </>
      )}
    </div>
  );
};
