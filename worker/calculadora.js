// Consulta da Calculadora da Reforma Tributária (/api/calculadora).
// O navegador calcula, a partir do CNPJ e do código, um identificador e uma chave. Só o
// identificador vem para cá, e só o registro dele volta, ainda cifrado: o servidor nunca
// recebe o CNPJ nem o código, e ninguém consegue baixar a lista de clientes.
//
// Este arquivo não importa nada de propósito: na versão estática ele é publicado sozinho,
// como _worker.js (veja scripts/estatico.mjs).

const MIN = 60 * 1000, DIA = 24 * 60 * MIN;
// Erros permitidos. O limite do site inteiro segura quem troca de endereço a cada tentativa.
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

// Soma antes de consultar, em uma única operação: pedidos simultâneos não furam o limite.
async function somar(env, chave, [max, janela], t) {
  const r = await env.DB.prepare(`INSERT INTO calc_tentativas(chave,n,ate) VALUES(?1,1,?2)
    ON CONFLICT(chave) DO UPDATE SET n=CASE WHEN ate<?3 THEN 1 ELSE n+1 END, ate=CASE WHEN ate<?3 THEN ?2 ELSE ate END
    RETURNING n`).bind(chave, t + janela, t).first();
  return r.n <= max;
}

export async function consultar(req, env) {
  if (req.method === 'GET') {
    const c = await env.DB.prepare('SELECT dados FROM calc_config WHERE id=1').first();
    return c ? json(JSON.parse(c.dados)) : json({ erro: 'Calculadora sem dados.' }, 503);
  }
  if (req.method !== 'POST') return json({ erro: 'Operação não permitida.' }, 405);
  if (req.headers.get('origin') !== new URL(req.url).origin) return json({ erro: 'Origem não autorizada.' }, 403);

  const corpo = await req.text();
  let id; try { id = JSON.parse(corpo.slice(0, 200)).id; } catch { /* tratado abaixo */ }
  if (typeof id !== 'string' || !/^[0-9a-f]{32}$/.test(id)) return json({ erro: 'Consulta inválida.' }, 400);

  const t = Date.now(), ip = origem(req);
  // nesta ordem: quem já estourou o próprio limite não gasta o do site inteiro
  const contas = [['curto:' + ip, LIMITES.curto], ['dia:' + ip, LIMITES.dia], ['site', LIMITES.site]];
  for (const [chave, limite] of contas) {
    if (await somar(env, chave, limite, t)) continue;
    if (chave === 'site') console.error('Calculadora: limite diário de consultas erradas do site atingido.');
    return json({ erro: chave.startsWith('curto:')
      ? 'Muitas tentativas. Aguarde 15 minutos e tente de novo, ou fale com a Hiper.'
      : 'Consulta bloqueada por excesso de tentativas. Tente de novo amanhã ou fale com a Hiper.' }, 429);
  }

  const item = await env.DB.prepare('SELECT iv AS i, cifra AS c FROM calc_itens WHERE id=?').bind(id).first();
  if (!item) {
    await env.DB.prepare('DELETE FROM calc_tentativas WHERE ate<?').bind(t).run();
    return json({ erro: 'CNPJ e código não conferem.' }, 404);
  }
  // acertou: devolve a tentativa, porque só os erros contam
  await env.DB.batch(contas.map(([chave]) => env.DB.prepare('UPDATE calc_tentativas SET n=n-1 WHERE chave=? AND n>0').bind(chave)));
  return json(item);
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
