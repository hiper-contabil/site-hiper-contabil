// Configuração do Astro. O resultado do build é só arquivo estático (HTML, CSS e JS).
//
// Existem duas versões do site, escolhidas pela variável PUBLIC_VERSAO:
//   completa (padrão)  com portal das empresas e painel (npm run dev, npm run build -> dist/)
//   estatica           sem login, a que está no ar      (npm run estatico -> estatico/)
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import csp from './integracoes/csp.mjs';
import servidorLocal from './integracoes/servidor-local.mjs';
import paginasComLogin from './integracoes/paginas-com-login.mjs';

process.env.PUBLIC_VERSAO ||= 'completa';
process.env.ASTRO_TELEMETRY_DISABLED = '1';

export default defineConfig({
  site: 'https://www.hipercontabil.com.br',
  output: 'static',
  trailingSlash: 'never',
  outDir: './dist',
  // /contato sai como contato.html, do jeito que o Cloudflare espera
  build: { format: 'file', assets: '_astro', inlineStylesheets: 'never' },
  // tira espaços sobrando sem juntar palavras nem botões
  compressHTML: true,
  devToolbar: { enabled: false },
  server: { port: Number(process.env.PORT) || 8788 },
  integrations: [react(), paginasComLogin(), servidorLocal(), csp()],
  vite: {
    // nada de script pequeno embutido no HTML: a política de segurança (CSP) só aceita arquivos do site
    // CSS sem compactar: o compactador descarta regras repetidas com prefixo (sumia o desfoque da barra
    // lateral no Chrome e no Edge). O Cloudflare já comprime os arquivos no envio.
    build: { assetsInlineLimit: 0, cssMinify: false },
  },
});
