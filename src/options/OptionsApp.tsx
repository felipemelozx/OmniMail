import React, { useEffect, useState } from 'react';
import {
  Bell,
  Clock,
  Volume2,
  Moon,
  Users,
  CheckCircle,
  ShieldCheck,
} from 'lucide-react';
import { ISettings, IAccount, ExtensionDataResponse } from '../common/types';
import { DEFAULT_SETTINGS } from '../common/storage';

export const OptionsApp: React.FC = () => {
  const [settings, setSettings] = useState<ISettings>(DEFAULT_SETTINGS);
  const [accounts, setAccounts] = useState<IAccount[]>([]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [testNotifSuccess, setTestNotifSuccess] = useState(false);

  // Load current settings and detected accounts
  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (res: ISettings) => {
      if (res) setSettings(res);
    });

    chrome.runtime.sendMessage({ type: 'GET_DATA' }, (res: ExtensionDataResponse) => {
      if (res && res.accounts) setAccounts(res.accounts);
    });
  }, []);

  // Update theme when setting changes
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

  const handleSave = (updatedPartial: Partial<ISettings>) => {
    const next = { ...settings, ...updatedPartial };
    setSettings(next);

    chrome.runtime.sendMessage(
      { type: 'UPDATE_SETTINGS', payload: next },
      () => {
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 2000);
      }
    );
  };

  const handleToggleIgnoredAccount = (email: string) => {
    const ignored = new Set(settings.ignoredAccounts);
    if (ignored.has(email)) {
      ignored.delete(email);
    } else {
      ignored.add(email);
    }
    handleSave({ ignoredAccounts: Array.from(ignored) });
  };

  const handleTestNotification = () => {
    chrome.notifications.create(`test_${Date.now()}`, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: 'Gmail Checker (Teste)',
      message: 'Esta é uma notificação de teste para verificar as permissões do sistema.',
      priority: 2,
    });
    setTestNotifSuccess(true);
    setTimeout(() => setTestNotifSuccess(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-6 mb-8 border-b border-gray-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            Configurações
          </h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400 mt-1">
            Personalize o comportamento do Gmail Checker no seu navegador.
          </p>
        </div>
        {savedSuccess && (
          <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-300 rounded-lg text-xs font-medium animate-fadeIn">
            <CheckCircle className="w-4 h-4" />
            <span>Salvo automaticamente!</span>
          </div>
        )}
      </div>

      <div className="space-y-6">
        {/* Intervalo de Verificação */}
        <section className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-xs border border-gray-200 dark:border-zinc-800">
          <div className="flex items-start space-x-4">
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400">
              <Clock className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Frequência de Verificação
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Com que frequência a extensão deve consultar o feed do Gmail em segundo plano.
              </p>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  { label: '30 segundos', val: 0.5 },
                  { label: '1 minuto', val: 1 },
                  { label: '2 minutos', val: 2 },
                  { label: '5 minutos', val: 5 },
                ].map((item) => (
                  <button
                    key={item.val}
                    onClick={() => handleSave({ pollIntervalMinutes: item.val })}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition ${
                      settings.pollIntervalMinutes === item.val
                        ? 'border-red-500 bg-red-50/50 dark:bg-red-950/30 text-red-600 dark:text-red-400 font-semibold shadow-xs'
                        : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Notificações e Sons */}
        <section className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-xs border border-gray-200 dark:border-zinc-800">
          <div className="flex items-start space-x-4">
            <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
              <Bell className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                    Notificações do Sistema
                  </h2>
                  <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                    Receba banners nativos no canto da tela quando novos e-mails chegarem.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={(e) => handleSave({ notificationsEnabled: e.target.checked })}
                  className="w-5 h-5 accent-red-600 rounded cursor-pointer"
                />
              </div>

              <div className="mt-4 pt-4 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <Volume2 className="w-4 h-4 text-gray-400" />
                  <span className="text-xs text-gray-700 dark:text-zinc-300">
                    Alerta sonoro ao receber novidades
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={settings.soundEnabled}
                  onChange={(e) => handleSave({ soundEnabled: e.target.checked })}
                  className="w-4 h-4 accent-red-600 rounded cursor-pointer"
                />
              </div>

              <div className="mt-4 pt-2">
                <button
                  onClick={handleTestNotification}
                  className="px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 rounded-md transition"
                >
                  {testNotifSuccess ? 'Notificação enviada!' : 'Testar notificação agora'}
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Tema */}
        <section className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-xs border border-gray-200 dark:border-zinc-800">
          <div className="flex items-start space-x-4">
            <div className="p-2.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400">
              <Moon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Aparência Visual
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Escolha o esquema de cores para o popup e opções.
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Claro', val: 'light' },
                  { label: 'Escuro', val: 'dark' },
                  { label: 'Automático (Sistema)', val: 'system' },
                ].map((item) => (
                  <button
                    key={item.val}
                    onClick={() => handleSave({ theme: item.val as any })}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition ${
                      settings.theme === item.val
                        ? 'border-purple-500 bg-purple-50/50 dark:bg-purple-950/30 text-purple-600 dark:text-purple-400 font-semibold shadow-xs'
                        : 'border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Gerenciamento de Contas */}
        <section className="bg-white dark:bg-zinc-900 rounded-xl p-6 shadow-xs border border-gray-200 dark:border-zinc-800">
          <div className="flex items-start space-x-4">
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
              <Users className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                Contas do Gmail Detectadas
              </h2>
              <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
                Contas atualmente abertas e autenticadas no navegador. Você pode silenciar contas específicas para não exibir e-mails nem notificações.
              </p>

              <div className="mt-4 divide-y divide-gray-100 dark:divide-zinc-800">
                {accounts.filter((a) => a.status === 'connected').length === 0 ? (
                  <div className="py-4 text-xs text-gray-500 dark:text-zinc-400">
                    Nenhuma conta conectada no momento. Abra o Gmail no navegador para autenticar.
                  </div>
                ) : (
                  accounts
                    .filter((a) => a.status === 'connected')
                    .map((acc) => {
                      const isIgnored = settings.ignoredAccounts.includes(acc.email);
                      return (
                        <div
                          key={acc.email}
                          className="py-3 flex items-center justify-between"
                        >
                          <div>
                            <div className="text-sm font-medium text-gray-900 dark:text-white">
                              {acc.email}
                            </div>
                            <div className="text-xs text-gray-400 dark:text-zinc-500">
                              Conta #{acc.index + 1} • {acc.unreadCount} não lido(s)
                            </div>
                          </div>

                          <button
                            onClick={() => handleToggleIgnoredAccount(acc.email)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-md transition ${
                              isIgnored
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-zinc-800 dark:text-zinc-300'
                            }`}
                          >
                            {isIgnored ? 'Ignorada (Silenciada)' : 'Ativa'}
                          </button>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Informações e Privacidade */}
        <section className="p-4 bg-gray-50 dark:bg-zinc-900/60 rounded-xl border border-gray-200 dark:border-zinc-800 text-xs text-gray-500 dark:text-zinc-400 flex items-start space-x-3">
          <ShieldCheck className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-gray-700 dark:text-zinc-300 mb-0.5">
              Privacidade e Segurança
            </p>
            <p>
              Esta extensão funciona exclusivamente de forma local no seu navegador. Nenhum e-mail, senha ou token é enviado para servidores externos. Todo o processamento do feed do Gmail acontece no seu próprio dispositivo.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
