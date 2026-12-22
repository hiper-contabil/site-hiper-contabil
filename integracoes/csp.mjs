// O Astro coloca no HTML dois ou três scripts minúsculos que ligam as ilhas React.
// A política de segurança do site (public/_headers) não aceita script embutido. Em vez de
// afrouxar a regra com 'unsafe-inline', autorizamos só esses scripts, pela impressão digital (hash).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
const EXECUTAVEL = /^(|module|text\/javascript)$/;

export function hashesDosScripts(pasta) {
  const hashes = new Set();
  for (const nome of readdirSync(pasta, { recursive: true })) {
    if (!nome.endsWith('.html')) continue;
    for (const [, atributos, codigo] of readFileSync(path.join(pasta, nome), 'utf8').matchAll(SCRIPT)) {
      const tipo = /\btype="([^"]*)"/.exec(atributos)?.[1] ?? '';
      if (/\bsrc=/.test(atributos) || !codigo || !EXECUTAVEL.test(tipo)) continue;
      hashes.add(`'sha256-${createHash('sha256').update(codigo).digest('base64')}'`);
    }
  }
  return [...hashes].sort();
}

export function autorizarScripts(pasta) {
  const arquivo = path.join(pasta, '_headers'), texto = readFileSync(arquivo, 'utf8'), regra = "script-src 'self'";
  if (texto.split(regra).length !== 2) throw new Error(`_headers: esperava encontrar uma vez ${regra}`);
  const hashes = hashesDosScripts(pasta);
  writeFileSync(arquivo, texto.replace(regra, () => [regra, ...hashes].join(' ')));
  return hashes;
}

export default function csp() {
  return {
    name: 'hiper:csp',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const hashes = autorizarScripts(fileURLToPath(dir));
        logger.info(`${hashes.length} script(s) das ilhas autorizados em _headers`);
      },
    },
  };
}
