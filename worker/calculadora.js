// Consulta da Calculadora da Reforma Tributária (/api/calculadora).
// O navegador calcula, a partir do CNPJ e do código, um identificador e uma chave. Só o
// identificador vem para cá, e só o registro dele volta, ainda cifrado: o servidor nunca
// recebe o CNPJ nem o código, e ninguém consegue baixar a lista de clientes.
//
// Os dados ficam em um arquivo JSON publicado junto com o site, sem banco de dados. Para
// trocar os dados, troca-se o arquivo e publica-se de novo.
//
// Este arquivo não importa nada de propósito: na versão estática ele é publicado sozinho,
// como _worker.js (veja scripts/estatico.mjs).

// npm run estatico troca este nome por uma pasta de nome aleatório: quem está de fora não
// descobre o endereço do arquivo, e por isso não consegue baixar a lista inteira.
const ARQUIVO = '/dados-calculadora/reforma-clientes.json';

const MIN = 60 * 1000, DIA = 24 * 60 * MIN;
// Erros permitidos. Contagem na memória de cada servidor do Cloudflare: sem banco, ela não é
// compartilhada entre eles e recomeça quando o servidor reinicia.
export const LIMITES = { curto: [10, 15 * MIN], dia: [30, DIA], site: [500, DIA] };

const json = (dados, status = 200) => new Response(JSON.stringify(dados), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});

// No IPv6 uma única conexão tem bilhões de endereços: conta pelo bloco /64.
export function origem(req) {
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::'), esq = a ? a.split(':') : [], dir = b ? b.split(':') : [];
  const meio = b === undefined ? [] : Array(Math.max(0, 8 - esq.length - dir.length)).fill('0');
  return [...esq, ...meio, ...dir].slice(0, 4).map(x => x.replace(/^0+(?=.)/, '').toLowerCase()).join(':');
}

export const contas = new Map(); // chave -> { n, ate }
// Soma antes de consultar: pedidos simultâneos não furam o limite.
function somar(chave, [max, janela], t) {
  let c = contas.get(chave);
  if (!c || c.ate < t) contas.set(chave, c = { n: 0, ate: t + janela });
  return ++c.n <= max;
}
function limpar(t) {
  if (contas.size < 5000) return;
  for (const [k, c] of contas) if (c.ate < t) contas.delete(k);
  for (const k of contas.keys()) { if (contas.size < 5000) break; if (k !== 'site') contas.delete(k); } // mais antigas primeiro
}

// Devolve o que está errado no arquivo, em palavras simples, ou null. Também usado no npm run estatico.
export function defeito(p) {
  const b64 = s => typeof s === 'string' && /^[A-Za-z0-9+/]+=*$/.test(s);
  if (!p || typeof p !== 'object' || p.versao !== 2) return 'o arquivo não está no formato da calculadora (versão 2)';
  if (typeof p.cbs !== 'number' || !(p.cbs > 0 && p.cbs < 100)) return 'a "cbs" precisa ser um número com ponto, sem aspas, como 10.5';
  if (!p.grupos || typeof p.grupos !== 'object' || !Object.keys(p.grupos).length) return 'faltam os "grupos"';
  for (const [g, x] of Object.entries(p.grupos)) if (!x || typeof x.nome !== 'string' || typeof x.reducao !== 'number' || x.reducao < 0 || x.reducao > 100) return `o grupo "${g}" precisa de "nome" e de "reducao" com um número de 0 a 100, sem aspas`;
  if (!b64(p.sal) || !(p.iteracoes >= 100000)) return 'o "sal" ou as "iteracoes" foram alterados';
  const itens = Object.entries(p.itens || {});
  if (!itens.length) return 'não há nenhuma empresa em "itens"';
  if (itens.some(([id, x]) => !/^[0-9a-f]{32}$/.test(id) || !x || !b64(x.i) || !b64(x.c))) return 'há uma empresa fora do formato em "itens"';
  return null;
}

// env.CALCULADORA só existe no computador: lê o arquivo direto de .local/
async function lerDados(req, env) {
  let t;
  if (env.CALCULADORA) t = env.CALCULADORA();
  else {
    const r = await env.ASSETS.fetch(new Request(new URL(ARQUIVO, req.url)));
    t = r.ok ? await r.text() : null;
  }
  if (!t) return { erro: 'Arquivo de dados não encontrado: o nome da pasta e do arquivo não podem mudar.' };
  let p; try { p = JSON.parse(t.replace(/^\uFEFF/, '')); } catch { return { erro: 'Arquivo de dados com erro de digitação: falta ou sobra vírgula, aspas ou chave.' }; }
  const d = defeito(p);
  return d ? { erro: `Arquivo de dados com problema: ${d}.` } : { pacote: p };
}

export async function consultar(req, env) {
  if (req.method === 'GET') {
    const { pacote, erro } = await lerDados(req, env);
    if (erro) return json({ erro }, 503);
    const { versao, gerado_em, cbs, grupos, sal, iteracoes } = pacote; // nunca os itens
    return json({ versao, gerado_em, cbs, grupos, sal, iteracoes });
  }
  if (req.method !== 'POST') return json({ erro: 'Operação não permitida.' }, 405);
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({ erro: 'Origem não autorizada.' }, 403);

  const corpo = await req.text();
  let id; try { id = JSON.parse(corpo.slice(0, 200)).id; } catch { /* tratado abaixo */ }
  if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) return json({ erro: 'Consulta inválida.' }, 400);

  const t = Date.now(), ip = origem(req);
  // nesta ordem: quem já estourou o próprio limite não gasta o do site inteiro
  const limites = [['curto:' + ip, LIMITES.curto], ['dia:' + ip, LIMITES.dia], ['site', LIMITES.site]];
  for (const [chave, limite] of limites) {
    if (somar(chave, limite, t)) continue;
    if (chave === 'site') console.error('Calculadora: limite diário de consultas erradas do site atingido.');
    return json({ erro: chave.startsWith('curto:')
      ? 'Muitas tentativas. Aguarde 15 minutos e tente de novo, ou fale com a Hiper.'
      : 'Consulta bloqueada por excesso de tentativas. Tente de novo amanhã ou fale com a Hiper.' }, 429);
  }

  limpar(t);
  const { pacote, erro } = await lerDados(req, env);
  const item = pacote && Object.hasOwn(pacote.itens, id) ? pacote.itens[id] : null;
  if (!erro && !item) return json({ erro: 'CNPJ e código não conferem.' }, 404);
  // acertou (ou a falha é nossa): devolve a tentativa, porque só os erros contam
  for (const [chave] of limites) { const c = contas.get(chave); if (c && c.n > 0) c.n--; }
  return erro ? json({ erro }, 503) : json({ i: item.i, c: item.c });
}

// Usado só na versão estática, em que este arquivo é o servidor inteiro.
export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (p !== '/api/calculadora') return json({ erro: 'Recurso não encontrado.' }, 404);
    try { return await consultar(req, env); } catch (e) {
      console.error('Calculadora:', e && e.message);
      return json({ erro: 'Não foi possível consultar agora. Tente de novo em instantes.' }, 500);
    }
  },
};
