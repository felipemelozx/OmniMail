# Privacy Policy / Política de Privacidade — OmniMail

_Last updated / Última atualização: 2026_

## English

### Overview
**OmniMail** is a privacy-first browser extension that monitors unread Gmail messages across your active browser sessions.

### Data Collection & Transmission
- **No data is collected, sold, or transmitted** to the developer or any third-party servers.
- OmniMail has **no backend server, no analytics, and no telemetry**.
- All network requests made by the extension go exclusively from your browser directly to `https://mail.google.com/` using your browser's existing authenticated Gmail session.

### Local Storage
OmniMail stores the following data **exclusively locally** on your device using the browser's `storage.local` and `storage.session` APIs:
- User preferences (polling interval, notification mode, sound toggle, visual theme, and ignored account email addresses).
- Temporary cache of detected unread email metadata (sender, subject, snippet, timestamp, link) to display the popup quickly and detect newly arrived messages.
- Temporary mapping of desktop notification IDs to Gmail URLs so clicking a notification opens the corresponding email.

This local data never leaves your browser and is automatically removed if you uninstall the extension.

### Permissions Used
- **`https://mail.google.com/*`**: Fetch unread Gmail Atom feeds, message bodies, and perform user-initiated mailbox actions (mark as read/unread, archive, trash, spam).
- **`cookies`**: Read your existing Gmail session cookie (`GMAIL_AT`) locally to authenticate user-initiated mailbox actions without requiring OAuth credentials.
- **`alarms`**: Periodically check for new unread emails in the background.
- **`notifications`**: Display desktop notifications when new emails arrive.
- **`storage`**: Save extension preferences and local unread message cache.
- **`declarativeNetRequest`**: Adjust `Origin` and `Referer` headers on direct `mail.google.com` requests so Gmail accepts extension-originated requests.
- **`tabs` & `scripting`**: Open Gmail messages in new tabs when clicked, and as a same-origin fallback when reading feeds/tokens from an already open `mail.google.com` tab under strict cookie partitioning.

### Contact
For questions or concerns about privacy, please open an issue at:
https://github.com/felipemelozx/OmniMail/issues

---

## Português (BR)

### Visão Geral
O **OmniMail** é uma extensão voltada à privacidade que monitora e-mails não lidos de múltiplas contas do Gmail diretamente pelas sessões já autenticadas no seu navegador.

### Coleta e Transmissão de Dados
- **Nenhum dado é coletado, vendido ou transmitido** ao desenvolvedor ou a servidores de terceiros.
- O OmniMail **não possui servidor backend, analytics nem telemetria**.
- Todas as requisições de rede da extensão são feitas diretamente do seu navegador para `https://mail.google.com/`, utilizando sua sessão já autenticada no Gmail.

### Armazenamento Local
O OmniMail armazena os seguintes dados **exclusivamente no seu dispositivo** via `storage.local` e `storage.session`:
- Preferências do usuário (intervalo de verificação, modo de notificação, som, tema visual e contas silenciadas).
- Cache temporário dos metadados dos e-mails não lidos (remetente, assunto, resumo, data e link) para exibição rápida no popup e detecção de novas mensagens.
- Mapeamento temporário entre IDs de notificações do sistema e URLs do Gmail para abrir a mensagem ao clicar na notificação.

Esses dados nunca saem do navegador e são removidos automaticamente ao desinstalar a extensão.

### Permissões Utilizadas
- **`https://mail.google.com/*`**: Consultar o feed Atom do Gmail, carregar o conteúdo de mensagens selecionadas e executar ações solicitadas pelo usuário (marcar como lido/não lido, arquivar, lixeira e spam).
- **`cookies`**: Ler localmente o cookie de sessão do Gmail (`GMAIL_AT`) para autenticar ações solicitadas pelo usuário sem precisar de credenciais OAuth externas.
- **`alarms`**: Agendar a verificação periódica de novos e-mails em segundo plano.
- **`notifications`**: Exibir notificações do sistema quando novos e-mails chegarem.
- **`storage`**: Salvar configurações da extensão e o cache local de mensagens.
- **`declarativeNetRequest`**: Ajustar os cabeçalhos `Origin` e `Referer` em requisições diretas para `mail.google.com`.
- **`tabs` e `scripting`**: Abrir mensagens no Gmail ao clicar e atuar como fallback same-origin em abas já abertas de `mail.google.com` quando o isolamento estrito de cookies estiver ativo.

### Contato
Em caso de dúvidas sobre privacidade, abra uma issue em:
https://github.com/felipemelozx/OmniMail/issues
