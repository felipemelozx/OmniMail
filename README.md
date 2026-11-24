# OmniMail

> **OmniMail** é uma extensão rápida, moderna e privativa para **Google Chrome**, **Mozilla Firefox** e **Zen Browser**, projetada para monitorar e gerenciar todas as suas contas do Gmail em tempo real com zero esforço de configuração.

[![GitHub Repo](https://img.shields.io/badge/GitHub-felipemelozx%2FOmniMail-blue?logo=github)](https://github.com/felipemelozx/OmniMail)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-success)](manifest.chrome.json)

---

## ✨ Funcionalidades

- **Zero Configuração (Zero-Config):** Detecta automaticamente suas contas ativas no navegador através da sessão do Gmail (`/u/0/`, `/u/1/`, etc.), sem necessidade de cadastrar chaves OAuth ou projetos no Google Cloud.
- **Suporte Multi-Contas & Caixa Unificada:**
  - Abas rápidas para alternar entre contas pessoais e profissionais.
  - Modo **Todas as contas** para ver todas as mensagens não lidas em uma linha do tempo única.
  - Indicador numérico (badge) individual por conta e contagem global na barra de ferramentas.
- **Leitura Rápida com Expansão Inline:** Clique em qualquer e-mail para abrir o conteúdo no próprio popup, sem fechar a janela.
- **Ações Rápidas:**
  - Abrir mensagem direto na aba do Gmail da conta correspondente.
  - Marcar como lido localmente.
  - Copiar link direto da mensagem.
- **Estilos de Notificação Flexíveis:**
  - 🔊 **Apenas Som (Discreto):** Toca uma campainha suave de novo e-mail sem abrir popups ou banners no sistema operacional.
  - 🔔 + 🔊 **Completo:** Notificação desktop com botões de ação e som.
  - 🖥️ **Apenas Banner Visual:** Silencioso, apenas na tela.
  - 🔕 **Desativado:** Apenas atualiza o contador no ícone.
- **Página de Opções Completa:**
  - Ajuste de frequência de verificação (30s, 1min, 2min, 5min).
  - Tema Claro, Escuro ou Automático (seguindo o sistema operacional).
  - Silenciar/ignorar contas específicas.

---

## 🛠️ Como Instalar no Navegador

### 1. No Google Chrome / Brave / Edge:
1. Abra `chrome://extensions/` no seu navegador.
2. Ative a chave **"Modo do desenvolvedor"** no canto superior direito.
3. Clique em **"Carregar sem compactação"** (*Load unpacked*).
4. Selecione a pasta:
   ```
   email-extension/dist-chrome
   ```

### 2. No Mozilla Firefox / Zen Browser:
1. Abra `about:debugging#/runtime/this-firefox` no navegador.
2. Clique no botão **"Carregar extensão temporária..."** (*Load Temporary Add-on*).
3. Selecione o arquivo:
   ```
   email-extension/dist-firefox/manifest.json
   ```

---

## 💻 Desenvolvimento & Build

```bash
# 1. Instalar dependências
npm install

# 2. Gerar ícones em todas as resoluções
node scripts/generate-icons.js

# 3. Compilar para Chrome (dist-chrome/)
npm run build:chrome

# 4. Compilar para Firefox / Zen Browser (dist-firefox/)
npm run build:firefox

# 5. Compilar todas as versões simultaneamente
npm run build:all
```

---

## 🔒 Privacidade e Segurança

O **OmniMail** opera 100% no seu próprio computador. Nenhum e-mail, senha, credencial ou token é transmitido para servidores de terceiros ou coletado por analytics.
