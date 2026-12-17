// npm run estatico — gera a pasta estatico/: o site sem login, só com arquivos.
// Vídeos e blog saem do banco local (.local/banco.sqlite): edite-os no painel
// local (npm run dev > /admin) e rode este comando de novo antes de publicar.
// Os dados da calculadora vêm de .local/reforma-clientes.json.
// npm run estatico:zip — gera e cria site-hiper-estatico.zip
// npm run estatico:ver — gera e abre a versão estática em http://localhost:8789
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.js';
import calculadora, { defeito } from '../worker/calculadora.js';
import { abrirBanco, ASSETS, criarAssets, servir } from './local.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(RAIZ, 'public');

// páginas e scripts que só existem com login
const FORA = ['admin.html', 'formularios.html', 'assets/css/app.css', 'assets/js/painel.mjs', 'assets/js/portal.mjs', 'assets/js/ficha.mjs', 'assets/js/ficha-esquema.mjs', 'assets/js/comum.mjs'];
const DADOS = '/assets/dados/conteudo.json';

// a calculadora precisa de servidor: só /api/* e a pasta dos dados (que ele recusa) passam por ele
const rotas = pastaDados => ({ version: 1, include: ['/api/*', `/${pastaDados}/*`], exclude: [] });

// troca exatamente o que se espera encontrar; se o HTML mudar, avisa em vez de gerar errado
function trocar(texto, de, para, arquivo, minimo = 1) {
  const n = texto.split(de).length - 1;
  if (n < minimo) throw new Error(`${arquivo}: não encontrei ${JSON.stringify(de.slice(0, 60))}`);
  return texto.split(de).join(para);
}

function semLogin(html, arquivo) {
  html = html.replace(/<a class="faixa-ficha" href="\/formularios">[\s\S]*?<\/a>(?=\s*<div class="docs")/, '');
  html = trocar(html, '<li><a href="/formularios">Ficha de admissão online</a></li>', '<li><a href="/modelos">Ficha de admissão (modelo)</a></li>', arquivo);
  html = trocar(html, '<a class="so-mobile" href="/formularios">Ficha de admissão online</a>', '<a class="so-mobile" href="/modelos">Ficha de admissão</a>', arquivo);
  html = trocar(html, '<a href="/formularios"><svg', '<a href="/modelos"><svg', arquivo);
  html = trocar(html, '<a href="/admin" rel="nofollow">Área restrita</a>', '', arquivo);
  if (/href="\/(formularios|admin)\b/.test(html)) throw new Error(`${arquivo}: ainda há link para página com login`);
  return html;
}

const htmls = pasta => readdirSync(pasta, { recursive: true }).map(f => f.replace(/\\/g, '/')).filter(f => f.endsWith('.html'));

export async function gerar({ saida = path.join(RAIZ, 'estatico'), banco = path.join(RAIZ, '.local', 'banco.sqlite'), clientes = path.join(RAIZ, '.local', 'reforma-clientes.json') } = {}) {
  // confere antes de apagar a pasta anterior
  if (!existsSync(clientes)) throw new Error(`Faltam os dados da calculadora: ${clientes}`);
  let pacote; try { pacote = JSON.parse(readFileSync(clientes, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`${clientes}: ${e.message}`); }
  if (defeito(pacote)) throw new Error(`${clientes}: ${defeito(pacote)}`);
  if (banco !== ':memory:') mkdirSync(path.dirname(banco), { recursive: true });
  const DB = abrirBanco(banco);
  try {
    rmSync(saida, { recursive: true, force: true });
    cpSync(PUB, saida, { recursive: true, filter: f => !FORA.includes(path.relative(PUB, f).replace(/\\/g, '/')) });
    const pedir = async caminho => {
      const r = await worker.fetch(new Request('http://localhost' + caminho), { DB, ASSETS }, { waitUntil() {} });
      if (!r.ok) throw new Error(`${caminho}: ${r.status}`);
      return r.text();
    };

    // vídeos e destaques do blog: arquivo fixo no lugar da API
    const dados = JSON.parse(await pedir('/api/conteudo'));
    // capas: as guardadas no banco viram arquivos; endereços do Instagram expiram, então saem
    let capas = 0;
    for (const v of dados.videos) {
      const m = /^\/api\/capa\/([\w-]+)$/.exec(v.capa || '');
      v.capa = '';
      if (!m) continue;
      const r = await worker.fetch(new Request('http://localhost/api/capa/' + m[1]), { DB, ASSETS }, { waitUntil() {} });
      if (!r.ok) continue;
      const nome = `${m[1]}.${{ 'image/png': 'png', 'image/webp': 'webp' }[r.headers.get('content-type')] || 'jpg'}`;
      mkdirSync(path.join(saida, 'assets/img/capas'), { recursive: true });
      writeFileSync(path.join(saida, 'assets/img/capas', nome), Buffer.from(await r.arrayBuffer()));
      v.capa = '/assets/img/capas/' + nome;
      capas++;
    }
    mkdirSync(path.join(saida, path.dirname(DADOS)), { recursive: true });
    writeFileSync(path.join(saida, DADOS), JSON.stringify(dados));
    const cj = path.join(saida, 'assets/js/conteudo.js');
    writeFileSync(cj, trocar(readFileSync(cj, 'utf8'), 'window.HIPER_API = "/api/conteudo";', `window.HIPER_API = "${DADOS}";`, 'conteudo.js'));

    // blog: lista, cada publicação e mapa do site, já montados
    writeFileSync(path.join(saida, 'blog.html'), await pedir('/blog'));
    const posts = (await DB.prepare("SELECT slug FROM posts WHERE status='publicado'").all()).results;
    mkdirSync(path.join(saida, 'blog'), { recursive: true });
    for (const { slug } of posts) writeFileSync(path.join(saida, 'blog', slug + '.html'), await pedir('/blog/' + slug));
    const mapa = await pedir('/sitemap.xml');
    if (!mapa.includes('/formularios</loc>')) throw new Error('sitemap.xml: não encontrei /formularios');
    writeFileSync(path.join(saida, 'sitemap.xml'), mapa.replace(/[ \t]*<url><loc>[^<]*\/formularios<\/loc><\/url>\r?\n/, ''));

    // links e endereços das páginas com login
    for (const f of htmls(saida)) {
      const p = path.join(saida, f);
      writeFileSync(p, semLogin(readFileSync(p, 'utf8'), f));
    }
    const rd = path.join(saida, '_redirects');
    writeFileSync(rd, trocar(readFileSync(rd, 'utf8'), '/admissao /formularios 302', '/admissao /modelos 302\n/formularios /modelos 302\n/admin / 302', '_redirects'));

    // calculadora: a consulta vira a função do Pages, e o JSON vai em uma pasta de nome secreto
    const pastaDados = 'dados-calculadora-' + randomBytes(16).toString('hex');
    mkdirSync(path.join(saida, pastaDados));
    cpSync(clientes, path.join(saida, pastaDados, 'reforma-clientes.json'));
    writeFileSync(path.join(saida, '_worker.js'), trocar(readFileSync(path.join(RAIZ, 'worker', 'calculadora.js'), 'utf8'), "'/dados-calculadora/reforma-clientes.json'", `'/${pastaDados}/reforma-clientes.json'`, 'calculadora.js'));
    writeFileSync(path.join(saida, '_routes.json'), JSON.stringify(rotas(pastaDados)));
    writeFileSync(path.join(saida, '.assetsignore'), '_worker.js\n_routes.json\n'); // só para wrangler.estatico.jsonc

    return { empresas: Object.keys(pacote.itens).length, gerado: pacote.gerado_em, pastaDados, videos: dados.videos.length, capas, destaques: dados.videos.filter(v => v.destaque).length, posts: posts.length, saida };
  } finally { DB.fechar(); }
}

// O tar do Windows grava os caminhos com "/"; o Compress-Archive usa "\\" e pode quebrar as pastas no Cloudflare.
export function zipar(pasta, zip) {
  // o tar do Git Bash não cria zip: usa sempre o do próprio Windows
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  const r = spawnSync(tar, ['-a', '-c', '-f', zip, '-C', pasta, ...readdirSync(pasta)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('Não consegui criar o zip: ' + (r.stderr || r.error?.message || ''));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const novo = !existsSync(path.join(RAIZ, '.local', 'banco.sqlite'));
  const r = await gerar();
  console.log(`Pasta estatico/ gerada: ${r.videos} vídeos (${r.destaques} em destaque, ${r.capas} com capa) e ${r.posts} publicação(ões) no blog.`);
  console.log(`Calculadora: ${r.empresas} empresas (dados de ${r.gerado}), em estatico/${r.pastaDados}/reforma-clientes.json`);
  if (novo) console.log('Banco local criado agora com o conteúdo inicial.');
  if (process.argv.includes('--zip')) {
    const zip = path.join(RAIZ, 'site-hiper-estatico.zip');
    rmSync(zip, { force: true });
    zipar(r.saida, zip);
    console.log(`Pacote criado: ${zip}`);
  }
  if (process.argv.includes('--ver')) {
    const porta = Number(process.env.PORT) || 8789;
    const env = { ASSETS: criarAssets(r.saida) };
    servir(req => calculadora.fetch(req, env), porta, () => console.log(`Versão estática: http://localhost:${porta}`));
  }
}
