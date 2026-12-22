// npm run dev: o Astro cuida das páginas e o Worker (API, blog e mapa do site) roda junto,
// com o banco e os segredos deste computador (.local/). Nada disso vai para o build.
import { Readable } from 'node:stream';

const DIRETO = 'x-hiper-direto'; // pedido do próprio Worker ao Astro: não volta para o Worker

export default function servidorLocal() {
  return {
    name: 'hiper:servidor-local',
    hooks: {
      'astro:server:setup': async ({ server, logger }) => {
        const { ambienteLocal } = await import('../scripts/ambiente.mjs');
        const { noWorker } = await import('../scripts/local.mjs');
        const { default: worker } = await import('../worker/index.js');
        let origem = '';
        const ASSETS = { fetch: req => { const u = new URL(req.url); return fetch(origem + u.pathname + u.search, { headers: { [DIRETO]: '1' } }); } };
        const env = ambienteLocal({ ASSETS });
        server.httpServer?.once('close', () => env.DB.fechar());
        server.middlewares.use(async (q, r, seguir) => {
          const url = q.originalUrl || q.url;
          if (q.headers[DIRETO] || !noWorker(new URL(url, 'http://x').pathname)) return seguir();
          try {
            origem = `http://localhost:${q.socket.localPort}`;
            const corpo = ['GET', 'HEAD'].includes(q.method) ? undefined : Readable.toWeb(q);
            const req = new Request(`http://${q.headers.host}${url}`, { method: q.method, headers: Object.entries(q.headers).filter(([k, v]) => typeof v === 'string' && !k.startsWith(':')), body: corpo, duplex: 'half' });
            const res = await worker.fetch(req, env, { waitUntil() {} });
            r.writeHead(res.status, Object.fromEntries(res.headers));
            r.end(Buffer.from(await res.arrayBuffer()));
          } catch (e) { logger.error(e.stack || String(e)); r.writeHead(500); r.end('Erro no servidor local'); }
        });
      },
      'astro:server:start': ({ address, logger }) => {
        logger.info(`Site: http://localhost:${address.port}`);
        logger.info(`Painel: http://localhost:${address.port}/admin (no primeiro acesso, use o código que está em .local/segredos.json)`);
      },
    },
  };
}
