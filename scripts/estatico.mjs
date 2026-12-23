// npm run estatico — gera a pasta estatico/: o site sem login, só com arquivos.
// Vídeos e blog saem do banco local (.local/banco.sqlite): edite-os no painel
// local (npm run dev > /admin) e rode este comando de novo antes de publicar.
// Os dados da calculadora vêm de .local/reforma-clientes.json.
// npm run estatico:ci — usado pelo deploy automático: vídeos e blog saem de conteudo/, e os dados da
// calculadora ficam de fora, porque estão no KV do Cloudflare (veja o LEIA-ME.md)
// npm run estatico:zip — gera e cria site-hiper-estatico.zip
// npm run estatico:ver — gera e abre a versão estática em http://localhost:8789
import { cpSync, mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.js';
import calculadora, { defeito } from '../worker/calculadora.js';
import { bancoDoRepositorio, desatualizado } from './conteudo.mjs';
import { abrirBanco, criarAssets, RAIZ, servir } from './local.mjs';

const DADOS = 'assets/dados/conteudo.json'; // o mesmo endereço de src/lib/versao.ts

// a calculadora precisa de servidor: só /api/* e a pasta dos dados (que ele recusa) passam por ele
const rotas = pastaDados => ({ version: 1, include: ['/api/*', ...(pastaDados ? [`/${pastaDados}/*`] : [])], exclude: [] });

// troca exatamente o que se espera encontrar; se o texto mudar, avisa em vez de gerar errado
function trocar(texto, de, para, arquivo) {
  if (texto.split(de).length !== 2) throw new Error(`${arquivo}: esperava encontrar uma vez ${JSON.stringify(de.slice(0, 60))}`);
  return texto.split(de).join(para);
}

// páginas da versão sem login, montadas pelo Astro
export function montarPaginas(destino) {
  const astro = path.join(RAIZ, 'node_modules/astro/bin/astro.mjs');
  if (!existsSync(astro)) throw new Error('Faltam as dependências do projeto. Rode "npm install" uma vez e tente de novo.');
  const r = spawnSync(process.execPath, [astro, 'build', '--outDir', destino], {
    cwd: RAIZ, encoding: 'utf8', env: { ...process.env, PUBLIC_VERSAO: 'estatica', ASTRO_TELEMETRY_DISABLED: '1' },
  });
  if (r.status !== 0) throw new Error(`O Astro não conseguiu montar as páginas.\n${r.stdout || ''}${r.stderr || r.error?.message || ''}`);
}

/** Com ci, monta só com o que está no repositório. */
export async function gerar({ ci = false, saida = path.join(RAIZ, 'estatico'), banco = path.join(RAIZ, '.local', 'banco.sqlite'), clientes = path.join(RAIZ, '.local', 'reforma-clientes.json') } = {}) {
  // confere os dados e monta tudo à parte; a pasta anterior só sai quando o novo site está pronto
  let pacote = null;
  if (!ci) {
    if (!existsSync(clientes)) throw new Error(`Faltam os dados da calculadora: ${clientes}`);
    try { pacote = JSON.parse(readFileSync(clientes, 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`${clientes}: ${e.message}`); }
    if (defeito(pacote)) throw new Error(`${clientes}: ${defeito(pacote)}`);
    if (banco !== ':memory:') mkdirSync(path.dirname(banco), { recursive: true });
  }
  mkdirSync(path.join(RAIZ, '.astro'), { recursive: true });
  const montagem = mkdtempSync(path.join(RAIZ, '.astro', 'estatico-'));
  const DB = ci ? await bancoDoRepositorio() : abrirBanco(banco);
  try {
    montarPaginas(montagem);
    const ASSETS = criarAssets(montagem);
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
      mkdirSync(path.join(montagem, 'assets/img/capas'), { recursive: true });
      writeFileSync(path.join(montagem, 'assets/img/capas', nome), Buffer.from(await r.arrayBuffer()));
      v.capa = '/assets/img/capas/' + nome;
      capas++;
    }
    mkdirSync(path.join(montagem, path.dirname(DADOS)), { recursive: true });
    writeFileSync(path.join(montagem, DADOS), JSON.stringify(dados));

    // blog: lista, cada publicação e mapa do site, já montados
    writeFileSync(path.join(montagem, 'blog.html'), await pedir('/blog'));
    const posts = (await DB.prepare("SELECT slug FROM posts WHERE status='publicado'").all()).results;
    mkdirSync(path.join(montagem, 'blog'), { recursive: true });
    for (const { slug } of posts) writeFileSync(path.join(montagem, 'blog', slug + '.html'), await pedir('/blog/' + slug));
    writeFileSync(path.join(montagem, 'sitemap.xml'), await pedir('/sitemap.xml'));

    // endereços das páginas com login
    const rd = path.join(montagem, '_redirects');
    writeFileSync(rd, trocar(readFileSync(rd, 'utf8'), '/admissao /formularios 302', '/admissao /modelos 302\n/formularios /modelos 302\n/admin / 302', '_redirects'));

    // calculadora: a consulta vira a função do Pages, e o JSON vai em uma pasta de nome secreto
    const pastaDados = ci ? null : 'dados-calculadora-' + randomBytes(16).toString('hex');
    let funcao = readFileSync(path.join(RAIZ, 'worker', 'calculadora.js'), 'utf8');
    if (pastaDados) {
      mkdirSync(path.join(montagem, pastaDados));
      cpSync(clientes, path.join(montagem, pastaDados, 'reforma-clientes.json'));
      funcao = trocar(funcao, "'/dados-calculadora/reforma-clientes.json'", `'/${pastaDados}/reforma-clientes.json'`, 'calculadora.js');
    }
    writeFileSync(path.join(montagem, '_worker.js'), funcao);
    writeFileSync(path.join(montagem, '_routes.json'), JSON.stringify(rotas(pastaDados)));
    writeFileSync(path.join(montagem, '.assetsignore'), '_worker.js\n_routes.json\n'); // só para wrangler.estatico.jsonc

    rmSync(saida, { recursive: true, force: true });
    cpSync(montagem, saida, { recursive: true });
    return { ...(pacote && { empresas: Object.keys(pacote.itens).length, gerado: pacote.gerado_em }), pastaDados, desatualizado: !ci && await desatualizado(DB), videos: dados.videos.length, capas, destaques: dados.videos.filter(v => v.destaque).length, posts: posts.length, saida };
  } finally { DB.fechar(); rmSync(montagem, { recursive: true, force: true }); }
}

// O tar do Windows grava os caminhos com "/"; o Compress-Archive usa "\\" e pode quebrar as pastas no Cloudflare.
export function zipar(pasta, zip) {
  // o tar do Git Bash não cria zip: usa sempre o do próprio Windows
  const tar = process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar';
  const r = spawnSync(tar, ['-a', '-c', '-f', zip, '-C', pasta, ...readdirSync(pasta)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('Não consegui criar o zip: ' + (r.stderr || r.error?.message || ''));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const ci = process.argv.includes('--ci'), novo = !ci && !existsSync(path.join(RAIZ, '.local', 'banco.sqlite'));
  const r = await gerar({ ci });
  console.log(`Pasta estatico/ gerada: ${r.videos} vídeos (${r.destaques} em destaque, ${r.capas} com capa) e ${r.posts} publicação(ões) no blog.`);
  console.log(ci ? 'Calculadora: os dados não vão nesta pasta; ficam no KV do Cloudflare.' : `Calculadora: ${r.empresas} empresas (dados de ${r.gerado}), em estatico/${r.pastaDados}/reforma-clientes.json`);
  if (r.desatualizado) console.log('Atenção: os vídeos ou o blog deste computador estão diferentes de conteudo/. Rode "npm run conteudo" e envie a pasta no commit, senão o próximo deploy automático volta ao que está no GitHub.');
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
