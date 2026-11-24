import React from 'react';
import { IEmail, IAccount } from '../../common/types';
import { EmailItem } from './EmailItem';
import { EmptyState } from './EmptyState';

interface EmailListProps {
  emails: IEmail[];
  accounts: IAccount[];
  selectedAccount: string | 'all';
  isLoading: boolean;
  onMarkAsRead: (emailId: string) => void;
  onOpenEmail: (url: string) => void;
  onOpenGmail: () => void;
  onRefresh: () => void;
}

export const EmailList: React.FC<EmailListProps> = ({
  emails,
  accounts,
  selectedAccount,
  isLoading,
  onMarkAsRead,
  onOpenEmail,
  onOpenGmail,
  onRefresh,
}) => {
  const hasConnectedAccount = accounts.some((a) => a.status === 'connected');

  if (!hasConnectedAccount && !isLoading) {
    const errorAccount = accounts.find((a) => a.errorMessage);
    return (
      <EmptyState
        type="no-accounts"
        errorMessage={errorAccount?.errorMessage}
        onOpenGmail={onOpenGmail}
        onRefresh={onRefresh}
        isLoading={isLoading}
      />
    );
  }

  // Filter emails based on account selection
  const filteredEmails = emails.filter((email) => {
    if (selectedAccount === 'all') return true;
    return email.accountEmail === selectedAccount;
  });

  if (filteredEmails.length === 0) {
    if (isLoading) {
      return <EmptyState type="loading" onOpenGmail={onOpenGmail} onRefresh={onRefresh} isLoading={isLoading} />;
    }
    return <EmptyState type="no-unread" onOpenGmail={onOpenGmail} onRefresh={onRefresh} isLoading={isLoading} />;
  }

  const showAccountBadge = selectedAccount === 'all' && accounts.length > 1;

  return (
    <div className="divide-y divide-gray-100 dark:divide-zinc-800">
      {filteredEmails.map((email) => (
        <EmailItem
          key={email.id}
          email={email}
          showAccountBadge={showAccountBadge}
          onMarkAsRead={onMarkAsRead}
          onOpenEmail={onOpenEmail}
        />
      ))}
    </div>
  );
};
