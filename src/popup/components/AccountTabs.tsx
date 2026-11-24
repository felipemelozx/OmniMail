import React from 'react';
import { IAccount } from '../../common/types';
import { Layers, User } from 'lucide-react';

interface AccountTabsProps {
  accounts: IAccount[];
  selectedAccount: string | 'all';
  onSelectAccount: (accountEmail: string | 'all') => void;
  totalUnread: number;
}

export const AccountTabs: React.FC<AccountTabsProps> = ({
  accounts,
  selectedAccount,
  onSelectAccount,
  totalUnread,
}) => {
  // If no connected accounts, do not render tabs
  const validAccounts = accounts.filter((a) => a.status === 'connected');
  if (validAccounts.length <= 1) {
    return null; // Only show tabs if there are multiple accounts
  }

  const formatShortEmail = (email: string) => {
    const [name, domain] = email.split('@');
    if (!domain) return email;
    return name.length > 12 ? `${name.slice(0, 10)}...` : name;
  };

  return (
    <div className="flex items-center px-3 py-2 bg-gray-100 dark:bg-zinc-800/80 border-b border-gray-200 dark:border-zinc-700 overflow-x-auto space-x-1.5 scrollbar-none text-xs flex-shrink-0">
      <button
        onClick={() => onSelectAccount('all')}
        className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap text-xs ${
          selectedAccount === 'all'
            ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-white shadow-xs'
            : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200 hover:bg-gray-200/60 dark:hover:bg-zinc-700/50'
        }`}
      >
        <Layers className="w-3.5 h-3.5" />
        <span>Todas as contas</span>
        {totalUnread > 0 && (
          <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold bg-red-100 dark:bg-red-900/60 text-red-600 dark:text-red-300">
            {totalUnread}
          </span>
        )}
      </button>

      {validAccounts.map((account) => {
        const isSelected = selectedAccount === account.email;
        return (
          <button
            key={account.email}
            onClick={() => onSelectAccount(account.email)}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg font-medium transition whitespace-nowrap text-xs ${
              isSelected
                ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-white shadow-xs'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200 hover:bg-gray-200/60 dark:hover:bg-zinc-700/50'
            }`}
          >
            <User className="w-3.5 h-3.5 opacity-70" />
            <span>{formatShortEmail(account.email)}</span>
            {account.unreadCount > 0 && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold bg-red-100 dark:bg-red-900/60 text-red-600 dark:text-red-300">
                {account.unreadCount}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
