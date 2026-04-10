# Clear site data

Extensão para **Chromium** (Manifest V3) que limpa dados de navegação do **site da aba atual** (origem da página de nível superior), usando a API `chrome.browsingData` e, quando aplicável, remoção de cookies de terceiros.

## O que faz

- **Ícone na barra de ferramentas**: ao clicar, aplica o conjunto de tipos de dados que você configurou nas opções e exibe uma notificação com o resultado. Opcionalmente recarrega a página após limpar.
- **Menu de contexto** (clique com o botão direito na página): ações com presets fixos, independentes das opções da barra:
  - Limpar e atualizar
  - Limpar
  - Limpar incluindo cookies de terceiros
  - Limpar só armazenamento (storage + cookies first-party, etc.)
  - Limpar só cache (Cache Storage + Application Cache)
  - Limpar só `localStorage`
- **Página de opções** (`options.html`): define o que o clique no ícone limpa (service workers, storages, IndexedDB, cookies, cache, cache HTTP em disco — este último pode ser mais lento).

Funciona em páginas **HTTP/HTTPS**. URLs como `chrome://`, `about:` ou páginas internas do navegador não são suportadas para limpeza.

## Instalação (modo desenvolvedor)

1. Confirme que existem os ícones referenciados em `manifest.json` em `icons/` (`icon16.png`, `icon32.png`, `icon48.png`, `icon128.png`).
2. Abra `chrome://extensions` (ou equivalente no Edge/Brave).
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta raiz deste repositório.

## Estrutura do projeto

| Caminho | Descrição |
|--------|-----------|
| `manifest.json` | Manifesto MV3, permissões e pontos de entrada |
| `src/background.js` | Service worker: menus, clique na ação e orquestração |
| `src/clearSiteData.js` | Lógica de limpeza por origem e presets |
| `src/constants.js` | Chaves de `storage` e valores padrão das opções |
| `options.html` / `options.js` | Interface e persistência das opções da barra |
| `_locales/` | Strings i18n (`en`, `pt_BR`) |

## Permissões (resumo)

Incluem `browsingData`, `cookies`, `tabs`, `activeTab`, `contextMenus`, `notifications`, `storage` e `host_permissions` em `<all_urls>` para operar sobre a origem da aba ativa conforme a documentação das APIs usadas.

## Idioma da interface

O `default_locale` do manifesto é `inglês`; há traduções em `_locales/pt_BR/` para uso quando o navegador estiver em português do Brasil.
