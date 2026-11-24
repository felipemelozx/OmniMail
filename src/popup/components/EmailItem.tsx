import React, { useState } from 'react';
import { IEmail } from '../../common/types';
import { ExternalLink, Check, Copy, ChevronDown, ChevronUp } from 'lucide-react';

interface EmailItemProps {
  email: IEmail;
  showAccountBadge: boolean;
  onMarkAsRead: (emailId: string) => void;
  onOpenEmail: (url: string) => void;
}

export const EmailItem: React.FC<EmailItemProps> = ({
  email,
  showAccountBadge,
  onMarkAsRead,
  onOpenEmail,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  // Formatter for relative or short date
  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const now = new Date();
      const isToday = date.toDateString() === now.toDateString();

      if (isToday) {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return date.toLocaleDateString([], { day: '2-digit', month: 'short' });
    } catch {
      return '';
    }
  };

  // Generate pleasant avatar color based on sender name
  const getAvatarColor = (name: string) => {
    const colors = [
      'bg-blue-500',
      'bg-green-500',
      'bg-purple-500',
      'bg-amber-500',
      'bg-rose-500',
      'bg-teal-500',
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const handleCopyLink = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(email.link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const initial = email.authorName ? email.authorName.charAt(0).toUpperCase() : '?';

  return (
    <div
      onClick={() => setIsExpanded(!isExpanded)}
      className={`border-b border-gray-100 dark:border-zinc-800 transition-colors cursor-pointer ${
        isExpanded
          ? 'bg-blue-50/40 dark:bg-zinc-800/90'
          : 'hover:bg-gray-100/70 dark:hover:bg-zinc-800/40 bg-white dark:bg-zinc-900'
      } ${email.isRead ? 'opacity-60' : ''}`}
    >
      <div className="p-3.5">
        <div className="flex items-start space-x-3.5">
          {/* Avatar */}
          <div
            className={`w-9 h-9 rounded-full ${getAvatarColor(
              email.authorName
            )} text-white flex-shrink-0 flex items-center justify-center font-bold text-sm shadow-xs mt-0.5`}
          >
            {initial}
          </div>

          {/* Core Info */}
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
                {formatTime(email.issued)}
              </span>
            </div>

            <h3
              className={`text-[13.5px] truncate leading-snug ${
                email.isRead
                  ? 'text-gray-600 dark:text-zinc-400 font-normal'
                  : 'text-gray-900 dark:text-zinc-100 font-medium'
              }`}
            >
              {email.title || '(Sem assunto)'}
            </h3>

            {!isExpanded && (
              <p className="text-xs text-gray-500 dark:text-zinc-400 truncate mt-1 leading-normal">
                {email.summary || 'Nenhuma prévia disponível'}
              </p>
            )}

            {showAccountBadge && !isExpanded && (
              <div className="mt-1.5">
                <span className="inline-block px-2 py-0.5 text-[10px] font-medium bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 rounded-md">
                  {email.accountEmail}
                </span>
              </div>
            )}
          </div>

          <div className="flex-shrink-0 text-gray-400 dark:text-zinc-500 pt-1">
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </div>

        {/* Accordion Expanded Details */}
        {isExpanded && (
          <div
            className="mt-3.5 pt-3 border-t border-gray-200/70 dark:border-zinc-700 text-xs text-gray-700 dark:text-zinc-300"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2.5 text-xs text-gray-500 dark:text-zinc-400 space-y-0.5">
              <div>
                <strong>De:</strong> {email.authorName}{' '}
                {email.authorEmail ? `&lt;${email.authorEmail}&gt;` : ''}
              </div>
              <div>
                <strong>Conta:</strong> {email.accountEmail}
              </div>
              <div>
                <strong>Data:</strong> {new Date(email.issued).toLocaleString()}
              </div>
            </div>

            {/* Email Body Summary */}
            <div className="bg-white dark:bg-zinc-950 p-3 rounded-lg border border-gray-200 dark:border-zinc-800 text-xs leading-relaxed text-gray-800 dark:text-zinc-200 max-h-48 overflow-y-auto whitespace-pre-wrap select-text">
              {email.summary || 'Nenhum texto de prévia fornecido pelo feed.'}
            </div>

            {/* Action Bar */}
            <div className="mt-3.5 flex items-center justify-between pt-1">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => onOpenEmail(email.link)}
                  className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-medium text-xs shadow-xs transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir no Gmail</span>
                </button>

                {!email.isRead && (
                  <button
                    onClick={() => onMarkAsRead(email.id)}
                    className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300 text-xs font-medium transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Marcar como lido</span>
                  </button>
                )}
              </div>

              <button
                onClick={handleCopyLink}
                className="inline-flex items-center space-x-1 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-200 text-xs px-2.5 py-1.5 rounded transition"
                title="Copiar link da mensagem"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copied ? 'Copiado!' : 'Copiar link'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
