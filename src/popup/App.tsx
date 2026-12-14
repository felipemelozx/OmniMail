import React, { useEffect, useState, useMemo } from 'react';
import { ShieldAlert } from 'lucide-react';
import { Header } from './components/Header';
import { AccountTabs } from './components/AccountTabs';
import { EmailList } from './components/EmailList';
import { EmailView } from './components/EmailView';
import { IAccount, IEmail, ISettings, ExtensionDataResponse, EmailActionType } from '../common/types';
import { DEFAULT_SETTINGS } from '../common/storage';

const GMAIL_ORIGIN = 'https://mail.google.com/*';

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

  const loadData = () => {
    setIsLoading(true);
    chrome.runtime.sendMessage({ type: 'GET_DATA' }, (response: ExtensionDataResponse) => {
      if (chrome.runtime.lastError) {
        setIsLoading(false);
        return;
      }
      if (response) {
        setAccounts(response.accounts || []);
        setEmails(response.emails || []);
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
  }, []);

  const handleRefresh = () => {
    setIsLoading(true);
    chrome.runtime.sendMessage({ type: 'REFRESH_NOW' }, (response: ExtensionDataResponse) => {
      if (chrome.runtime.lastError) {
        setIsLoading(false);
        return;
      }
      if (response) {
        setAccounts(response.accounts || []);
        setEmails(response.emails || []);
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
    if (data.emails) setEmails(data.emails);
    if (data.accounts) setAccounts(data.accounts);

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
