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
    <header className="flex items-center justify-between px-4 py-3 bg-white dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-700 shadow-sm select-none">
      <div className="flex items-center space-x-2.5">
        <div className="w-8 h-8 rounded-lg bg-red-500 text-white flex items-center justify-center shadow-sm">
          <Mail className="w-4 h-4" />
        </div>
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="font-semibold text-sm text-gray-800 dark:text-zinc-100 leading-tight">
              Gmail Checker
            </h1>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 text-xs font-bold bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-400 rounded-full">
                {unreadCount}
              </span>
            )}
          </div>
          <p className="text-[11px] text-gray-500 dark:text-zinc-400">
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
          className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-red-500' : ''}`} />
        </button>

        <button
          onClick={onOpenGmail}
          title="Abrir o Gmail"
          className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 transition"
        >
          <ExternalLink className="w-4 h-4" />
        </button>

        <button
          onClick={onOpenSettings}
          title="Configurações"
          className="p-1.5 rounded-md hover:bg-gray-100 dark:hover:bg-zinc-700 text-gray-600 dark:text-zinc-300 transition"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
