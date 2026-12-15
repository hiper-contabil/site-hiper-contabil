// npm run calculadora — leva .local/reforma-clientes.json para o banco deste computador
// e gera .local/calculadora.sql, que põe os mesmos dados no banco do Cloudflare.
// O JSON nunca deve ir para public/: quem baixasse a lista poderia testar códigos sem limite.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirBanco } from './local.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LOCAL = path.join(RAIZ, '.local');
const B64 = /^[A-Za-z0-9+/]+=*$/;

export function montarSql(pacote) {
  const { itens, ...config } = pacote;
  const lista = Object.entries(itens || {});
  if (config.versao !== 2 || !(config.cbs > 0) || !config.grupos || !B64.test(config.sal || '') || !(config.iteracoes >= 100000)) throw new Error('O JSON não está no formato esperado (versão 2).');
  if (!lista.length) throw new Error('O JSON não tem nenhuma empresa.');
  for (const [id, x] of lista) if (!/^[0-9a-f]{32}$/.test(id) || !B64.test(x.i || '') || !B64.test(x.c || '')) throw new Error('Há um registro fora do formato esperado.');
  const sql = [
    readFileSync(path.join(RAIZ, 'migrations', '0004_calculadora.sql'), 'utf8').trim(),
    'DELETE FROM calc_itens;',
    `INSERT OR REPLACE INTO calc_config(id,dados) VALUES(1,'${JSON.stringify(config).replace(/'/g, "''")}');`,
  ];
  for (let k = 0; k < lista.length; k += 50) sql.push(`INSERT INTO calc_itens(id,iv,cifra) VALUES\n${lista.slice(k, k + 50).map(([id, x]) => `('${id}','${x.i}','${x.c}')`).join(',\n')};`);
  return { sql: sql.join('\n') + '\n', empresas: lista.length, gerado: config.gerado_em };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const origem = path.resolve(process.argv[2] || path.join(LOCAL, 'reforma-clientes.json'));
  if (!existsSync(origem)) { console.error(`Não encontrei ${origem}`); process.exit(1); }
  const r = montarSql(JSON.parse(readFileSync(origem, 'utf8')));
  const DB = abrirBanco(path.join(LOCAL, 'banco.sqlite'));
  try { DB.importar(r.sql); } finally { DB.fechar(); }
  writeFileSync(path.join(LOCAL, 'calculadora.sql'), r.sql);
  console.log(`${r.empresas} empresas (dados de ${r.gerado}) no banco deste computador.`);
  console.log('Para o Cloudflare: npx wrangler d1 execute hiper-calculadora --remote --file=.local/calculadora.sql');
}
