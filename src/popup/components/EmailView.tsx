import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Archive,
  Trash2,
  ShieldAlert,
  Mail,
  MailOpen,
  Reply,
  ExternalLink,
  Paperclip,
  RefreshCw,
  AlertTriangle,
  Loader2,
} from 'lucide-react';
import { EmailActionType, IAccount, IEmail, IEmailBody } from '../../common/types';
import { getAvatarColor } from './EmailItem';

interface EmailViewProps {
  email: IEmail;
  position: number; // 0-based index in the filtered list
  total: number;
  onBack: () => void;
  onPrev: () => void;
  onNext: () => void;
  /** Called after a successful action with the updated background state. */
  onActionDone: (action: EmailActionType, data: { emails: IEmail[]; accounts: IAccount[] }) => void;
}

type ActionResponse = { success?: boolean; error?: string; emails: IEmail[]; accounts: IAccount[] };

function sendMessage<T>(message: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: any) => {
      const lastError = chrome.runtime.lastError;
      if (lastError) return reject(new Error(lastError.message));
      if (!response) return reject(new Error('Sem resposta do serviço da extensão.'));
      if (response.error) return reject(new Error(response.error));
      resolve(response as T);
    });
  });
}

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function buildSrcDoc(body: IEmailBody): string {
  if (!body.html) {
    const textContent = escapeHtml(body.text || '');
    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="referrer" content="no-referrer">
  <base target="_blank">
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.6;
      color: #202124;
      background-color: #ffffff;
      word-break: break-word;
    }
    pre {
      white-space: pre-wrap;
      word-break: break-word;
      font-family: inherit;
      margin: 0;
    }
  </style>
</head>
<body>
  <pre>${textContent}</pre>
</body>
</html>`;
  }

  let html = body.html;

  // Enhancements injected into the head:
  // - meta referrer="no-referrer": loads all external images/photos without extension referrer restrictions
  // - base target="_blank": ensures links open in new tabs instead of navigating the sandboxed iframe
  // - meta viewport: helps responsive email templates scale properly
  // - anchor script: enables in-email internal #hash anchor links to scroll smoothly
  const injectedHead = `
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="referrer" content="no-referrer">
  <base target="_blank">
  <style>
    html {
      overflow-x: auto;
      -webkit-text-size-adjust: 100%;
    }
    body {
      word-break: normal;
    }
    a {
      cursor: pointer;
    }
  </style>
  <script>
    document.addEventListener('click', function(e) {
      var el = e.target;
      while (el && el.tagName !== 'A') el = el.parentElement;
      if (!el) return;
      var href = el.getAttribute('href');
      if (href && href.startsWith('#') && href.length > 1) {
        e.preventDefault();
        var targetId = href.slice(1);
        var targetEl = document.getElementById(targetId) || document.querySelector('[name="' + targetId + '"]');
        if (targetEl) targetEl.scrollIntoView({ behavior: 'smooth' });
      }
    }, true);
  </script>
`;

  const hasHead = /<head[^>]*>/i.test(html);
  const hasHtml = /<html[^>]*>/i.test(html);

  if (hasHead) {
    return html.replace(/<head([^>]*)>/i, `<head$1>${injectedHead}`);
  } else if (hasHtml) {
    return html.replace(/<html([^>]*)>/i, `<html$1><head>${injectedHead}</head>`);
  } else {
    return `<!DOCTYPE html>
<html>
<head>
  ${injectedHead}
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 14px;
      line-height: 1.5;
      background: #ffffff;
      color: #202124;
    }
  </style>
</head>
<body>
  ${html}
</body>
</html>`;
  }
}

function getGmailMessageUrl(email: IEmail): string {
  const m = /[?&]message_id=([0-9a-f]+)/i.exec(email.link || '');
  if (m) return `https://mail.google.com/mail/u/${email.accountIndex}/#all/${m[1]}`;
  return email.link;
}

export const EmailView: React.FC<EmailViewProps> = ({
  email,
  position,
  total,
  onBack,
  onPrev,
  onNext,
  onActionDone,
}) => {
  const [body, setBody] = useState<IEmailBody | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<EmailActionType | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<'trash' | 'spam' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const markedReadFor = useRef<string | null>(null);

  const runAction = useCallback(
    async (action: EmailActionType, silent = false) => {
      setBusyAction(action);
      setActionError(null);
      setConfirming(null);
      try {
        const res = await sendMessage<ActionResponse>({
          type: 'EMAIL_ACTION',
          payload: { emailId: email.id, action },
        });
        onActionDone(action, { emails: res.emails, accounts: res.accounts });
      } catch (err: any) {
        if (!silent) {
          setActionError(err?.message || 'Falha ao executar a ação no Gmail.');
        } else {
          console.warn('Background Gmail sync warning:', err);
          // Fallback: apply local read state so badge and UI remain consistent
          try {
            await sendMessage({
              type: 'MARK_AS_READ_LOCAL',
              payload: { emailId: email.id },
            });
          } catch {
            // ignore
          }
        }
      } finally {
        setBusyAction(null);
      }
    },
    [email.id, onActionDone]
  );

  // Load body whenever the email changes (or retry is requested)
  useEffect(() => {
    let cancelled = false;
    setBody(null);
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setConfirming(null);

    sendMessage<IEmailBody>({ type: 'GET_EMAIL_BODY', payload: { emailId: email.id } })
      .then((res) => {
        if (cancelled) return;
        setBody(res);
        // Mark as read in Gmail once the body loaded successfully
        if (!email.isRead && markedReadFor.current !== email.id) {
          markedReadFor.current = email.id;
          runAction('read', true);
        }
      })
      .catch((err: any) => {
        if (!cancelled) setLoadError(err?.message || 'Não foi possível carregar o email.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email.id, reloadKey]);

  const srcDoc = useMemo(() => (body ? buildSrcDoc(body) : ''), [body]);

  const openTab = (url: string) => chrome.tabs.create({ url });

  const iconBtn =
    'p-2 rounded-lg text-gray-600 dark:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed transition';

  const initial = email.authorName ? email.authorName.charAt(0).toUpperCase() : '?';
  const dateLabel = (() => {
    try {
      return new Date(body?.date || email.issued).toLocaleString();
    } catch {
      return body?.date || email.issued;
    }
  })();

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-2 py-1.5 border-b border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex-shrink-0">
        <div className="flex items-center">
          <button onClick={onBack} className={iconBtn} title="Voltar para a lista">
            <ArrowLeft className="w-4 h-4" />
          </button>
          <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-zinc-700" />
          <button onClick={() => runAction('archive')} disabled={!!busyAction} className={iconBtn} title="Arquivar">
            <Archive className="w-4 h-4" />
          </button>
          <button onClick={() => setConfirming('trash')} disabled={!!busyAction} className={iconBtn} title="Excluir">
            <Trash2 className="w-4 h-4" />
          </button>
          <button onClick={() => setConfirming('spam')} disabled={!!busyAction} className={iconBtn} title="Marcar como spam">
            <ShieldAlert className="w-4 h-4" />
          </button>
          {email.isRead ? (
            <button onClick={() => runAction('unread')} disabled={!!busyAction} className={iconBtn} title="Marcar como não lido">
              <Mail className="w-4 h-4" />
            </button>
          ) : (
            <button onClick={() => runAction('read')} disabled={!!busyAction} className={iconBtn} title="Marcar como lido">
              <MailOpen className="w-4 h-4" />
            </button>
          )}
          <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-zinc-700" />
          <button onClick={() => openTab(getGmailMessageUrl(email))} className={iconBtn} title="Responder (abre no Gmail)">
            <Reply className="w-4 h-4" />
          </button>
          <button onClick={() => openTab(email.link)} className={iconBtn} title="Abrir no Gmail">
            <ExternalLink className="w-4 h-4" />
          </button>
          {busyAction && <Loader2 className="w-4 h-4 ml-1 animate-spin text-gray-400" />}
        </div>

        <div className="flex items-center text-xs text-gray-500 dark:text-zinc-400">
          <span className="mr-1 tabular-nums">
            {position + 1} de {total}
          </span>
          <button onClick={onPrev} disabled={position <= 0} className={iconBtn} title="Email anterior">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={onNext} disabled={position >= total - 1} className={iconBtn} title="Próximo email">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Confirmation bar */}
      {confirming && (
        <div className="flex items-center justify-between px-3 py-2 text-xs bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-b border-amber-200 dark:border-amber-900 flex-shrink-0">
          <span>{confirming === 'trash' ? 'Mover este email para a lixeira?' : 'Marcar este email como spam?'}</span>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setConfirming(null)}
              className="px-2.5 py-1 rounded-md hover:bg-amber-100 dark:hover:bg-amber-900/50"
            >
              Cancelar
            </button>
            <button
              onClick={() => runAction(confirming)}
              className="px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white font-medium"
            >
              {confirming === 'trash' ? 'Excluir' : 'Marcar spam'}
            </button>
          </div>
        </div>
      )}

      {actionError && (
        <div className="px-3 py-2 text-xs bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border-b border-red-200 dark:border-red-900 flex-shrink-0">
          {actionError}
        </div>
      )}

      {/* Message header */}
      <div className="px-4 pt-3 pb-2.5 bg-white dark:bg-zinc-900 flex-shrink-0 border-b border-gray-100 dark:border-zinc-800">
        <h2 className="text-[15px] font-semibold text-gray-900 dark:text-white leading-snug mb-2 select-text">
          {body?.subject || email.title || '(Sem assunto)'}
        </h2>
        <div className="flex items-start space-x-3">
          <div
            className={`w-8 h-8 rounded-full ${getAvatarColor(
              email.authorName
            )} text-white flex-shrink-0 flex items-center justify-center font-bold text-sm`}
          >
            {initial}
          </div>
          <div className="flex-1 min-w-0 text-xs text-gray-500 dark:text-zinc-400 space-y-0.5 select-text">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">
                {body?.from || `${email.authorName}${email.authorEmail ? ` <${email.authorEmail}>` : ''}`}
              </span>
              <span className="flex-shrink-0 ml-2">{dateLabel}</span>
            </div>
            <div className="truncate">
              <span className="text-gray-400 dark:text-zinc-500">Para:</span> {body?.to || email.accountEmail}
            </div>
            {body?.cc && (
              <div className="truncate">
                <span className="text-gray-400 dark:text-zinc-500">Cc:</span> {body.cc}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col bg-white dark:bg-zinc-900">
        {loading && (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-500 dark:text-zinc-400">
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            Carregando email...
          </div>
        )}

        {!loading && loadError && (
          <div className="flex-1 overflow-y-auto p-4">
            <div className="flex items-start p-3 mb-3 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">
              <AlertTriangle className="w-4 h-4 mr-2 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-medium mb-0.5">Não foi possível carregar o conteúdo completo.</div>
                <div className="opacity-80">{loadError}</div>
              </div>
            </div>
            <div className="text-sm text-gray-800 dark:text-zinc-200 whitespace-pre-wrap select-text mb-4">
              {email.summary || 'Nenhuma prévia disponível.'}
            </div>
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setReloadKey((k) => k + 1)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300 text-xs font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Tentar novamente</span>
              </button>
              <button
                onClick={() => openTab(email.link)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Abrir no Gmail</span>
              </button>
            </div>
          </div>
        )}

        {!loading && body && (
          <>
            <iframe
              title="Conteúdo do email"
              sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals"
              srcDoc={srcDoc}
              className="flex-1 min-h-0 w-full border-0 bg-white"
            />

            {body.attachments.length > 0 && (
              <div className="px-4 py-2 border-t border-gray-100 dark:border-zinc-800 flex-shrink-0 max-h-28 overflow-y-auto">
                <div className="text-[11px] uppercase tracking-wide text-gray-400 dark:text-zinc-500 mb-1.5">
                  {body.attachments.length} anexo{body.attachments.length > 1 ? 's' : ''}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {body.attachments.map((att) => (
                    <button
                      key={att.partId}
                      onClick={() => openTab(att.downloadUrl)}
                      className="inline-flex items-center max-w-[240px] px-2.5 py-1.5 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs text-gray-700 dark:text-zinc-300"
                      title={`Baixar ${att.name}`}
                    >
                      <Paperclip className="w-3.5 h-3.5 mr-1.5 flex-shrink-0" />
                      <span className="truncate">{att.name}</span>
                      <span className="ml-1.5 text-gray-400 dark:text-zinc-500 flex-shrink-0">{formatSize(att.size)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
