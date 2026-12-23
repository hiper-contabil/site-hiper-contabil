// Endereços para o Google. A calculadora e o CNPJ Técnico ficam de fora de propósito.
// As publicações do blog entram depois (worker/paginas.js e scripts/estatico.mjs).
import { SITE } from '@/data/contato';
import { linkSolucao, solucoes } from '@/data/solucoes';
import { COM_LOGIN } from '@/lib/versao';

const paginas = [
  '/', '/a-hiper', '/videos', '/blog', ...(COM_LOGIN ? ['/formularios'] : []), '/privacidade', '/modelos', '/contato', '/trabalhe-conosco',
  ...solucoes.map(s => linkSolucao(s.slug)), '/emissao-guia-INSS',
];

export const GET = () => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paginas.map(p => `  <url><loc>${SITE}${p}</loc></url>\n`).join('')}</urlset>\n`,
  { headers: { 'Content-Type': 'application/xml' } },
);
