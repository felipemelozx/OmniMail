# <p align="center">OmniMail</p>

<p align="center">
  <em>Extensão rápida, moderna e privativa para navegadores, projetada para monitorar e gerenciar múltiplas contas do Gmail em tempo real com zero esforço de configuração.</em>
</p>

<p align="center">
  <a href="https://github.com/felipemelozx/OmniMail/stargazers"><img src="https://img.shields.io/github/stars/felipemelozx/OmniMail?style=flat&logo=star&color=yellow" alt="Stars Badge"/></a>
  <a href="https://github.com/felipemelozx/OmniMail/network/members"><img src="https://img.shields.io/github/forks/felipemelozx/OmniMail?style=flat&color=blue" alt="Forks Badge"/></a>
  <a href="https://github.com/felipemelozx/OmniMail/issues"><img src="https://img.shields.io/github/issues/felipemelozx/OmniMail?style=flat&color=red" alt="Issues Badge"/></a>
  <a href="https://github.com/felipemelozx/OmniMail/blob/main/LICENSE"><img src="https://img.shields.io/github/license/felipemelozx/OmniMail?style=flat&color=green" alt="License Badge"/></a>
  <img src="https://img.shields.io/badge/Manifest-V3-4285F4?style=flat&logo=googlechrome&logoColor=white" alt="Manifest V3"/>
</p>

<p align="center">
  <a href="#-sobre-o-projeto">Sobre</a> •
  <a href="#-funcionalidades">Funcionalidades</a> •
  <a href="#-tecnologias">Tecnologias</a> •
  <a href="#-arquitetura">Arquitetura</a> •
  <a href="#-como-rodar-e-instalar">Como Rodar</a> •
  <a href="#-configurações">Configurações</a> •
  <a href="#-autor">Autor</a>
</p>

---

## 📑 Índice

1. [Sobre o Projeto](#-sobre-o-projeto)
2. [Funcionalidades](#-funcionalidades)
3. [Tecnologias](#-tecnologias)
4. [Arquitetura](#-arquitetura)
5. [Estrutura de Pastas](#-estrutura-de-pastas)
6. [Como Rodar e Instalar](#-como-rodar-e-instalar)
   - [Pré-requisitos](#pré-requisitos)
   - [Build do Projeto](#build-do-projeto)
   - [Instalação nos Navegadores](#instalação-nos-navegadores)
7. [Configurações](#-configurações)
8. [Segurança e Privacidade](#-segurança-e-privacidade)
9. [Roadmap](#-roadmap)
10. [Licença e Autor](#-licença-e-autor)

---

## 💡 Sobre o Projeto

> [!NOTE]  
> O **OmniMail** elimina a necessidade de criar projetos no Google Cloud Console ou autorizar chaves OAuth. Ele opera diretamente sobre as sessões já autenticadas do seu navegador.

O **OmniMail** é uma extensão leve e voltada à privacidade para **Google Chrome**, **Mozilla Firefox**, **Zen Browser**, **Brave** e **Edge**. Ele conecta-se às sessões ativas do Gmail (`/u/0/`, `/u/1/`, etc.) para entregar notificações em tempo real, contadores de mensagens não lidas e visualização rápida sem sobrecarregar o sistema com abas abertas.

### 🎯 Diferenciais
- **Zero-Config**: Reconhecimento automático de todas as contas logadas sem burocracia de APIs.
- **Local-First**: Operação 100% no cliente. Nenhuma credencial, cookie ou dado de e-mail é enviado para servidores externos.
- **Cross-Browser**: Base unificada com suporte nativo para navegadores Chromium (Manifest V3) e Firefox/Zen Browser (WebExtension Polyfill).

---

## ✨ Funcionalidades

- [x] ⚡ **Detecção Automática**: Monitora todas as contas ativas do Gmail de forma simultânea.
- [x] 📬 **Caixa Unificada & Abas**:
  - Abas individuais para alternar entre contas pessoais e profissionais.
  - Modo agregador para listar e-mails de todas as contas em uma única timeline.
  - Indicador numérico (badge) individual por aba e global no ícone da extensão.
- [x] 📖 **Visualizador Inline Sandboxed**:
  - Leitura completa de mensagens com formatação HTML, suporte a estilos e imagens remotas em ambiente isolado.
- [x] 🔄 **Ações Rápidas de E-mail**:
  - Marcar como lido local e remotamente.
  - Arquivar, mover para lixeira e marcar como spam.
  - Acesso direto à mensagem na aba correspondente do Gmail.
- [x] 🔔 **Notificações Customizáveis**:
  - Modo discreto (somente som de campainha suave).
  - Alerta completo (banner do sistema + som).
  - Apenas banner visual ou modo silencioso.
- [x] 🎨 **Temas & Customização**: Suporte a temas Claro, Escuro e Automático (conforme o SO).

---

## 🛠️ Tecnologias

- **Interface**: [React 19](https://react.dev/), [TypeScript](https://www.typescriptlang.org/), [Tailwind CSS](https://tailwindcss.com/), [Lucide React](https://lucide.dev/)
- **Core da Extensão**: Manifest V3, [WebExtension Polyfill](https://github.com/mozilla/webextension-polyfill), Service Workers, Chrome Offscreen Audio API
- **Build & Ferramental**: [Vite](https://vitejs.dev/), PostCSS, Autoprefixer, Node.js

---

## 🏛️ Arquitetura

O sistema opera com separação clara de responsabilidades entre interface, segundo plano e chamadas locais:

```mermaid
flowchart TD
    User([Usuário / Navegador]) -->|Interage| Popup[Popup UI - React / Tailwind]
    User -->|Configura| Options[Página de Opções]
    
    subgraph Extension Runtime [Extensão]
        Popup <-->|Mensageria Interna| Background[Service Worker / Background]
        Options <-->|Storage Local| Storage[(chrome.storage.local)]
        Background <--> Storage
        Background -->|Áudio MV3| Offscreen[Offscreen Document]
        Background -->|Badge & Alertas| Notifications[Chrome Notifications API]
    end

    subgraph Gmail Session [Sessão Local do Navegador]
        Background -->|Atom Feed & RFC 822| GmailFeed[Gmail Feed /u/0..n/]
        Background -.->|Fallback| GmailTabBridge[Aba Ativa do Gmail]
    end
```

- **Popup UI**: Interface reativa em React 19 com abas de contas, listagem e visualizador em iframe seguro.
- **Background Worker**: Responsável por agendamento (`chrome.alarms`), polling das feeds e atualização dos contadores.
- **Offscreen Document**: Permite reprodução consistente do áudio de notificação dentro das diretrizes do Manifest V3.
- **Storage Local**: Armazena preferências de temas, intervalos de checagem e contas ignoradas.

---

## 📂 Estrutura de Pastas

```bash
├── 📁 public/                  # Ícones da extensão e assets estáticos
├── 📁 scripts/                 # Scripts de build de manifestos e geração de ícones
├── 📁 src/
│   ├── 📁 background/          # Service Worker, gerenciamento de feeds e notificações
│   │   ├── 📄 badge.ts         # Controle do badge numérico no ícone
│   │   ├── 📄 gmailActions.ts  # Ações remotas (lido, arquivar, spam, lixeira)
│   │   ├── 📄 gmailService.ts  # Leitura e parsing de feeds e mensagens
│   │   ├── 📄 index.ts         # Ponto de entrada do Background
│   │   └── 📄 notifications.ts # Sistema de notificações sonoras e visuais
│   ├── 📁 common/              # Tipos, storage e gerador de áudio
│   ├── 📁 offscreen/           # Documento offscreen para reprodução de áudio
│   ├── 📁 options/             # Página de opções da extensão
│   └── 📁 popup/               # Interface principal (React)
│       └── 📁 components/      # Componentes de lista, abas e leitor
├── 📄 manifest.chrome.json     # Template de manifesto Chromium
├── 📄 manifest.firefox.json    # Template de manifesto Firefox/Gecko
├── 📄 package.json             # Dependências e scripts
└── 📄 vite.config.ts           # Configuração de build
```

---

## 🚀 Como Rodar e Instalar

### Pré-requisitos
- **Node.js** >= `18.x`
- **npm**, **yarn** ou **pnpm**

### Build do Projeto

1. Clone o repositório e instale as dependências:
```bash
git clone https://github.com/felipemelozx/OmniMail.git
cd OmniMail
npm install
```

2. Compile a versão desejada:
```bash
# Para Google Chrome, Edge ou Brave (gera pasta dist-chrome/)
npm run build:chrome

# Para Mozilla Firefox ou Zen Browser (gera pasta dist-firefox/)
npm run build:firefox

# Para compilar ambos os navegadores
npm run build:all
```

### Instalação nos Navegadores

#### Google Chrome / Brave / Edge:
1. Acesse `chrome://extensions/`
2. Ative o **"Modo do desenvolvedor"** (canto superior direito)
3. Clique em **"Carregar sem compactação"** (*Load unpacked*)
4. Selecione a pasta `dist-chrome`

#### Mozilla Firefox / Zen Browser:
1. Acesse `about:debugging#/runtime/this-firefox`
2. Clique em **"Carregar extensão temporária..."** (*Load Temporary Add-on*)
3. Selecione o arquivo `dist-firefox/manifest.json`

---

## ⚙️ Configurações

As preferências podem ser ajustadas na página de Opções da extensão:

| Opção | Tipo | Padrão | Descrição |
| :--- | :---: | :---: | :--- |
| `pollIntervalMinutes` | `number` | `1` | Intervalo de verificação de novos e-mails (30s, 1m, 2m, 5m). |
| `notificationMode` | `string` | `'all'` | Modo de notificação (`'all'`, `'sound-only'`, `'visual-only'`, `'none'`). |
| `soundEnabled` | `boolean` | `true` | Habilita a campainha suave ao detectar novos e-mails. |
| `theme` | `string` | `'system'` | Tema visual (`'light'`, `'dark'`, `'system'`). |
| `ignoredAccounts` | `string[]` | `[]` | Contas silenciadas que não emitem alertas. |

---

## 🛡️ Segurança e Privacidade

- **100% Local**: O OmniMail não possui servidor backend, banco de dados remoto ou telemetria.
- **Sessão do Navegador**: Não solicita nem armazena senhas ou tokens de autorização.
- **Visualizador Seguro**: O conteúdo HTML dos e-mails é isolado em um iframe com permissões restritas para evitar vazamento de contexto da extensão.

---

## 🗺️ Roadmap

- [x] Detecção automática multi-contas do Gmail via sessão ativa.
- [x] Leitor inline de e-mails com suporte a formatação HTML e imagens.
- [ ] Ações rápidas (marcar como lido, arquivar, lixeira, spam).
- [x] Modo de notificação discreto apenas com som.

---

## 📄 Licença e Autor

Este projeto está sob a licença **MIT**. Veja o arquivo [LICENSE](LICENSE) para detalhes.

Desenvolvido por **Felipe Melo** 🚀

<p align="left">
  <a href="https://linkedin.com/in/felipemelozx" target="_blank">
    <img src="https://img.shields.io/badge/LinkedIn-0077B5?style=flat&logo=linkedin&logoColor=white" alt="LinkedIn"/>
  </a>
  <a href="https://github.com/felipemelozx" target="_blank">
    <img src="https://img.shields.io/badge/GitHub-181717?style=flat&logo=github&logoColor=white" alt="GitHub"/>
  </a>
  <a href="https://felipemelozx.com" target="_blank">
    <img src="https://img.shields.io/badge/Portfolio-000000?style=flat&logo=About.me&logoColor=white" alt="Portfolio"/>
  </a>
</p>
