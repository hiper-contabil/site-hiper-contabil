// npm run capas — busca no Instagram os vídeos novos e as capas, e guarda tudo no banco local
// (.local/banco.sqlite). Depois rode "npm run estatico" para levar as capas para a versão estática.
// Precisa do token do Instagram: "IG_TOKEN" em .local/segredos.json (veja o LEIA-ME.md).
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sincronizar } from '../worker/instagram.js';
import { abrirBanco } from './local.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// cada sincronização guarda até 25 capas; repete enquanto houver progresso
export async function baixarCapas(env, rodadas = 20) {
  let r;
  for (let i = 0; i < rodadas; i++) {
    r = await sincronizar(env);
    if (!('capasNovas' in r)) break; // não configurado ou o Instagram recusou
    if (!r.capasPendentes || !r.capasNovas) break;
  }
  const capas = (await env.DB.prepare('SELECT count(*) n FROM capas').first()).n;
  const videos = (await env.DB.prepare('SELECT count(*) n FROM videos').first()).n;
  return { ...r, capas, videos };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arq = path.join(RAIZ, '.local', 'segredos.json');
  const segredos = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : {};
  const IG_TOKEN = process.env.IG_TOKEN || segredos.IG_TOKEN;
  if (!segredos.SEGREDO) { console.error('Rode "npm run dev" uma vez para criar .local/segredos.json.'); process.exit(1); }
  if (!IG_TOKEN) {
    console.error('Falta o token do Instagram. Abra .local/segredos.json e acrescente a linha "IG_TOKEN": "seu-token" (veja o LEIA-ME.md, seção Instagram).');
    process.exit(1);
  }
  // engano comum: colar a "Chave secreta do app" (32 caracteres hexadecimais) no lugar do token de acesso
  if (/^[0-9a-f]{32}$/i.test(IG_TOKEN.trim())) {
    console.error('O IG_TOKEN parece ser a "Chave secreta do app" da Meta, não o token de acesso. O token começa com "IGAA" e é bem mais longo (perto de 200 caracteres). Veja como gerar no LEIA-ME.md, seção Instagram.');
    process.exit(1);
  }
  const DB = abrirBanco(path.join(RAIZ, '.local', 'banco.sqlite'));
  try {
    const r = await baixarCapas({ IG_MODO: 'instagram', IG_VERSAO: 'v26.0', ...segredos, IG_TOKEN, DB });
    if (!('capasNovas' in r)) { console.error('Não deu certo: ' + r.erro); process.exitCode = 1; }
    else {
      console.log(`Instagram: ${r.encontrados} vídeos encontrados, ${r.importados} novos. Banco local: ${r.videos} vídeos, ${r.capas} capas guardadas.`);
      if (r.capasPendentes) console.log(`${r.capasPendentes} capas não puderam ser baixadas agora; rode de novo mais tarde.`);
      if (r.erro) console.log('Aviso: ' + r.erro);
      console.log('Agora rode "npm run conteudo" e envie a pasta conteudo/ no commit: o deploy automático publica o site com as capas.');
    }
  } finally { DB.fechar(); }
}
