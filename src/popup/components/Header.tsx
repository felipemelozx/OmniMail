import React from 'react';
import { RefreshCw, ExternalLink, Settings, Mail } from 'lucide-react';

interface HeaderProps {
  unreadCount: number;
  isLoading: boolean;
  onRefresh: () => void;
  onOpenGmail: () => void;
  onOpenSettings: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  unreadCount,
  isLoading,
  onRefresh,
  onOpenGmail,
  onOpenSettings,
}) => {
  return (
    <header className="flex items-center justify-between px-4 py-3 bg-white dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-700 shadow-sm select-none flex-shrink-0">
      <div className="flex items-center space-x-3">
        <div className="w-9 h-9 rounded-lg bg-red-500 text-white flex items-center justify-center shadow-xs">
          <Mail className="w-5 h-5" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="font-semibold text-base text-gray-900 dark:text-zinc-100 leading-tight">
              Gmail Checker
            </h1>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 text-xs font-bold bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400 rounded-full">
                {unreadCount}
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-zinc-400">
            {unreadCount === 0
              ? 'Nenhuma mensagem pendente'
              : `${unreadCount} ${unreadCount === 1 ? 'e-mail não lido' : 'e-mails não lidos'}`}
          </p>
        </div>
      </div>

      <div className="flex items-center space-x-1">
        <button
          onClick={onRefresh}
          disabled={isLoading}
          title="Verificar agora"
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-red-500' : ''}`} />
        </button>

        <button
          onClick={onOpenGmail}
          title="Abrir o Gmail"
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 transition"
        >
          <ExternalLink className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenSettings}
          title="Configurações"
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
