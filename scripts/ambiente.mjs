// Ambiente do Worker neste computador: banco, segredos e dados da calculadora em .local/.
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { abrirBanco, RAIZ } from './local.mjs';

export function ambienteLocal({ ASSETS }) {
  const pasta = process.env.PASTA_LOCAL || path.join(RAIZ, '.local');
  mkdirSync(pasta, { recursive: true });
  // segredos só deste computador; os de produção ficam no Cloudflare
  const segredos = path.join(pasta, 'segredos.json');
  if (!existsSync(segredos)) writeFileSync(segredos, JSON.stringify({ SEGREDO: randomBytes(32).toString('hex'), CODIGO_INSTALACAO: randomBytes(8).toString('hex') }, null, 2));
  const clientes = path.join(pasta, 'reforma-clientes.json'); // dados da calculadora, lidos a cada consulta
  return {
    ...JSON.parse(readFileSync(segredos, 'utf8')),
    DB: abrirBanco(path.join(pasta, 'banco.sqlite')),
    ASSETS,
    CALCULADORA: () => (existsSync(clientes) ? readFileSync(clientes, 'utf8') : null),
  };
}
