// Vídeos, blog e capas que vão para o GitHub, na pasta conteudo/, para o deploy automático montar o site.
// npm run conteudo — copia para lá o que está publicado no banco local (.local/banco.sqlite).
// Rode depois de mudar algo no painel local ou de rodar "npm run capas", e envie a pasta no commit.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco, RAIZ } from './local.mjs';

export const PASTA = path.join(RAIZ, 'conteudo');
const EXTENSAO = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const TIPO = Object.fromEntries(Object.entries(EXTENSAO).map(([tipo, ext]) => [ext, tipo]));
const CAMPOS = {
  videos: ['id', 'shortcode', 'url', 'title', 'description', 'date', 'thumbnail', 'media_url', 'featured', 'status', 'source'],
  posts: ['id', 'slug', 'title', 'category', 'date', 'summary', 'body', 'cover', 'status', 'updated'],
};
// os endereços diretos do Instagram vencem em poucos dias: sem eles, o site usa a capa guardada e o player do Instagram
const semVencidos = v => ({ ...v, ...Object.fromEntries(['thumbnail', 'media_url'].map(c => [c, /cdninstagram\.com|fbcdn\.net/.test(v[c]) ? '' : v[c]])) });

/** O que está publicado no banco. Rascunhos e vídeos ocultos ficam de fora, porque o repositório é público. */
async function publicado(DB) {
  const ler = async tabela => (await DB.prepare(`SELECT ${CAMPOS[tabela].join(',')} FROM ${tabela} WHERE status='publicado' ORDER BY date DESC, id`).all()).results;
  return { videos: (await ler('videos')).map(semVencidos), posts: await ler('posts') };
}
const escrito = lista => JSON.stringify(lista, null, 2) + '\n';
const lido = arquivo => readFileSync(arquivo, 'utf8').replaceAll('\r\n', '\n');

export async function exportar(DB, pasta = PASTA) {
  const { videos, posts } = await publicado(DB), nomes = new Set(videos.map(v => v.shortcode));
  const capas = (await DB.prepare('SELECT shortcode,tipo,dados FROM capas ORDER BY shortcode').all()).results.filter(c => nomes.has(c.shortcode) && EXTENSAO[c.tipo]);
  rmSync(path.join(pasta, 'capas'), { recursive: true, force: true });
  mkdirSync(path.join(pasta, 'capas'), { recursive: true });
  writeFileSync(path.join(pasta, 'videos.json'), escrito(videos));
  writeFileSync(path.join(pasta, 'posts.json'), escrito(posts));
  for (const c of capas) writeFileSync(path.join(pasta, 'capas', `${c.shortcode}.${EXTENSAO[c.tipo]}`), Buffer.from(c.dados, 'base64'));
  return { videos: videos.length, posts: posts.length, capas: capas.length };
}

/** Banco na memória com o que está em conteudo/. */
export async function bancoDoRepositorio(pasta = PASTA) {
  const DB = abrirBanco(':memory:');
  for (const tabela of ['videos', 'posts']) {
    await DB.prepare(`DELETE FROM ${tabela}`).run(); // tira o conteúdo inicial das migrações
    const campos = CAMPOS[tabela], sql = `INSERT INTO ${tabela}(${campos.join(',')}) VALUES(${campos.map(() => '?').join(',')})`;
    for (const item of JSON.parse(lido(path.join(pasta, `${tabela}.json`)))) await DB.prepare(sql).bind(...campos.map(c => item[c])).run();
  }
  for (const f of readdirSync(path.join(pasta, 'capas'))) {
    const { name, ext } = path.parse(f), tipo = TIPO[ext.slice(1)];
    if (tipo) await DB.prepare('INSERT INTO capas VALUES(?,?,?,?)').bind(name, tipo, readFileSync(path.join(pasta, 'capas', f)).toString('base64'), '').run();
  }
  return DB;
}

/** O banco local tem algo publicado diferente do que está em conteudo/? */
export async function desatualizado(DB, pasta = PASTA) {
  if (!existsSync(path.join(pasta, 'videos.json'))) return true;
  const { videos, posts } = await publicado(DB), nomes = new Set(videos.map(v => v.shortcode));
  const capas = (await DB.prepare('SELECT shortcode FROM capas ORDER BY shortcode').all()).results.map(c => c.shortcode).filter(c => nomes.has(c));
  const noRepositorio = readdirSync(path.join(pasta, 'capas')).map(f => path.parse(f).name);
  return lido(path.join(pasta, 'videos.json')) !== escrito(videos) || lido(path.join(pasta, 'posts.json')) !== escrito(posts)
    || capas.length !== noRepositorio.length || capas.some(c => !noRepositorio.includes(c));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arquivo = path.join(RAIZ, '.local', 'banco.sqlite');
  if (!existsSync(arquivo)) { console.error('Ainda não há banco neste computador. Rode "npm run dev" uma vez.'); process.exit(1); }
  const DB = abrirBanco(arquivo);
  try {
    const r = await exportar(DB);
    console.log(`Pasta conteudo/ atualizada: ${r.videos} vídeos, ${r.capas} capas e ${r.posts} publicação(ões). Envie a pasta no próximo commit.`);
  } finally { DB.fechar(); }
}
