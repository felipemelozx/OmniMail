import React from 'react';
import { CheckCircle2, AlertTriangle, ExternalLink, RefreshCw } from 'lucide-react';

interface EmptyStateProps {
  type: 'no-accounts' | 'no-unread' | 'loading';
  errorMessage?: string;
  onOpenGmail: () => void;
  onRefresh?: () => void;
  isLoading?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  type,
  errorMessage,
  onOpenGmail,
  onRefresh,
  isLoading,
}) => {
  if (type === 'loading') {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="animate-pulse flex space-x-3 p-3 bg-white dark:bg-zinc-800 rounded-lg border border-gray-100 dark:border-zinc-700/60">
            <div className="rounded-full bg-gray-200 dark:bg-zinc-700 h-8 w-8"></div>
            <div className="flex-1 space-y-2 py-1">
              <div className="h-2.5 bg-gray-200 dark:bg-zinc-700 rounded w-1/3"></div>
              <div className="h-2 bg-gray-200 dark:bg-zinc-700 rounded w-3/4"></div>
              <div className="h-2 bg-gray-200 dark:bg-zinc-700 rounded w-1/2"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'no-accounts') {
    return (
      <div className="flex flex-col items-center justify-center h-full px-5 py-8 text-center select-none">
        <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
          <AlertTriangle className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
          Nenhuma conta ativa detectada
        </h3>
        <p className="text-xs text-gray-500 dark:text-zinc-400 mb-4 max-w-[300px] leading-relaxed">
          {errorMessage ||
            'Não foi possível ler sua sessão do Gmail automaticamente.'}
        </p>

        <div className="flex items-center space-x-2 mb-4">
          <button
            onClick={onOpenGmail}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 text-white font-medium text-xs rounded-lg shadow-sm transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Abrir Gmail</span>
          </button>

          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300 font-medium text-xs rounded-lg transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-red-500' : ''}`} />
              <span>Verificar</span>
            </button>
          )}
        </div>

        <div className="p-3 bg-gray-50 dark:bg-zinc-800/60 rounded-lg border border-gray-200 dark:border-zinc-700/60 text-[11px] text-gray-500 dark:text-zinc-400 max-w-[320px] text-left">
          <p className="font-medium text-gray-700 dark:text-zinc-300 mb-1">💡 Dica de sincronização:</p>
          <p>
            Mantenha uma aba do <strong>mail.google.com</strong> aberta no navegador para que a extensão se conecte instantaneamente à sua sessão ativa.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center h-full px-6 py-16 text-center select-none">
      <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/40 text-green-600 dark:text-green-400 flex items-center justify-center mb-3">
        <CheckCircle2 className="w-6 h-6" />
      </div>
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
        Tudo limpo por aqui!
      </h3>
      <p className="text-xs text-gray-500 dark:text-zinc-400 max-w-[260px]">
        Você leu todas as mensagens da sua caixa de entrada.
      </p>
    </div>
  );
};
