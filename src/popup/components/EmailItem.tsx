import React from 'react';
import { IEmail } from '../../common/types';
import { ChevronRight } from 'lucide-react';

interface EmailItemProps {
  email: IEmail;
  showAccountBadge: boolean;
  onSelect: (emailId: string) => void;
}

export const formatEmailTime = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
};

export const getAvatarColor = (name: string) => {
  const colors = ['bg-blue-500', 'bg-green-500', 'bg-purple-500', 'bg-amber-500', 'bg-rose-500', 'bg-teal-500'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export const EmailItem: React.FC<EmailItemProps> = ({ email, showAccountBadge, onSelect }) => {
  const initial = email.authorName ? email.authorName.charAt(0).toUpperCase() : '?';

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(email.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(email.id);
        }
      }}
      className={`border-b border-gray-100 dark:border-zinc-800 transition-colors cursor-pointer hover:bg-gray-100/70 dark:hover:bg-zinc-800/40 bg-white dark:bg-zinc-900 focus:outline-none focus-visible:bg-gray-100 dark:focus-visible:bg-zinc-800 ${
        email.isRead ? 'opacity-60' : ''
      }`}
    >
      <div className="p-3.5 flex items-start space-x-3.5">
        <div
          className={`w-9 h-9 rounded-full ${getAvatarColor(
            email.authorName
          )} text-white flex-shrink-0 flex items-center justify-center font-bold text-sm shadow-xs mt-0.5`}
        >
          {initial}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between mb-0.5">
            <span
              className={`text-sm truncate ${
                email.isRead ? 'font-normal text-gray-700 dark:text-zinc-300' : 'font-semibold text-gray-900 dark:text-white'
              }`}
            >
              {email.authorName}
            </span>
            <span className="text-xs text-gray-400 dark:text-zinc-500 flex-shrink-0 ml-2 font-normal">
              {formatEmailTime(email.issued)}
            </span>
          </div>

          <h3
            className={`text-[13.5px] truncate leading-snug ${
              email.isRead ? 'text-gray-600 dark:text-zinc-400 font-normal' : 'text-gray-900 dark:text-zinc-100 font-medium'
            }`}
          >
            {email.title || '(Sem assunto)'}
          </h3>

          <p className="text-xs text-gray-500 dark:text-zinc-400 truncate mt-1 leading-normal">
            {email.summary || 'Nenhuma prévia disponível'}
          </p>

          {showAccountBadge && (
            <div className="mt-1.5">
              <span className="inline-block px-2 py-0.5 text-[10px] font-medium bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 rounded-md">
                {email.accountEmail}
              </span>
            </div>
          )}
        </div>

        <div className="flex-shrink-0 text-gray-400 dark:text-zinc-500 pt-1">
          <ChevronRight className="w-4 h-4" />
        </div>
      </div>
    </div>
  );
};
