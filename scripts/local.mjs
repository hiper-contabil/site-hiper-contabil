// Ambiente local que imita o Cloudflare (arquivos estáticos, _headers, _redirects e banco D1).
// Não precisa instalar nada: usa só o Node 24 ou mais novo.
import { DatabaseSync } from 'node:sqlite';
import http from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(RAIZ, 'public');
const TIPOS = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json', xml: 'application/xml', txt: 'text/plain; charset=utf-8', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon' };

// ---- D1 sobre o SQLite do Node
export function abrirBanco(arquivo) {
  const db = new DatabaseSync(arquivo);
  db.exec('PRAGMA foreign_keys=ON');
  db.exec('CREATE TABLE IF NOT EXISTS _migracoes(nome TEXT PRIMARY KEY)');
  for (const n of readdirSync(path.join(RAIZ, 'migrations')).sort()) {
    if (db.prepare('SELECT 1 FROM _migracoes WHERE nome=?').get(n)) continue;
    db.exec(readFileSync(path.join(RAIZ, 'migrations', n), 'utf8'));
    db.prepare('INSERT INTO _migracoes VALUES(?)').run(n);
  }
  class Comando {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...a) {
      if (a.some(x => x === undefined)) throw Error('D1_TYPE_ERROR: undefined');
      return new Comando(this.sql, a);
    }
    executar() {
      const s = db.prepare(this.sql), antes = db.prepare('SELECT total_changes() n').get().n;
      const results = s.all(...this.args).map(x => ({ ...x }));
      return { results, success: true, meta: { changes: db.prepare('SELECT total_changes() n').get().n - antes } };
    }
    async all() { return this.executar(); }
    async run() { return this.executar(); }
    async first(c) { const r = this.executar().results[0]; return r ? (c ? r[c] : r) : null; }
  }
  return {
    prepare: s => new Comando(s),
    async batch(cs) { db.exec('BEGIN'); try { const r = cs.map(c => c.executar()); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } },
    importar(sql) { db.exec('BEGIN'); try { db.exec(sql); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; } },
    fechar: () => db.close(),
  };
}

// ---- Arquivos estáticos (html_handling auto-trailing-slash + not_found 404-page)
export function criarAssets(PUB) {
const regras = () => {
  const l = []; let a;
  for (const x of readFileSync(path.join(PUB, '_headers'), 'utf8').split(/\r?\n/)) {
    if (!x.trim()) continue;
    if (!/^\s/.test(x)) l.push(a = { re: new RegExp('^' + x.trim().replace(/[.]/g, '\\.').replace(/\*/g, '.*') + '$'), h: [] });
    else { const i = x.indexOf(':'); a.h.push([x.slice(0, i).trim(), x.slice(i + 1).trim()]); }
  }
  return l;
};
const arquivo = p => {
  const f = path.join(PUB, p);
  return f.startsWith(PUB + path.sep) && existsSync(f) && statSync(f).isFile() ? f : null;
};
return {
  async fetch(req) {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname);
    for (const x of existsSync(path.join(PUB, '_redirects')) ? readFileSync(path.join(PUB, '_redirects'), 'utf8').split(/\r?\n/) : []) {
      const [de, para, cod] = x.trim().split(/\s+/); if (!de) continue;
      const m = p.match(new RegExp('^' + de.replace('*', '(.*)') + '$'));
      if (m) return new Response(null, { status: +cod, headers: { Location: para.replace(':splat', m[1] || '') } });
    }
    const ir = l => new Response(null, { status: 307, headers: { Location: l + u.search } });
    if (['/_headers', '/_redirects', '/_worker.js', '/_routes.json', '/.assetsignore'].includes(p)) return this.erro(p);
    if (p.endsWith('/index.html')) return ir(p.slice(0, -10));
    if (p.endsWith('.html') && arquivo(p)) return ir(p.slice(0, -5));
    if (p !== '/' && p.endsWith('/') && arquivo(p.slice(0, -1) + '.html')) return ir(p.slice(0, -1));
    const f = p === '/' ? arquivo('/index.html') : arquivo(p) || arquivo(p + '.html');
    return f ? this.enviar(f, p, 200) : this.erro(p);
  },
  erro(p) { return this.enviar(arquivo('/404.html'), p, 404); },
  enviar(f, p, status) {
    const h = new Headers({ 'Content-Type': TIPOS[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'public, max-age=0, must-revalidate' });
    for (const r of regras()) if (r.re.test(p)) for (const [k, v] of r.h) h.set(k, v);
    return new Response(readFileSync(f), { status, headers: h });
  },
};
}
export const ASSETS = criarAssets(PUB);

// ---- Servidor: as mesmas rotas de run_worker_first do wrangler.jsonc
const noWorker = p => /^\/(api\/.*|blog|blog\/.*|sitemap\.xml)$/.test(p);
export function atender(worker, env) {
  return async req => (noWorker(new URL(req.url).pathname) ? worker.fetch(req, env, { waitUntil() {} }) : ASSETS.fetch(req));
}

// ---- Servidor HTTP local que repassa cada pedido para "tratar"
export function servir(tratar, porta, aoAbrir) {
  return http.createServer(async (q, r) => {
    try {
      const partes = []; for await (const c of q) partes.push(c);
      const req = new Request(`http://${q.headers.host}${q.url}`, { method: q.method, headers: Object.entries(q.headers).filter(([, v]) => typeof v === 'string'), body: ['GET', 'HEAD'].includes(q.method) ? undefined : Buffer.concat(partes) });
      const res = await tratar(req);
      r.writeHead(res.status, Object.fromEntries(res.headers));
      r.end(Buffer.from(await res.arrayBuffer()));
    } catch (e) { console.error(e); r.writeHead(500); r.end('Erro no servidor local'); }
  }).on('error', e => {
    if (e.code !== 'EADDRINUSE') throw e;
    console.error(`A porta ${porta} já está em uso: o site provavelmente já está aberto em http://localhost:${porta}`);
    console.error('Feche o outro terminal que está rodando o site (Ctrl+C) ou use outra porta. No PowerShell: $env:PORT=8790; npm run dev');
    process.exit(1);
  }).listen(porta, '127.0.0.1', aoAbrir);
}
