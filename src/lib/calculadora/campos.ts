// Leitura e máscaras dos campos da calculadora.
import { decimal } from '../formato.ts';

export const soDigitos = (v: string) => v.replace(/\D/g, '');

export function lerNumero(texto: string): number | null {
  let s = texto.trim().replace(/[R$\s%]/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** 10000 vira 10.000 e 10000,5 vira 10.000,5 enquanto a pessoa digita. */
export function mascaraMoeda(v: string) {
  const s = v.replace(/[^\d,]/g, ''), virgula = s.indexOf(',');
  let inteiro = (virgula >= 0 ? s.slice(0, virgula) : s).replace(/^0+(?=\d)/, '');
  if (virgula >= 0 && !inteiro) inteiro = '0';
  inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return virgula < 0 ? inteiro : `${inteiro},${s.slice(virgula + 1).replace(/,/g, '').slice(0, 2)}`;
}

/** Números e uma vírgula (o ponto vira vírgula), até 2 casas. */
export function mascaraIss(v: string) {
  let s = v.replace(/\./g, ',').replace(/[^\d,]/g, '');
  const virgula = s.indexOf(',');
  if (virgula >= 0) s = s.slice(0, virgula + 1) + s.slice(virgula + 1).replace(/,/g, '').slice(0, 2);
  return virgula === 0 ? `0${s}` : s;
}

/** Ao sair do campo: 2 vira 2,00 e 2,5 vira 2,50. */
export function completarCasas(v: string) {
  const n = lerNumero(v);
  return n !== null && v ? decimal(n) : v;
}

export function mascaraCnpj(v: string) {
  const d = soDigitos(v).slice(0, 14);
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3})(\d)/, '$1.$2').replace(/^(\d{2}\.\d{3}\.\d{3})(\d)/, '$1/$2').replace(/^(\d{2}\.\d{3}\.\d{3}\/\d{4})(\d)/, '$1-$2');
}

/** Só o número vale: zeros à esquerda, pontos e vírgulas são ignorados (0045, 0,045, 045 e 45 são o mesmo código). */
export function mascaraCodigo(v: string) {
  const d = soDigitos(v), numero = d.replace(/^0+/, '');
  return '0'.repeat(Math.min(d.length - numero.length, 6)) + numero.slice(0, 5);
}

export function cnpjValido(c: string) {
  if (!/^\d{14}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
  const digito = (base: string) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) soma += Number(base[i]) * (2 + (base.length - 1 - i) % 8);
    return soma % 11 < 2 ? 0 : 11 - (soma % 11);
  };
  return digito(c.slice(0, 12)) === Number(c[12]) && digito(c.slice(0, 13)) === Number(c[13]);
}
