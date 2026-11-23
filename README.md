# Gmail Checker - Extensão para Chrome e Firefox

Extensão moderna e leve inspirada no **Checker Plus for Gmail**, desenvolvida em **TypeScript**, **React**, **Tailwind CSS** e **Vite**.

Permite visualizar os e-mails não lidos de todas as contas do Gmail logadas no navegador, com detecção automática (zero-config), notificações nativas em tempo real e interface responsiva com suporte a tema escuro.

---

## 🚀 Principais Funcionalidades

- **Zero Configuração (Zero-Config):** Detecta automaticamente as contas conectadas no navegador via sessão ativa do Gmail (`/u/0/`, `/u/1/`, etc.).
- **Suporte Multi-Contas:**
  - Abas para alternar entre contas conectadas.
  - Modo **Caixa Unificada** para visualizar todos os e-mails em uma lista única.
  - Indicador numérico (badge) individual por conta e somado no ícone da extensão.
- **Leitura Rápida com Expansão Inline:** Clique em qualquer e-mail para expandir o conteúdo no próprio popup, sem fechar a interface.
- **Ações Rápidas:**
  - Abrir mensagem diretamente no Gmail (na conta correspondente).
  - Marcar como lido localmente.
  - Copiar link direto da mensagem.
- **Notificações Desktop & Alertas Sonoros:** Banners nativos do sistema operacional com botões de ação imediata.
- **Página de Opções Completa:**
  - Ajuste do intervalo de verificação (30s, 1min, 2min, 5min).
  - Ligar/desligar notificações sonoras e nativas.
  - Tema Claro, Escuro ou Automático (seguindo o sistema).
  - Silenciar/ignorar contas específicas.

---

## 🛠️ Como Carregar a Extensão no Navegador

### No Google Chrome / Brave / Edge:
1. Abra o navegador e acesse: `chrome://extensions/`
2. Ative o **Modo do desenvolvedor** no canto superior direito.
3. Clique no botão **Carregar sem compactação** (Load unpacked).
4. Selecione a pasta:
   ```
   email-extension/dist-chrome
   ```
5. A extensão aparecerá na barra de ferramentas. Fixe o ícone para visualização contínua.

---

### No Mozilla Firefox:
1. Abra o Firefox e acesse: `about:debugging#/runtime/this-firefox`
2. Clique no botão **Carregar extensão temporária...** (Load Temporary Add-on).
3. Navegue até a pasta:
   ```
   email-extension/dist-firefox
   ```
4. Selecione o arquivo `manifest.json`.

---

## 💻 Comandos de Desenvolvimento

- **Instalar dependências:**
  ```bash
  npm install
  ```

- **Gerar ícones da extensão:**
  ```bash
  node scripts/generate-icons.js
  ```

- **Compilar para o Chrome:**
  ```bash
  npm run build:chrome
  # Saída gerada em dist-chrome/
  ```

- **Compilar para o Firefox:**
  ```bash
  npm run build:firefox
  # Saída gerada em dist-firefox/
  ```

- **Compilar todas as versões simultaneamente:**
  ```bash
  npm run build:all
  ```
