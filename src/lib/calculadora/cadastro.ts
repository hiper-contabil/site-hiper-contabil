// Consulta ao cadastro de clientes, sem expor os dados de ninguém.
//
// Do navegador só sai um identificador calculado com o CNPJ e o código do cliente. O servidor
// (worker/calculadora.js) devolve apenas o registro dessa empresa, cifrado, e ele é aberto aqui,
// com uma chave que também depende do código. A lista de clientes nunca é baixada.
import type { Vigentes, Grupo } from './empresa.ts';

const API = '/api/calculadora';
type Bytes = Uint8Array<ArrayBuffer>;
interface Pacote extends Vigentes { versao?: number; sal: string; iteracoes: number; grupos: Record<string, Grupo> }
interface Caixa { i: string; c: string }
/** Registro da empresa como está no cadastro: razão social, tributação, grupo, ramo, ISS e PIS + COFINS. */
export interface Registro { r: string; t: string; g: string; m: string; iss: number; pc: number }

/** Erro com uma mensagem do servidor para mostrar à pessoa (muitas tentativas). */
export class ErroConsulta extends Error {}

let pacote: Pacote | null = null;
let pedido: Promise<Pacote> | null = null;

/** Alíquotas, grupos e sal. Fica guardado; se falhar, tenta de novo na próxima vez. */
export function carregarPacote(): Promise<Pacote> {
  if (pacote) return Promise.resolve(pacote);
  pedido ??= fetch(API).then(r => { if (!r.ok) throw new Error('dados'); return r.json(); })
    .then(j => (pacote = normalizar(j)))
    .finally(() => { pedido = null; });
  return pedido;
}

/** Usadas na simulação sem identificação quando o servidor não responde. */
export const VIGENTES_PADRAO: Vigentes = { cbs: 10.4, ibs: 0.1 };

// Os 10,5% de 2027 são CBS 10,4% + IBS 0,1%. Um pacote antigo, sem "ibs", trazia em "cbs"
// o total (10,5): nesse caso separamos 0,1 ponto para o IBS.
function normalizar(j: Pacote): Pacote {
  const antigo = typeof j.ibs !== 'number', ibs = antigo ? 0.1 : j.ibs;
  return { ...j, ibs, cbs: antigo ? Math.max(0, (Number(j.cbs) || 10.5) - ibs) : j.cbs, grupos: j.grupos || {} };
}

const texto = new TextEncoder();
const deBase64 = (s: string): Bytes => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const paraHex = (b: Bytes) => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
function juntar(a: Bytes, b: Bytes): Bytes { const u = new Uint8Array(a.length + b.length); u.set(a); u.set(b, a.length); return u; }

async function derivar(material: Bytes, bits: number, { sal, iteracoes }: Pacote): Promise<Bytes> {
  const base = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: deBase64(sal), iterations: iteracoes, hash: 'SHA-256' }, base, bits));
}

async function buscar(id: string, prova?: string): Promise<Caixa | null> {
  const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, prova }) });
  if (r.status === 404) return null;
  if (r.status === 429) throw new ErroConsulta((await r.json()).erro);
  if (!r.ok) throw new Error('consulta');
  return r.json();
}

async function decifrar(caixa: Caixa | null, chave: Bytes): Promise<Registro | null> {
  if (!caixa) return null;
  const aes = await crypto.subtle.importKey('raw', chave, 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: deBase64(caixa.i) }, aes, deBase64(caixa.c))));
}

/** Abre o registro da empresa. Devolve null se o CNPJ e o código não conferem. */
export async function abrirRegistro(cnpj: string, codigo: string): Promise<Registro | null> {
  const p = await carregarPacote(), numero = String(parseInt(codigo, 10));
  if ((p.versao ?? 0) < 3) {
    const bits = await derivar(texto.encode(`${cnpj}|${numero}`), 384, p);
    return decifrar(await buscar(paraHex(bits.slice(0, 16))), bits.slice(16, 48));
  }
  // Versão 3: o servidor acha a empresa só pelo CNPJ (id) e confere o código pela "prova".
  // Assim ele conta os erros por empresa e trava quem tenta adivinhar o código.
  //   A = PBKDF2(CNPJ)             -> id = 16 primeiros bytes de SHA-256("id" + A)
  //   B = PBKDF2(A + "|" + código) -> prova = bytes 0..15, chave AES = bytes 16..47
  const A = await derivar(texto.encode(`cnpj|${cnpj}`), 256, p);
  const id = new Uint8Array(await crypto.subtle.digest('SHA-256', juntar(texto.encode('id'), A)));
  const B = await derivar(juntar(A, texto.encode(`|${numero}`)), 384, p);
  return decifrar(await buscar(paraHex(id.slice(0, 16)), paraHex(B.slice(0, 16))), B.slice(16, 48));
}
