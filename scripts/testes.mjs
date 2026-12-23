// npm test — monta o site (dist/) e testa a API com banco em memória, dados fictícios e Instagram simulado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import worker from '../worker/index.js';
import { abrirBanco, ASSETS, atender } from './local.mjs';
import { cnpjComDv, validarCnpj, validarCpf, campos, visivel, fichaEmBranco, validarFicha } from '../src/lib/ficha/esquema.ts';
import { criarContas } from '../src/lib/calculadora/contas.ts';
import { calcularSalarioBase, MINIMO, TETO, valorDaGuia } from '../src/lib/guia-inss.ts';
import { lerMascarado, mascararValor } from '../src/lib/mascara-valor.ts';
import { hashesDosScripts } from '../integracoes/csp.mjs';
import { formatar } from '../worker/paginas.js';
import estatica, { LIMITES, origem, contas, defeito, resumo } from '../worker/calculadora.js';

const senha = randomBytes(8).toString('hex'), outra = randomBytes(8).toString('hex');
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1, 0xff, 0xd9]);
function ambiente() {
  const env = { SEGREDO: randomBytes(32).toString('hex'), CODIGO_INSTALACAO: randomBytes(8).toString('hex'), DB: abrirBanco(':memory:'), ASSETS };
  const tratar = atender(worker, env);
  const cliente = (base = 'https://site.test') => {
    const jar = {}; let csrf = '';
    const ch = async (metodo, rota, dados, h = {}) => {
      const r = await tratar(new Request(base + rota, { method: metodo, body: dados === undefined ? undefined : JSON.stringify(dados), headers: { Cookie: Object.entries(jar).map(x => x.join('=')).join('; '), ...(metodo === 'GET' ? {} : { 'Content-Type': 'application/json', Origin: base, 'X-CSRF-Token': csrf }), ...h } }));
      const c = r.headers.get('set-cookie'); if (c) { const [k, v] = c.split(';')[0].split('='); jar[k] = v; ch.cookie = c; }
      const t = await r.text(); let d = t; try { d = JSON.parse(t); } catch { /* html */ }
      if (d.csrf) csrf = d.csrf;
      return { s: r.status, d, h: r.headers };
    };
    ch.csrf = v => { csrf = v; };
    return ch;
  };
  return { env, cliente };
}
async function master(a) {
  const c = a.cliente();
  const r = await c('POST', '/api/equipe/primeiro-acesso', { codigo: a.env.CODIGO_INSTALACAO, name: 'Master', email: 'm@exemplo.test', password: senha });
  assert.equal(r.s, 201);
  return c;
}
const post = x => ({ title: 'Aviso', slug: 'aviso', category: 'Comunicados', date: '2026-11-25', summary: 'Resumo', body: 'Texto', cover: '', status: 'publicado', ...x });
const CNPJ1 = cnpjComDv('112223330001'), CNPJ2 = cnpjComDv('AB1223330001');
const cadastro = (cnpj, x) => ({ cnpj, company: 'Empresa Fictícia', name: 'Responsável', email: 'r@exemplo.test', phone: '(27) 90000-0000', password: senha, aceite: true, ...x });
async function empresaLiberada(a, m, cnpj) {
  const c = a.cliente();
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro(cnpj))).s, 201);
  const e = (await m('GET', '/api/painel/empresas')).d.itens.find(x => x.cnpj === cnpj);
  assert.equal((await m('PUT', '/api/painel/empresas/' + e.id, { status: 'ativo' })).s, 200);
  assert.equal((await c('POST', '/api/empresa/entrar', { cnpj, password: senha })).s, 200);
  return { c, id: e.id };
}
function fichaCompleta() {
  const d = { ...fichaEmBranco(), confirmed: true, company: 'x' };
  for (let k = 0; k < 2; k++) for (const c of campos) {
    if (!visivel(c, d) || !c.required) continue;
    d[c.key] = c.type === 'select' ? (c.opcoes.includes('Não') ? 'Não' : c.opcoes[0]) : c.type === 'date' ? '2000-01-01' : c.type === 'number' ? '10' : 'Teste';
  }
  Object.assign(d, { cpf: '529.982.247-25', cep: '29050-680', mobile: '27999990000', email: 'f@exemplo.test', workerName: 'Pessoa Fictícia' });
  d.schedule.forEach(r => { if (r.working) Object.assign(r, { start: '08:00', breakOut: '12:00', back: '13:00', end: '17:00' }); });
  return d;
}

test('documentos: CPF, CNPJ numérico e alfanumérico', () => {
  assert.ok(validarCpf('529.982.247-25')); assert.ok(!validarCpf('111.111.111-11')); assert.ok(!validarCpf('529.982.247-24'));
  assert.ok(validarCnpj('11.222.333/0001-81')); assert.ok(validarCnpj('12.ABC.345/01DE-35')); assert.ok(!validarCnpj('11.222.333/0001-80'));
});

test('ficha: campos condicionais, dependentes e jornada', () => {
  assert.deepEqual(validarFicha(fichaCompleta()), {});
  const d = fichaCompleta(); d.hasDependents = 'Sim'; d.experience = 'Sim'; d.schedule[0].back = '18:00';
  const e = validarFicha(d);
  assert.ok(e.dependents && e.initialDays && e.renewable && e['jornada-0']);
  const n = fichaCompleta(); Object.assign(n.schedule[0], { start: '22:00', breakOut: '02:00', back: '03:00', end: '06:00', overnight: true });
  assert.deepEqual(validarFicha(n), {});
});

test('primeiro acesso exige o código e só acontece uma vez', async () => {
  const a = ambiente(), c = a.cliente(), d = { codigo: 'errado', name: 'X', email: 'x@exemplo.test', password: senha };
  assert.equal((await c('POST', '/api/equipe/primeiro-acesso', d)).s, 403);
  assert.equal((await c('POST', '/api/equipe/primeiro-acesso', { ...d, codigo: a.env.CODIGO_INSTALACAO, password: 'curta' })).s, 400);
  const m = await master(a);
  assert.match(m.cookie, /HttpOnly; SameSite=Strict; Path=\/api;.*Secure/);
  assert.equal((await c('POST', '/api/equipe/primeiro-acesso', { ...d, codigo: a.env.CODIGO_INSTALACAO })).s, 409);
});

test('login: senha errada, limite de tentativas, logout, origem e CSRF', async () => {
  const a = ambiente(), m = await master(a), c = a.cliente();
  for (let i = 0; i < 8; i++) assert.equal((await c('POST', '/api/equipe/entrar', { email: 'm@exemplo.test', password: 'x' })).s, 401);
  assert.equal((await c('POST', '/api/equipe/entrar', { email: 'm@exemplo.test', password: senha })).s, 429);
  assert.equal((await m('PUT', '/api/painel/posts/p1', post(), { Origin: 'https://outro.test' })).s, 403);
  assert.equal((await m('PUT', '/api/painel/posts/p1', post(), { 'X-CSRF-Token': 'x' })).s, 403);
  assert.equal((await a.cliente()('GET', '/api/painel/posts')).s, 401);
  assert.equal((await m('POST', '/api/equipe/sair', {})).s, 200);
  assert.equal((await m('GET', '/api/painel/posts')).s, 401);
});

test('permissões por área, bloqueio e troca de senha derrubam a sessão', async () => {
  const a = ambiente(), m = await master(a), c = a.cliente();
  const u = { name: 'Colab', email: 'c@exemplo.test', role: 'restricted', active: true, permissions: ['posts'], password: outra };
  const itens = (await m('POST', '/api/painel/usuarios', u)).d.itens, col = itens.find(x => x.email === u.email);
  assert.ok(!JSON.stringify(itens).includes('hash') && !JSON.stringify(itens).includes('salt'));
  assert.equal((await c('POST', '/api/equipe/entrar', { email: u.email, password: outra })).s, 200);
  assert.equal((await c('GET', '/api/painel/posts')).s, 200);
  for (const r of ['videos', 'fichas', 'empresas', 'usuarios', 'instagram']) assert.equal((await c('GET', '/api/painel/' + r)).s, 403, r);
  assert.equal((await c('POST', '/api/painel/usuarios', { ...u, email: 'z@exemplo.test', role: 'master' })).s, 403);
  assert.equal((await c('POST', '/api/equipe/senha', { atual: 'errada', nova: senha })).s, 403);
  assert.equal((await c('POST', '/api/equipe/senha', { atual: outra, nova: senha + 'x' })).s, 200);
  assert.equal((await c('GET', '/api/painel/posts')).s, 200);
  assert.equal((await m('PUT', '/api/painel/usuarios/' + col.id, { ...u, password: '', active: false })).s, 200);
  assert.equal((await c('GET', '/api/painel/posts')).s, 401);
  assert.equal((await c('POST', '/api/equipe/entrar', { email: u.email, password: senha + 'x' })).s, 401);
});

test('blog: rascunho escondido, publicação no servidor, conflito e HTML tratado como texto', async () => {
  const a = ambiente(), m = await master(a), v = a.cliente();
  const r = await m('PUT', '/api/painel/posts/p1', post({ status: 'rascunho' }));
  assert.equal(r.s, 200);
  assert.equal((await v('GET', '/blog/aviso')).s, 404);
  const mal = '<script>alert(1)</script> $& "aspas"';
  const p = await m('PUT', '/api/painel/posts/p1', post({ title: mal, summary: mal, body: `## Sub\n\n- um\n- dois\n\n${mal} https://exemplo.test/a.`, version: r.d.version }));
  assert.equal(p.s, 200);
  const pg = await v('GET', '/blog/aviso');
  assert.equal(pg.s, 200);
  assert.ok(!pg.d.includes('<script>alert'));
  assert.ok(pg.d.includes('&lt;script&gt;alert(1)&lt;/script&gt; $&amp; &quot;aspas&quot;'));
  assert.ok(pg.d.includes('<h2>Sub</h2>') && pg.d.includes('<li>um</li>') && pg.d.includes('href="https://exemplo.test/a"'));
  assert.ok(pg.h.get('content-security-policy') === null || pg.h.get('content-security-policy').includes("default-src 'self'"));
  assert.ok((await v('GET', '/blog')).d.includes('href="/blog/aviso"'));
  assert.ok((await v('GET', '/sitemap.xml')).d.includes('/blog/aviso</loc>'));
  assert.equal((await m('PUT', '/api/painel/posts/p1', post({ version: 1 }))).s, 409);
  assert.equal((await m('PUT', '/api/painel/posts/p2', post())).s, 409);
  assert.equal((await m('PUT', '/api/painel/posts/p3', post({ slug: 'x', cover: 'javascript:alert(1)' }))).s, 400);
  assert.equal((await m('PUT', '/api/painel/posts/p3', post({ slug: 'x', body: '' }))).s, 400);
  assert.equal((await m('DELETE', '/api/painel/posts/p1', { version: p.d.version })).s, 409);
  assert.equal((await v('GET', '/blog/nao-existe')).s, 404);
  assert.equal(formatar('a < b'), '<p>a &lt; b</p>');
});

test('vídeos: carga inicial, ocultar, destacar e link inválido', async () => {
  const a = ambiente(), m = await master(a), v = a.cliente();
  const n = (await v('GET', '/api/conteudo')).d.videos;
  assert.equal(n.length, 88); assert.equal(n.filter(x => x.destaque).length, 6);
  const x = (await m('GET', '/api/painel/videos')).d.itens[0];
  assert.equal((await m('PUT', '/api/painel/videos/' + x.id, { ...x, status: 'oculto' })).s, 200);
  assert.ok(!(await v('GET', '/api/conteudo')).d.videos.some(y => y.url === x.url));
  assert.equal((await m('PUT', '/api/painel/videos/' + x.id, { ...x, featured: false })).s, 409);
  const novo = { title: 'N', description: '', date: '', featured: true, status: 'publicado' };
  assert.equal((await m('POST', '/api/painel/videos', { ...novo, url: 'https://evil.test/reel/a/' })).s, 400);
  assert.equal((await m('POST', '/api/painel/videos', { ...novo, url: x.url })).s, 409);
  assert.equal((await m('POST', '/api/painel/videos', { ...novo, url: 'https://www.instagram.com/hiper.contabil/reel/NOVO_1/?x=1' })).s, 201);
});

test('Instagram: importa, preserva o oculto, renova o token e informa erro', async t => {
  const a = ambiente(), m = await master(a), real = globalThis.fetch, pedidos = [];
  t.after(() => { globalThis.fetch = real; });
  assert.equal((await m('POST', '/api/painel/instagram/sincronizar', {})).d.configurado, false);
  a.env.IG_TOKEN = 'token-de-teste';
  const antigo = (await m('GET', '/api/painel/videos')).d.itens[0];
  await m('PUT', '/api/painel/videos/' + antigo.id, { ...antigo, status: 'oculto', title: 'Meu título' });
  let modo = 'ok';
  globalThis.fetch = async (u, o) => {
    pedidos.push([String(u), o?.headers?.Authorization]);
    if (String(u).includes('refresh_access_token')) return Response.json({ access_token: 'token-renovado' });
    if (modo === 'erro') return Response.json({ error: { code: 190 } }, { status: 400 });
    if (String(u) === 'https://cdn.test/c.jpg') return new Response(JPG, { headers: { 'Content-Type': 'image/jpeg' } });
    if (String(u) === 'https://cdn.test/html') return new Response('<html>', { headers: { 'Content-Type': 'text/html' } });
    const item = (permalink, x) => ({ id: '1', media_type: 'VIDEO', permalink, timestamp: '2026-11-20T12:00:00+0000', thumbnail_url: 'https://cdn.test/c.jpg', media_url: 'https://cdn.test/v.mp4', caption: 'Primeira linha #tag\nresto', ...x });
    return Response.json({ data: [item(antigo.url), item('https://www.instagram.com/reel/INEDITO/', { thumbnail_url: 'https://cdn.test/html' }), item('https://www.instagram.com/p/FOTO/', { media_type: 'IMAGE' })] });
  };
  const r = await m('POST', '/api/painel/instagram/sincronizar', {});
  assert.equal(r.d.importados, 1); assert.equal(r.d.erro, '');
  assert.ok(!JSON.stringify(r.d).includes('token-de-teste'));
  const l = (await m('GET', '/api/painel/videos')).d.itens, velho = l.find(x => x.id === antigo.id), novo = l.find(x => x.url.includes('INEDITO'));
  assert.equal(velho.status, 'oculto'); assert.equal(velho.title, 'Meu título'); assert.equal(velho.thumbnail, 'https://cdn.test/c.jpg');
  assert.equal(novo.title, 'Primeira linha'); assert.equal(novo.featured, 1);
  // capa: guarda cópia da imagem válida e recusa o que não é imagem
  assert.equal(r.d.capasNovas, 1); assert.equal(r.d.capasPendentes, 1);
  const cod = antigo.url.match(/\/reel\/([\w-]+)/)[1];
  const pub = (await a.cliente()('GET', '/api/conteudo')).d.videos;
  assert.equal(pub.find(x => x.url === antigo.url), undefined); // está oculto
  await m('PUT', '/api/painel/videos/' + antigo.id, { ...antigo, version: antigo.version + 1, status: 'publicado', title: 'Meu título' });
  const vis = (await a.cliente()('GET', '/api/conteudo')).d.videos;
  assert.equal(vis.find(x => x.url === antigo.url).capa, '/api/capa/' + cod);
  assert.equal(vis.find(x => x.url.includes('INEDITO')).capa, 'https://cdn.test/html');
  const img = await worker.fetch(new Request('https://site.test/api/capa/' + cod), a.env);
  assert.equal(img.status, 200); assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual(new Uint8Array(await img.arrayBuffer()), JPG);
  assert.equal((await worker.fetch(new Request('https://site.test/api/capa/NAOEXISTE'), a.env)).status, 404);
  assert.equal((await worker.fetch(new Request('https://site.test/api/capa/..%2Fx'), a.env)).status, 404);
  const s = await a.env.DB.prepare("SELECT value FROM settings WHERE key='ig_token'").first();
  assert.ok(!s.value.includes('token-de-teste'));
  await a.env.DB.prepare("UPDATE settings SET value=json_set(value,'$.renovado',0) WHERE key='ig_token'").run();
  await worker.scheduled({}, a.env, { waitUntil: p => { a.p = p; } }); await a.p;
  assert.equal(pedidos.findLast(([u]) => u.includes('/media?'))[1], 'Bearer token-renovado');
  modo = 'erro';
  const e = (await m('POST', '/api/painel/instagram/sincronizar', {})).d;
  assert.match(e.erro, /expirou/); assert.ok(e.ultimoSucesso);
});

test('empresa: cadastro pendente, liberação, duplicidade e redefinição de senha', async () => {
  const a = ambiente(), m = await master(a), c = a.cliente();
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro('11222333000180'))).s, 400);
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro(CNPJ1, { aceite: false }))).s, 400);
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro(CNPJ1))).s, 201);
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro(CNPJ1))).s, 409);
  assert.match((await c('POST', '/api/empresa/entrar', { cnpj: CNPJ1, password: senha })).d.erro, /aguarda a liberação/);
  assert.equal((await c('POST', '/api/empresa/entrar', { cnpj: CNPJ1, password: 'x' })).s, 401);
  assert.equal((await c('POST', '/api/empresa/fichas', {})).s, 401);
  const e = (await m('GET', '/api/painel/empresas')).d.itens[0];
  assert.ok(!('hash' in e) && !('salt' in e) && !('reset_hash' in e));
  await m('PUT', '/api/painel/empresas/' + e.id, { status: 'ativo' });
  assert.equal((await c('POST', '/api/empresa/entrar', { cnpj: CNPJ1, password: senha })).s, 200);
  const { codigo } = (await m('POST', `/api/painel/empresas/${e.id}/codigo`, {})).d;
  assert.equal((await c('POST', '/api/empresa/redefinir', { cnpj: CNPJ1, codigo: 'ERRADO', password: outra })).s, 403);
  assert.equal((await c('POST', '/api/empresa/redefinir', { cnpj: CNPJ1, codigo, password: outra })).s, 200);
  assert.equal((await c('GET', '/api/empresa/fichas')).s, 401);
  assert.equal((await c('POST', '/api/empresa/redefinir', { cnpj: CNPJ1, codigo, password: senha })).s, 403);
  assert.equal((await c('POST', '/api/empresa/entrar', { cnpj: CNPJ1, password: outra })).s, 200);
  await m('PUT', '/api/painel/empresas/' + e.id, { status: 'bloqueado' });
  assert.equal((await c('GET', '/api/empresa/fichas')).s, 401);
});

test('ficha: rascunho, isolamento, envio, correção, reenvio e conclusão', async () => {
  const a = ambiente(), m = await master(a), A = (await empresaLiberada(a, m, CNPJ1)).c, B = (await empresaLiberada(a, m, CNPJ2)).c;
  const id = (await A('POST', '/api/empresa/fichas', {})).d.id, u = '/api/empresa/fichas/' + id;
  let f = (await A('GET', u)).d;
  assert.match(f.protocol, /^ADM-\d{4}-000001$/);
  assert.equal((await m('GET', '/api/painel/fichas')).d.itens.length, 0);
  assert.equal((await m('GET', '/api/painel/fichas/' + id)).s, 404);
  assert.equal((await B('GET', u)).s, 404);
  assert.equal((await B('PUT', u, { revision: 1, data: fichaCompleta() })).s, 404);
  const inc = await A('POST', u + '/enviar', { revision: f.revision, data: f.data });
  assert.equal(inc.s, 422); assert.ok(Object.keys(inc.d.campos).length > 20);
  f = (await A('PUT', u, { revision: f.revision, data: { ...fichaCompleta(), company: 'Outra', invasor: 'x' } })).d;
  assert.equal(f.data.company, 'Empresa Fictícia'); assert.ok(!('invasor' in f.data));
  assert.equal((await A('PUT', u, { revision: 1, data: f.data })).s, 409);
  f = (await A('POST', u + '/enviar', { revision: f.revision, data: f.data })).d;
  assert.equal(f.status, 'enviado');
  assert.equal((await A('PUT', u, { revision: f.revision, data: f.data })).s, 409);
  const p = '/api/painel/fichas/' + id;
  assert.equal((await m('POST', p, { revision: f.revision, status: 'concluido' })).s, 409);
  f = (await m('POST', p, { revision: f.revision, status: 'em_analise' })).d;
  assert.equal((await m('POST', p, { revision: f.revision, status: 'rejeitado', reason: '' })).s, 400);
  assert.equal((await m('POST', p, { revision: f.revision, status: 'rejeitado', reason: 'x', notes: { nada: 'x' } })).s, 400);
  f = (await m('POST', p, { revision: f.revision, status: 'rejeitado', reason: 'Falta o número', notes: { number: 'Informe' } })).d;
  f = (await A('GET', u)).d;
  assert.equal(f.reason, 'Falta o número'); assert.equal(f.notes.number, 'Informe');
  assert.ok(!JSON.stringify(f.history).includes('"Master"'));
  f = (await A('POST', u + '/enviar', { revision: f.revision, data: f.data })).d;
  assert.equal(f.reason, '');
  f = (await m('POST', p, { revision: f.revision, status: 'em_analise' })).d;
  f = (await m('POST', p, { revision: f.revision, status: 'concluido' })).d;
  assert.equal(f.history.length, 6);
  assert.deepEqual(f.history.map(x => x.status), ['concluido', 'em_analise', 'enviado', 'rejeitado', 'em_analise', 'enviado']);
  assert.equal((await A('POST', '/api/empresa/fichas', {})).s, 201);
  assert.equal((await B('GET', '/api/empresa/fichas')).d.itens.length, 0);
  assert.equal((await A('GET', '/api/painel/fichas')).s, 401);
});

test('servidor sem SEGREDO não cria contas; rota inexistente; erro interno não vaza detalhes', async () => {
  const a = ambiente(), c = a.cliente(); a.env.SEGREDO = '';
  assert.equal((await c('POST', '/api/empresa/cadastrar', cadastro(CNPJ1))).s, 500);
  assert.equal((await c('GET', '/api/xyz')).s, 404);
  a.env.DB = { prepare() { throw Error('segredo interno'); }, batch() { throw Error('segredo interno'); } };
  const l = console.error; console.error = () => {};
  const r = await c('GET', '/api/conteudo'); console.error = l;
  assert.equal(r.s, 500); assert.ok(!JSON.stringify(r.d).includes('segredo interno'));
});

const arquivos = (pasta, tipo) => readdirSync(pasta, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => tipo.test(f));
// a política de segurança só aceita script de arquivo, e os das ilhas React pela impressão digital
function conferirCsp(pasta) {
  const csp = readFileSync(pasta + '/_headers', 'utf8').match(/script-src ([^;]*)/)[1], hashes = hashesDosScripts(pasta);
  assert.ok(!/unsafe/.test(csp)); assert.ok(hashes.length > 0);
  for (const h of hashes) assert.ok(csp.includes(h), h);
  for (const f of arquivos(pasta, /\.html$/)) assert.ok(!/<[^>]+\son(click|load|error|submit|change|input)=/i.test(readFileSync(pasta + '/' + f, 'utf8')), f + ' tem evento embutido');
}

test('segurança: os scripts das páginas estão autorizados no _headers', () => conferirCsp('dist'));

test('links internos das páginas existem', async () => {
  const falhas = [], vistos = new Map(), htmls = arquivos('dist', /\.html$/);
  assert.ok(htmls.length >= 24);
  const a = ambiente(), c = a.cliente();
  for (const f of htmls) {
    const t = readFileSync('dist/' + f, 'utf8');
    for (const [, h] of t.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
      if (/^(https?:|mailto:|tel:|data:)/.test(h)) continue;
      const alvo = new URL(h, 'https://site.test/' + f).pathname;
      if (!vistos.has(alvo)) vistos.set(alvo, (await c('GET', alvo)).s);
      if (vistos.get(alvo) !== 200) falhas.push(`${f} -> ${h} (${vistos.get(alvo)})`);
    }
  }
  assert.deepEqual([...new Set(falhas)], []);
});

test('versão estática: sem login, com vídeos e blog fixos e links funcionando', async () => {
  const { gerar } = await import('./estatico.mjs');
  const { criarAssets } = await import('./local.mjs');
  const { mkdtempSync, rmSync, existsSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join, dirname } = await import('node:path');
  const saida = join(mkdtempSync(join(tmpdir(), 'hiper-')), 'estatico');
  try {
    // banco com a capa de um vídeo já guardada: vira arquivo na versão estática
    const banco = join(dirname(saida), 'banco.sqlite'), db = abrirBanco(banco);
    await db.prepare('INSERT INTO capas VALUES(?,?,?,?)').bind('Ddogr88xvN2', 'image/jpeg', Buffer.from(JPG).toString('base64'), '2026-11-28').run();
    db.fechar();
    const clientes = join(dirname(saida), 'reforma-clientes.json'), ficticio = await pacoteFicticio([[CNPJ1, '123', A1]]);
    await assert.rejects(gerar({ saida, banco, clientes }), /Faltam os dados/);
    writeFileSync(clientes, JSON.stringify({ ...ficticio, cbs: '10,5' })); await assert.rejects(gerar({ saida, banco, clientes }), /cbs/);
    writeFileSync(clientes, JSON.stringify(ficticio));
    const r = await gerar({ saida, banco, clientes });
    assert.equal(r.capas, 1);
    assert.equal(r.videos, 88); assert.equal(r.destaques, 6); assert.equal(r.posts, 1);
    for (const f of ['admin.html', 'formularios.html']) assert.ok(!existsSync(join(saida, f)), f);
    assert.deepEqual(arquivos(join(saida, '_astro'), /Painel|Portal|portal/), []);
    conferirCsp(saida);
    const A = criarAssets(saida), pegar = async u => { const x = await A.fetch(new Request('https://site.test' + u)); return { s: x.status, t: await x.text(), h: x.headers }; };
    const dados = JSON.parse((await pegar('/assets/dados/conteudo.json')).t);
    assert.equal(dados.videos.length, 88);
    assert.equal(dados.videos.find(v => v.url.includes('Ddogr88xvN2')).capa, '/assets/img/capas/Ddogr88xvN2.jpg');
    assert.equal((await pegar('/assets/img/capas/Ddogr88xvN2.jpg')).s, 200);
    assert.ok(dados.videos.every(v => !v.capa || v.capa.startsWith('/assets/img/capas/')));
    const js = arquivos(join(saida, '_astro'), /\.js$/).map(f => readFileSync(join(saida, '_astro', f), 'utf8')).join('');
    assert.ok(js.includes('/assets/dados/conteudo.json')); assert.ok(!/api\/(conteudo|painel|equipe|empresa)/.test(js));
    assert.ok((await pegar('/blog')).t.includes('href="/blog/hiper-ganha-premio-pqc"'));
    assert.equal((await pegar('/blog/hiper-ganha-premio-pqc')).s, 200);
    assert.equal((await pegar('/blog/nao-existe')).s, 404);
    assert.equal((await pegar('/formularios')).h.get('location'), '/modelos');
    assert.equal((await pegar('/admin')).h.get('location'), '/');
    assert.ok(!(await pegar('/sitemap.xml')).t.includes('/formularios'));
    // calculadora: o JSON vai em uma pasta de nome aleatório e só a função chega nele
    assert.equal((await pegar('/calculadora-reforma-tributaria')).s, 200);
    assert.equal((await pegar('/calculadora-reforma-tributaria')).h.get('x-robots-tag'), 'noindex');
    assert.ok(!(await pegar('/sitemap.xml')).t.includes('calculadora'));
    // CNPJ Técnico: só pelo endereço, que também abre escrito do jeito do material impresso
    assert.equal((await pegar('/cnpj-tecnico')).h.get('x-robots-tag'), 'noindex');
    assert.ok(!(await pegar('/sitemap.xml')).t.includes('cnpj-tecnico'));
    assert.equal((await pegar('/CNPJtecnico')).h.get('location'), '/cnpj-tecnico');
    // Guia do INSS: aparece no Google e também abre em minúsculas
    assert.equal((await pegar('/emissao-guia-INSS')).s, 200);
    assert.equal((await pegar('/emissao-guia-inss')).h.get('location'), '/emissao-guia-INSS');
    assert.ok((await pegar('/sitemap.xml')).t.includes('/emissao-guia-INSS<'));
    assert.deepEqual(JSON.parse(readFileSync(join(saida, '_routes.json'), 'utf8')).include, ['/api/*', `/${r.pastaDados}/*`]);
    assert.ok(!/^\s*import /m.test(readFileSync(join(saida, '_worker.js'), 'utf8')), '_worker.js precisa funcionar sozinho');
    assert.match(r.pastaDados, /^dados-calculadora-[0-9a-f]{32}$/);
    const arq = join(saida, r.pastaDados, 'reforma-clientes.json'), fn = (await import('file:///' + join(saida, '_worker.js').replaceAll('\\', '/'))).default;
    const api = async o => { const x = await fn.fetch(new Request('https://site.test/api/calculadora', o), { ASSETS: A }); return { s: x.status, d: await x.json() }; };
    const [certo] = Object.keys(ficticio.itens), consulta = { method: 'POST', headers: { Origin: 'https://site.test' }, body: JSON.stringify({ id: certo }) };
    assert.deepEqual((await api(consulta)).d, ficticio.itens[certo]);
    // o nome secreto não aparece em nenhum arquivo que o visitante recebe, nem nas respostas da função
    for (const f of readdirSync(saida, { recursive: true }).filter(f => /\.(html|js|json|xml|txt|css)$|_headers|_redirects/.test(f) && !/^_(worker\.js|routes\.json)$/.test(f))) assert.ok(!readFileSync(join(saida, f), 'utf8').includes(r.pastaDados), f);
    assert.ok(!JSON.stringify((await api()).d).includes(r.pastaDados));
    for (const u of ['/dados-calculadora/reforma-clientes.json', '/reforma-clientes.json', '/assets/dados/reforma-clientes.json', '/_worker.js', '/_routes.json']) assert.equal((await pegar(u)).s, 404, u);
    // e, mesmo com o nome secreto, a pasta não é entregue a ninguém
    for (const u of [r.pastaDados, r.pastaDados.toUpperCase(), r.pastaDados.replaceAll('-', '%2D')]) {
      const x = await fn.fetch(new Request(`https://site.test/${u}/reforma-clientes.json`), { ASSETS: A });
      assert.equal(x.status, 404, u); assert.ok(!(await x.text()).includes('itens'));
    }
    // trocar o arquivo à mão basta: muda a resposta sem gerar o site de novo; e erros são explicados
    writeFileSync(arq, '\uFEFF' + JSON.stringify({ ...ficticio, cbs: 9.3 }, null, 2)); assert.equal((await api()).d.cbs, 9.3);
    writeFileSync(arq, '{"versao": 2,,}'); assert.equal((await api()).s, 503); assert.match((await api(consulta)).d.erro, /erro de digitação/);
    rmSync(arq); assert.match((await api()).d.erro, /não encontrado/);
    const falhas = [], vistos = new Map();
    for (const f of readdirSync(saida, { recursive: true }).map(x => x.split('\\').join('/')).filter(x => x.endsWith('.html'))) {
      const t = readFileSync(join(saida, f), 'utf8');
      if (/href="\/(formularios|admin)\b/.test(t)) falhas.push(f + ' tem link para página com login');
      for (const [, h] of t.matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
        if (/^(https?:|mailto:|tel:|data:)/.test(h)) continue;
        const alvo = new URL(h, 'https://site.test/' + f).pathname;
        if (!vistos.has(alvo)) vistos.set(alvo, (await pegar(alvo)).s);
        if (vistos.get(alvo) !== 200) falhas.push(`${f} -> ${h} (${vistos.get(alvo)})`);
      }
    }
    assert.deepEqual([...new Set(falhas)], []);
  } finally { rmSync(join(saida, '..'), { recursive: true, force: true }); }
});

test('npm run capas: repete a sincronização até baixar todas as capas', async t => {
  const { baixarCapas } = await import('./capas.mjs');
  const real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  const env = { SEGREDO: randomBytes(32).toString('hex'), IG_TOKEN: 'token-de-teste', DB: abrirBanco(':memory:') };
  const lista = Array.from({ length: 30 }, (_, i) => ({ id: String(i), media_type: 'VIDEO', permalink: `https://www.instagram.com/reel/CAPA_${i}/`, timestamp: '2026-11-20T12:00:00+0000', thumbnail_url: `https://cdn.test/${i}.jpg`, media_url: '', caption: 'Vídeo ' + i }));
  globalThis.fetch = async u => (String(u).startsWith('https://cdn.test/') ? new Response(JPG, { headers: { 'Content-Type': 'image/jpeg' } }) : Response.json({ data: lista }));
  const r = await baixarCapas(env);
  assert.equal(r.capas, 30); assert.equal(r.capasPendentes, 0); assert.equal(r.videos, 88 + 30);
  globalThis.fetch = async () => Response.json({ error: { code: 190 } }, { status: 400 });
  const e = await baixarCapas(env);
  assert.match(e.erro, /expirou/); assert.equal(e.capas, 30);
  assert.equal((await baixarCapas({ ...env, IG_TOKEN: '' })).configurado, false);
});

// ---- Calculadora da Reforma Tributária: empresas fictícias, cifradas como no JSON real
const b64 = b => Buffer.from(b).toString('base64');
async function derivar(cnpj, codigo, sal, iteracoes) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(cnpj + '|' + codigo), 'PBKDF2', false, ['deriveBits']);
  const bits = Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: sal, iterations: iteracoes, hash: 'SHA-256' }, base, 384));
  return { id: bits.subarray(0, 16).toString('hex'), chave: await crypto.subtle.importKey('raw', bits.subarray(16, 48), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
async function pacoteFicticio(empresas) {
  const sal = randomBytes(16), iteracoes = 100000, itens = {};
  for (const [cnpj, codigo, dados] of empresas) {
    const { id, chave } = await derivar(cnpj, codigo, sal, iteracoes), iv = randomBytes(12);
    itens[id] = { i: b64(iv), c: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, new TextEncoder().encode(JSON.stringify(dados)))) };
  }
  return { versao: 2, gerado_em: '01/01/2026', cbs: 10.4, ibs: 0.1, grupos: { PADRAO: { nome: "Padrão d'água", reducao: 0 } }, sal: b64(sal), iteracoes, itens };
}
const A1 = { r: "Alfa D'Ávila Ltda", t: 'LP', g: 'PADRAO', m: 'Teste', iss: 2, pc: 3.65 }, B1 = { r: 'Beta Ltda', t: 'SN', g: 'PADRAO', m: 'Teste', iss: 0, pc: 0 };
async function comCalculadora() {
  const p = await pacoteFicticio([[CNPJ1, '123', A1], [CNPJ2, '7', B1]]);
  const env = { ASSETS, CALCULADORA: () => JSON.stringify(p) }; // sem banco
  contas.clear();
  const pedir = (id, ip = '203.0.113.1', h = {}) => estatica.fetch(new Request('https://site.test/api/calculadora', { method: 'POST', body: JSON.stringify({ id }), headers: { Origin: 'https://site.test', 'Content-Type': 'application/json', 'cf-connecting-ip': ip, ...h } }), env);
  return { p, env, pedir };
}
const errado = () => randomBytes(16).toString('hex');

test('calculadora: devolve só a empresa do CNPJ e código informados', async () => {
  const { p, env, pedir } = await comCalculadora();
  const cfg = await (await estatica.fetch(new Request('https://site.test/api/calculadora'), env)).json();
  assert.equal(cfg.cbs, 10.4); assert.equal(cfg.ibs, 0.1); assert.equal(cfg.grupos.PADRAO.nome, "Padrão d'água"); assert.equal(cfg.itens, undefined);
  const { id, chave } = await derivar(CNPJ1, '123', Buffer.from(cfg.sal, 'base64'), cfg.iteracoes);
  const r = await pedir(id), caixa = await r.json();
  assert.equal(r.status, 200); assert.equal(r.headers.get('cache-control'), 'no-store'); assert.deepEqual(Object.keys(caixa), ['i', 'c']);
  const abrir = k => crypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(caixa.i, 'base64') }, k, Buffer.from(caixa.c, 'base64'));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(await abrir(chave))), A1);
  await assert.rejects(abrir((await derivar(CNPJ2, '7', Buffer.from(cfg.sal, 'base64'), cfg.iteracoes)).chave));
  assert.equal((await pedir((await derivar(CNPJ1, '7', Buffer.from(cfg.sal, 'base64'), cfg.iteracoes)).id)).status, 404);
  for (const ruim of ['', '%', "' OR 1=1 --", null, ['x'], Object.keys(p.itens)[0].toUpperCase() + '0']) assert.equal((await pedir(ruim)).status, 400);
  assert.equal((await pedir(id, '203.0.113.1', { Origin: 'https://outro.test' })).status, 403);
  assert.equal((await estatica.fetch(new Request('https://site.test/api/painel'), env)).status, 404);
  assert.equal((await estatica.fetch(new Request('https://site.test/contato'), env)).status, 200);
});

test('calculadora: acertos não contam e erros bloqueiam o endereço', async () => {
  const { p, pedir } = await comCalculadora(), certo = Object.keys(p.itens)[0], max = LIMITES.curto[0];
  for (let k = 0; k < max + 5; k++) assert.equal((await pedir(certo)).status, 200);
  const simultaneos = await Promise.all(Array.from({ length: max + 20 }, () => pedir(errado())));
  assert.equal(simultaneos.filter(r => r.status === 404).length, max);
  const b = await pedir(certo); assert.equal(b.status, 429); assert.match((await b.json()).erro, /15 minutos/);
  assert.equal((await pedir(certo, '203.0.113.2')).status, 200);
  // passados os 15 minutos libera, até o limite do dia
  let erros = max;
  for (let volta = 0; volta < 5; volta++) {
    for (const [c, v] of contas) if (c.startsWith('curto:')) v.ate = 1;
    for (let k = 0; k < max; k++) if ((await pedir(errado())).status === 404) erros++;
  }
  assert.equal(erros, LIMITES.dia[0]);
});

test('calculadora: limite do site segura quem troca de endereço', async () => {
  const { pedir } = await comCalculadora();
  contas.set('site', { n: LIMITES.site[0] - 2, ate: Date.now() + 1e6 });
  const r = []; const real = console.error; console.error = () => {};
  try { for (let k = 0; k < 5; k++) r.push((await pedir(errado(), '198.51.100.' + k)).status); } finally { console.error = real; }
  assert.deepEqual(r, [404, 404, 429, 429, 429]);
  const o = x => origem(new Request('https://x.test', { headers: { 'cf-connecting-ip': x } }));
  assert.equal(o('2001:db8:1:2:aaaa::1'), o('2001:0DB8:1:2::ffff')); assert.notEqual(o('2001:db8:1:2::1'), o('2001:db8:1:3::1'));
  assert.equal(o('2001:db8::1'), '2001:db8:0:0'); assert.equal(o('203.0.113.9'), '203.0.113.9');
});

test('calculadora: aponta o que está errado no arquivo', async () => {
  const { p } = await comCalculadora();
  assert.equal(defeito(p), null);
  for (const [ruim, msg] of [[{ versao: 1 }, /formato/], [{ cbs: '10,4' }, /cbs/], [{ ibs: '0,1' }, /ibs/], [{ versao: 3 }, /fora do formato/], [{ grupos: { SAUDE: { nome: 'Saúde', reducao: '60%' } } }, /SAUDE/], [{ itens: {} }, /nenhuma empresa/], [{ itens: { x: { i: 'AA', c: 'AA' } } }, /fora do formato/], [{ sal: '' }, /sal/]]) assert.match(defeito({ ...p, ...ruim }), msg);
});

test('deploy automático: monta só com o que está no repositório e lê os clientes do KV', async () => {
  const { gerar } = await import('./estatico.mjs'), { criarAssets } = await import('./local.mjs'), { desatualizado, exportar, bancoDoRepositorio } = await import('./conteudo.mjs');
  const { mkdtempSync, rmSync, existsSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const base = mkdtempSync(join(tmpdir(), 'hiper-ci-')), saida = join(base, 'estatico');
  try {
    const r = await gerar({ ci: true, saida, banco: join(base, 'nao-existe.sqlite'), clientes: join(base, 'nao-existe.json') });
    assert.equal(r.pastaDados, null); assert.ok(r.videos > 0); assert.equal(r.capas, r.videos); assert.ok(r.posts > 0);
    assert.ok(!existsSync(join(base, 'nao-existe.sqlite')));
    assert.deepEqual(arquivos(saida, /reforma-clientes|dados-calculadora/), []); conferirCsp(saida);
    assert.deepEqual(JSON.parse(readFileSync(join(saida, '_routes.json'), 'utf8')).include, ['/api/*']);
    assert.ok(!/cdninstagram|fbcdn/.test(readFileSync(join(saida, 'assets/dados/conteudo.json'), 'utf8')));
    // a função publicada, com o KV ligado, vazio e desligado
    const fn = (await import('file:///' + join(saida, '_worker.js').replaceAll('\\', '/'))).default, pacote = await pacoteFicticio([[CNPJ1, '123', A1]]);
    let guardado = JSON.stringify(pacote), leituras = 0;
    const kv = () => ({ get: async k => { leituras++; return k === 'reforma-clientes.json' ? guardado : null; } }), ambiente = { ASSETS: criarAssets(saida), CALCULADORA_DADOS: kv() };
    const pedir = async (env, o) => { const x = await fn.fetch(new Request('https://site.test/api/calculadora', o), env); return { s: x.status, d: await x.json() }; };
    const [id] = Object.keys(pacote.itens), consulta = { method: 'POST', headers: { Origin: 'https://site.test' }, body: JSON.stringify({ id }) };
    assert.equal((await pedir(ambiente)).d.itens, undefined); assert.deepEqual((await pedir(ambiente, consulta)).d, pacote.itens[id]);
    assert.equal(leituras, 1); // lê o KV no máximo uma vez por minuto
    guardado = '\uFEFF' + JSON.stringify({ ...pacote, cbs: 9.3 }); assert.equal((await pedir({ ...ambiente, CALCULADORA_DADOS: kv() })).d.cbs, 9.3);
    guardado = '{"versao": 2,,}'; assert.match((await pedir({ ...ambiente, CALCULADORA_DADOS: kv() })).d.erro, /erro de digitação/);
    guardado = null; assert.equal((await pedir({ ...ambiente, CALCULADORA_DADOS: kv() })).s, 503);
    assert.match((await pedir({ ASSETS: ambiente.ASSETS })).d.erro, /não encontrado/);
    // exportar: rascunho e vídeo oculto não vão para o repositório
    const DB = await bancoDoRepositorio(), pasta = join(base, 'conteudo');
    assert.equal(await desatualizado(DB), false);
    await DB.prepare("INSERT INTO posts(id,slug,title,category) VALUES('r','rascunho-secreto','Rascunho secreto','Notícias')").run();
    await DB.prepare("UPDATE videos SET status='oculto' WHERE shortcode='Ddogr88xvN2'").run();
    assert.equal(await desatualizado(DB), true);
    const e = await exportar(DB, pasta); DB.fechar();
    assert.equal(e.videos, r.videos - 1); assert.equal(e.capas, r.capas - 1);
    assert.ok(!readFileSync(join(pasta, 'posts.json'), 'utf8').includes('secreto')); assert.ok(!arquivos(pasta, /./).some(f => f.includes('Ddogr88xvN2')));
  } finally { rmSync(base, { recursive: true, force: true }); }
});

test('calculadora: arquivo sem "ibs" (antigo) continua valendo', async () => {
  const { p } = await comCalculadora(); delete p.ibs;
  assert.equal(defeito(p), null);
});

test('calculadora versão 3: confere o código e bloqueia o CNPJ depois de 8 erros', async () => {
  const { p, env } = await comCalculadora(), id = errado(), prova = errado();
  Object.assign(p, { versao: 3, itens: { [id]: { i: 'AAAA', c: 'BBBB', v: await resumo(prova) } } });
  assert.equal(defeito(p), null);
  let n = 0; // cada pedido vem de um endereço diferente
  const pedir = async (corpo, e = env) => { const r = await estatica.fetch(new Request('https://site.test/api/calculadora', { method: 'POST', body: JSON.stringify(corpo), headers: { Origin: 'https://site.test', 'cf-connecting-ip': '198.51.100.' + n++ } }), e); return { s: r.status, d: await r.json() }; };
  const guardado = new Map(), kv = { ...env, CALCULADORA_LIMITES: { get: async k => guardado.get(k) ?? null, put: async (k, v) => { guardado.set(k, v); }, delete: async k => { guardado.delete(k); } } };
  for (const e of [env, kv]) {
    contas.clear();
    assert.deepEqual((await pedir({ id, prova }, e)).d, { i: 'AAAA', c: 'BBBB' });
    // sem prova, prova errada e CNPJ que não é cliente: mesma resposta
    const semProva = await pedir({ id }, e), provaErrada = await pedir({ id, prova: errado() }, e), naoCliente = await pedir({ id: errado(), prova }, e);
    assert.equal(semProva.s, 404); assert.deepEqual(provaErrada, semProva); assert.deepEqual(naoCliente, semProva);
    assert.equal((await pedir({ id, prova: 'x' }, e)).s, 400);
    assert.equal((await pedir({ id, prova }, e)).s, 200); // acertou: zera os erros
    for (let k = 0; k < LIMITES.empresa[0]; k++) assert.equal((await pedir({ id, prova: errado() }, e)).s, 404);
    const b = await pedir({ id, prova }, e); assert.equal(b.s, 429); assert.match(b.d.erro, /este CNPJ ficou bloqueado/);
  }
});

test('calculadora: o código do navegador abre só a própria empresa, nos formatos 2 e 3', async t => {
  const sha = async b => Buffer.from(await crypto.subtle.digest('SHA-256', b)), txt = s => new TextEncoder().encode(s);
  const pbkdf2 = async (m, bits, p) => Buffer.from(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: Buffer.from(p.sal, 'base64'), iterations: p.iteracoes, hash: 'SHA-256' }, await crypto.subtle.importKey('raw', m, 'PBKDF2', false, ['deriveBits']), bits));
  const { p: v2 } = await comCalculadora(), v3 = { ...v2, versao: 3, itens: {} };
  for (const [cnpj, codigo, dados] of [[CNPJ1, '123', A1], [CNPJ2, '7', B1]]) {
    const A = await pbkdf2(txt('cnpj|' + cnpj), 256, v3), B = await pbkdf2(Buffer.concat([A, txt('|' + codigo)]), 384, v3), iv = randomBytes(12);
    const id = (await sha(Buffer.concat([txt('id'), A]))).subarray(0, 16).toString('hex'), chave = await crypto.subtle.importKey('raw', B.subarray(16, 48), 'AES-GCM', false, ['encrypt']);
    v3.itens[id] = { i: b64(iv), c: b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, chave, txt(JSON.stringify(dados)))), v: await resumo(B.subarray(0, 16).toString('hex')) };
  }
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  for (const p of [v2, v3]) {
    assert.equal(defeito(p), null); contas.clear();
    const enviados = [];
    globalThis.fetch = (u, o = {}) => { enviados.push(o.body || ''); return estatica.fetch(new Request('https://site.test' + u, { ...o, headers: { ...o.headers, Origin: 'https://site.test', 'cf-connecting-ip': '203.0.113.9' } }), { ASSETS, CALCULADORA: () => JSON.stringify(p) }); };
    const { abrirRegistro } = await import('../src/lib/calculadora/cadastro.ts?formato=' + p.versao); // cópia nova a cada formato
    assert.deepEqual(await abrirRegistro(CNPJ1, '00123'), A1); assert.deepEqual(await abrirRegistro(CNPJ2, '7'), B1);
    assert.equal(await abrirRegistro(CNPJ1, '7'), null); assert.equal(await abrirRegistro(CNPJ2, '123'), null);
    assert.ok(!enviados.some(x => x.includes(CNPJ1) || x.includes(CNPJ2)), 'o CNPJ não sai do navegador');
  }
});

test('calculadora: em 2027 o ISS fica fora da base da CBS e do IBS', () => {
  const perto = (x, y) => assert.ok(Math.abs(x - y) < 0.005, `${x} deveria ser ${y}`);
  for (const [pc, reducao, i] of [[3.65, 0, 0.02], [9.25, 60, 0.05], [3.65, 70, 0]]) {
    const r = 1 - reducao / 100, f = criarContas({ pc, cbs: 10.4 * r, ibs: 0.1 * r });
    const x = f.novaParaSobrar(f.hoje(10000, i).liquido, i), servico = x.total - x.cbs - x.ibs;
    perto(x.liquido, 10000 * (1 - pc / 100 - i));  // o que fica para a empresa não muda
    perto(x.iss, servico * i);                 // ISS só sobre o serviço
    perto(x.cbs, (servico - x.iss) * 0.104 * r); perto(x.ibs, (servico - x.iss) * 0.001 * r);
    perto(f.nova(x.total, i).liquido, x.liquido); // ida e volta
  }
  const f = criarContas({ pc: 3.65, cbs: 10.4, ibs: 0.1 }).novaParaSobrar(9800, 0.02);
  perto(f.iss, 200); perto(f.cbs, 1019.2); perto(f.ibs, 9.8); perto(f.total, 11029); // serviço de R$ 10.000
});

test('menu Ferramentas: em todas as páginas, antes de Contato, com a calculadora, o CNPJ Técnico e a guia do INSS', () => {
  const paginas = arquivos('dist', /\.html$/).map(f => [f, readFileSync('dist/' + f, 'utf8')]).filter(([, h]) => h.includes('id="menu-principal"'));
  assert.ok(paginas.length > 20);
  for (const [f, h] of paginas) {
    const menu = h.slice(h.indexOf('id="menu-principal"'), h.indexOf('</nav>', h.indexOf('id="menu-principal"')));
    const ordem = ['href="/blog"', '>Ferramentas ', 'href="/calculadora-reforma-tributaria"', 'href="/cnpj-tecnico"', 'href="/emissao-guia-INSS"', 'href="/contato"'].map(x => menu.indexOf(x));
    assert.ok(ordem.every((p, i) => p > (i ? ordem[i - 1] : -1)), f + ' -> ' + ordem);
  }
});

test('guia do INSS: salário base com teto, mínimo e INSS já descontado', () => {
  const conta = (...v) => { const r = calcularSalarioBase(...v); return r && [r.base, r.titulo.slice(0, 8), r.linhas.length]; };
  assert.equal(conta(0, 0, 5000), null);
  assert.deepEqual(conta(3000, 0, 0), [3000, 'Digite e', 4]);
  assert.deepEqual(conta(10000, 2000, 0), [TETO, 'Digite e', 4]);      // passa do teto
  assert.deepEqual(conta(5000, 0, 6000), [2475.55, 'Digite e', 6]);    // só o que ainda cabe
  assert.deepEqual(conta(5000, 0, TETO), [null, 'Não há g', 4]);       // teto já atingido
  assert.deepEqual(conta(1000, 0, 0), [MINIMO, 'Digite e', 4]);        // sobe para o mínimo
  assert.deepEqual(conta(500, 0, 500), [null, 'Consulte', 4]);
  assert.equal(valorDaGuia(2475.55), 495.11); assert.equal(valorDaGuia(TETO), 1695.11); assert.equal(valorDaGuia(MINIMO), 324.2);
  assert.deepEqual(['3000', '3000,5', '0012', 'R$ 1.234.567,891', ',5', 'abc'].map(t => mascararValor(t)), ['3.000', '3.000,5', '12', '1.234.567,89', '0,5', '']);
  assert.equal(mascararValor('3000', true), '3.000,00'); assert.equal(lerMascarado('8.475,55'), 8475.55); assert.equal(lerMascarado(''), 0);
});
