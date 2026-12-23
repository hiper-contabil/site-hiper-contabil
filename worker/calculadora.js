// Consulta da Calculadora da Reforma Tributária (/api/calculadora).
// O navegador calcula, a partir do CNPJ e do código, um identificador e uma chave. Só o
// identificador vem para cá, e só o registro dele volta, ainda cifrado: o servidor nunca
// recebe o CNPJ nem o código, e ninguém consegue baixar a lista de clientes.
//
// Os dados ficam em um arquivo JSON guardado no KV do Cloudflare (ligado ao projeto como
// CALCULADORA_DADOS, na chave reforma-clientes.json): trocar os dados é trocar o valor dessa
// chave, e publicar o site não mexe neles. Sem o KV, vale o arquivo publicado junto com o site.
//
// Este arquivo não importa nada de propósito: na versão estática ele é publicado sozinho,
// como _worker.js (veja scripts/estatico.mjs).

// npm run estatico troca este nome por uma pasta de nome aleatório: quem está de fora não
// descobre o endereço do arquivo, e por isso não consegue baixar a lista inteira.
const ARQUIVO = '/dados-calculadora/reforma-clientes.json';

const MIN = 60 * 1000, DIA = 24 * 60 * MIN;
// Erros permitidos. Contagem na memória de cada servidor do Cloudflare: sem banco, ela não é
// compartilhada entre eles e recomeça quando o servidor reinicia.
// "empresa" só vale no cadastro versão 3, em que o servidor reconhece o CNPJ (sem saber qual é):
// erros seguidos no mesmo CNPJ travam esse CNPJ por um dia, venham de quantos endereços vierem.
// Com o código de até 5 números (100 mil combinações), 8 erros por dia levam décadas para
// testar todos. Se existir um KV ligado como CALCULADORA_LIMITES, essa contagem fica guardada
// nele e vale para todos os servidores; sem KV, fica na memória como as outras.
export const LIMITES = { curto: [10, 15 * MIN], dia: [30, DIA], empresa: [8, DIA], site: [500, DIA] };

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
  if (!p || typeof p !== 'object' || (p.versao !== 2 && p.versao !== 3)) return 'o arquivo não está no formato da calculadora (versão 2 ou 3)';
  if (typeof p.cbs !== 'number' || !(p.cbs > 0 && p.cbs < 100)) return 'a "cbs" precisa ser um número com ponto, sem aspas, como 10.4';
  if (p.ibs !== undefined && (typeof p.ibs !== 'number' || !(p.ibs >= 0 && p.ibs < 100))) return 'o "ibs" precisa ser um número com ponto, sem aspas, como 0.1';
  if (!p.grupos || typeof p.grupos !== 'object' || !Object.keys(p.grupos).length) return 'faltam os "grupos"';
  for (const [g, x] of Object.entries(p.grupos)) if (!x || typeof x.nome !== 'string' || typeof x.reducao !== 'number' || x.reducao < 0 || x.reducao > 100) return `o grupo "${g}" precisa de "nome" e de "reducao" com um número de 0 a 100, sem aspas`;
  if (!b64(p.sal) || !(p.iteracoes >= 100000)) return 'o "sal" ou as "iteracoes" foram alterados';
  const itens = Object.entries(p.itens || {});
  if (!itens.length) return 'não há nenhuma empresa em "itens"';
  if (itens.some(([id, x]) => !/^[0-9a-f]{32}$/.test(id) || !x || !b64(x.i) || !b64(x.c) || (p.versao === 3 && !/^[0-9a-f]{32}$/.test(x.v)))) return 'há uma empresa fora do formato em "itens"';
  return null;
}

export const CHAVE = 'reforma-clientes.json';
const GUARDAR = MIN; // cada servidor relê o KV no máximo uma vez por minuto (o plano gratuito tem limite de leituras)
const lidos = new WeakMap(); // KV -> { t, ate }
async function lerKv(kv) {
  const agora = Date.now(), antes = lidos.get(kv);
  if (antes && antes.ate > agora) return antes.t;
  const t = await kv.get(CHAVE);
  if (t) lidos.set(kv, { t, ate: agora + GUARDAR });
  return t;
}

// env.CALCULADORA só existe no computador: lê o arquivo direto de .local/
async function lerDados(req, env) {
  let t;
  if (env.CALCULADORA) t = env.CALCULADORA();
  else if (env.CALCULADORA_DADOS) t = await lerKv(env.CALCULADORA_DADOS);
  if (!t && !env.CALCULADORA) {
    const r = await env.ASSETS.fetch(new Request(new URL(ARQUIVO, req.url)));
    t = r.ok ? await r.text() : null;
  }
  if (!t) return { erro: 'Arquivo de dados não encontrado. No KV, a chave precisa se chamar reforma-clientes.json; na pasta do site, o nome da pasta e do arquivo não podem mudar.' };
  let p; try { p = JSON.parse(t.replace(/^\uFEFF/, '')); } catch { return { erro: 'Arquivo de dados com erro de digitação: falta ou sobra vírgula, aspas ou chave.' }; }
  const d = defeito(p);
  return d ? { erro: `Arquivo de dados com problema: ${d}.` } : { pacote: p };
}

export async function consultar(req, env) {
  if (req.method === 'GET') {
    const { pacote, erro } = await lerDados(req, env);
    if (erro) return json({ erro }, 503);
    const { versao, gerado_em, cbs, ibs, grupos, sal, iteracoes } = pacote; // nunca os itens
    return json({ versao, gerado_em, cbs, ibs, grupos, sal, iteracoes });
  }
  if (req.method !== 'POST') return json({ erro: 'Operação não permitida.' }, 405);
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({ erro: 'Origem não autorizada.' }, 403);

  const corpo = await req.text();
  let id, prova; try { ({ id, prova } = JSON.parse(corpo.slice(0, 300))); } catch { /* tratado abaixo */ }
  if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) return json({ erro: 'Consulta inválida.' }, 400);
  if (prova !== undefined && (typeof prova !== 'string' || !/^[0-9a-f]{32}$/.test(prova))) return json({ erro: 'Consulta inválida.' }, 400);

  const t = Date.now(), ip = origem(req);
  // nesta ordem: quem já estourou o próprio limite não gasta o do site inteiro
  const limites = [['curto:' + ip, LIMITES.curto], ['dia:' + ip, LIMITES.dia]];
  if (prova) limites.push(['empresa:' + id, LIMITES.empresa]);
  limites.push(['site', LIMITES.site]);
  for (const [chave, limite] of limites) {
    if (chave.startsWith('empresa:') ? await somarEmpresa(env, chave, limite, t) : somar(chave, limite, t)) continue;
    if (chave === 'site') console.error('Calculadora: limite diário de consultas erradas do site atingido.');
    return json({ erro: chave.startsWith('curto:')
      ? 'Muitas tentativas. Aguarde 15 minutos e tente de novo, ou fale com a Hiper.'
      : chave.startsWith('empresa:')
        ? 'Por segurança, este CNPJ ficou bloqueado na calculadora até amanhã por excesso de tentativas. Fale com a Hiper.'
        : 'Consulta bloqueada por excesso de tentativas. Tente de novo amanhã ou fale com a Hiper.' }, 429);
  }

  limpar(t);
  const { pacote, erro } = await lerDados(req, env);
  let item = pacote && Object.hasOwn(pacote.itens, id) ? pacote.itens[id] : null;
  // Versão 3: o id só acha o CNPJ; o código é conferido pela prova. Mesma resposta para
  // "CNPJ não é cliente" e "código errado", para não revelar quem é cliente.
  if (item && pacote.versao === 3 && !(prova && (await resumo(prova)) === item.v)) item = null;
  if (!erro && !item) return json({ erro: 'CNPJ e código não conferem.' }, 404);
  // acertou (ou a falha é nossa): devolve a tentativa, porque só os erros contam
  for (const [chave] of limites) {
    if (chave.startsWith('empresa:')) { await zerarEmpresa(env, chave); continue; }
    const c = contas.get(chave); if (c && c.n > 0) c.n--;
  }
  return erro ? json({ erro }, 503) : json({ i: item.i, c: item.c });
}

// SHA-256 da prova (32 primeiros caracteres em hexadecimal): o arquivo guarda só este resumo.
export async function resumo(prova) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prova)));
  return Array.from(h.slice(0, 16), x => x.toString(16).padStart(2, '0')).join('');
}

// Contagem por empresa: no KV, se houver (vale para todos os servidores), senão na memória.
async function somarEmpresa(env, chave, [max, janela], t) {
  const kv = env && env.CALCULADORA_LIMITES;
  if (!kv) return somar(chave, [max, janela], t);
  const n = (parseInt(await kv.get(chave), 10) || 0) + 1;
  await kv.put(chave, String(n), { expirationTtl: Math.round(janela / 1000) });
  return n <= max;
}
async function zerarEmpresa(env, chave) {
  const kv = env && env.CALCULADORA_LIMITES;
  if (kv) await kv.delete(chave); else contas.delete(chave);
}

// Usado só na versão estática, em que este arquivo é o servidor inteiro.
export default {
  async fetch(req, env) {
    const p = new URL(req.url).pathname;
    // O cadastro cifrado nunca é entregue direto a quem pede pelo endereço: só este servidor
    // o lê (env.ASSETS.fetch, em lerDados). O _routes.json manda esse caminho para cá.
    let aberto = p; try { aberto = decodeURIComponent(p); } catch { /* endereço malformado */ } // "%2D" é "-"
    if (/^\/+dados-calculadora[-/]/i.test(aberto))
      return new Response('Não encontrado.', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    if (!p.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (p !== '/api/calculadora') return json({ erro: 'Recurso não encontrado.' }, 404);
    try { return await consultar(req, env); } catch (e) {
      console.error('Calculadora:', e && e.message);
      return json({ erro: 'Não foi possível consultar agora. Tente de novo em instantes.' }, 500);
    }
  },
};
