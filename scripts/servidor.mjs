// npm run dev — abre o site completo em http://localhost:8788
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker from '../worker/index.js';
import { abrirBanco, ASSETS, atender, servir } from './local.mjs';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pasta = process.env.PASTA_LOCAL || path.join(raiz, '.local');
mkdirSync(pasta, { recursive: true });
// segredos só deste computador; os de produção ficam no Cloudflare
const vars = path.join(pasta, 'segredos.json');
if (!existsSync(vars)) writeFileSync(vars, JSON.stringify({ SEGREDO: randomBytes(32).toString('hex'), CODIGO_INSTALACAO: randomBytes(8).toString('hex') }, null, 2));
const env = { ...JSON.parse(readFileSync(vars, 'utf8')), DB: abrirBanco(path.join(pasta, 'banco.sqlite')), ASSETS };
const clientes = path.join(pasta, 'reforma-clientes.json'); // dados da calculadora, lidos a cada consulta
env.CALCULADORA = () => (existsSync(clientes) ? readFileSync(clientes, 'utf8') : null);
const porta = Number(process.env.PORT) || 8788;

servir(atender(worker, env), porta, () => {
  console.log(`Site: http://localhost:${porta}`);
  console.log(`Painel: http://localhost:${porta}/admin — no primeiro acesso, use o código que está em .local/segredos.json`);
});
