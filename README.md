# PDF Simples

Editor de PDF online, direto e 100% client-side — seus arquivos nunca saem do navegador.

## Funcionalidades (v1)
- **Editar Texto do PDF:** clique diretamente em parágrafos existentes para editar texto com *reflow* em tempo real, ajustar fontes/cores, inserir novas caixas de texto e imagens (via motor `editcore` / PDFium WASM).
- **Juntar PDFs (Merge):** combine vários arquivos na ordem desejada.
- **Dividir / Extrair páginas:** extraia intervalos ou páginas específicas em um novo PDF.
- **Organizar páginas:** visualize miniaturas, reordene, gire (90°) e remova páginas.
- **Assinar e adicionar elementos:** desenhe ou digite sua assinatura, adicione textos e imagens sobre qualquer página e baixe o PDF pronto.

## Stack
- **SolidJS 2.0** (`solid-js` + `@solidjs/web` + `@solidjs/vite-plugin`)
- **Vercel UI SDK** (`@ui-sdk/solid` + `@ui-sdk/core`) + **Lucide**
- **Vite 8** + **TypeScript** + **Tailwind CSS 4**
- **`editcore` / `bentopdf-pdfium` (WASM)** — reutilizado do [BentoPDF](https://github.com/alam00000/bentopdf)
- **`pdf-lib`** + **`pdfjs-dist`**

## Rodando localmente
```bash
npm install
npm run dev
```

## Licença
Este projeto é distribuído sob a licença **AGPL-3.0** (veja [LICENSE](./LICENSE)), reutilizando o motor `editcore` / `bentopdf-pdfium` do projeto open-source [BentoPDF](https://github.com/alam00000/bentopdf).
