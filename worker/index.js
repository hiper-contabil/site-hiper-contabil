// Hiper Contábil — Worker do site (Cloudflare Workers + D1).
// Os arquivos de public/ são servidos direto; aqui ficam a API, o blog e a sincronização.
import { Erro, json, conferirOrigem } from './util.js';
import * as conteudo from './conteudo.js';
import * as equipe from './equipe.js';
import * as fichas from './fichas.js';
import * as paginas from './paginas.js';
import { consultar } from './calculadora.js';
import { sincronizar, estado } from './instagram.js';

async function api(env, req, rota) {
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method)) throw new Erro(405, 'Operação não permitida.');
  if (rota === 'calculadora') return consultar(req, env);
  if (req.method !== 'GET') conferirOrigem(req);
  if (rota === 'conteudo' && req.method === 'GET') return conteudo.publico(env);
  if (rota.startsWith('capa/') && req.method === 'GET') return conteudo.capa(env, decodeURIComponent(rota.slice(5)));
  if (rota.startsWith('empresa/')) return fichas.empresa(env, req, rota.slice(8));

  if (rota === 'equipe/sessao' && req.method === 'GET') return equipe.sessao(env, req);
  if (rota === 'equipe/primeiro-acesso' && req.method === 'POST') return equipe.primeiroAcesso(env, req);
  if (rota === 'equipe/entrar' && req.method === 'POST') return equipe.entrar(env, req);
  if (rota === 'equipe/sair' && req.method === 'POST') return equipe.sair(env, req);
  if (rota === 'equipe/senha' && req.method === 'POST') return equipe.trocarSenha(env, req);

  const [base, area, id, acao, ...resto] = rota.split('/');
  if (base === 'painel' && !resto.length) {
    if (area === 'usuarios' && !acao) return equipe.usuarios(env, req, id);
    if (area === 'posts' && !acao) return conteudo.posts(env, req, id, (await equipe.exigir(env, req, 'posts')).conta);
    if (area === 'videos' && !acao) { await equipe.exigir(env, req, 'videos'); return conteudo.videos(env, req, id); }
    if (area === 'instagram' && !acao) {
      await equipe.exigir(env, req, 'videos');
      if (!id && req.method === 'GET') return json(await estado(env));
      if (id === 'sincronizar' && req.method === 'POST') return json(await sincronizar(env));
    }
    if (area === 'fichas' && !acao) return fichas.analise(env, req, id, (await equipe.exigir(env, req, 'forms')).conta);
    if (area === 'empresas') { await equipe.exigir(env, req, 'forms'); return fichas.empresas(env, req, id, acao); }
  }
  throw new Erro(404, 'Recurso não encontrado.');
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), p = url.pathname;
    try {
      if (p.startsWith('/api/')) return await api(env, req, p.slice(5).replace(/\/+$/, ''));
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (p === '/blog' || p === '/blog/') return await paginas.blog(env, req);
        const m = p.match(/^\/blog\/([a-z0-9-]+)\/?$/);
        if (m) return await paginas.artigo(env, req, m[1]);
        if (p.startsWith('/blog/')) return await paginas.naoEncontrada(env, req);
        if (p === '/sitemap.xml') return await paginas.mapa(env, req);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof Erro) return json({ erro: e.message, ...e.extra }, e.status);
      console.error('Falha:', req.method, p, e && e.message);
      if (p.startsWith('/api/')) return json({ erro: 'Não foi possível concluir agora. Tente novamente em instantes.' }, 500);
      return env.ASSETS.fetch(req); // banco fora do ar: mostra a página sem os dados
    }
  },
  async scheduled(evento, env, ctx) { ctx.waitUntil(sincronizar(env)); },
};
