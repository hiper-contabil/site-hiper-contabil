// Leitura e escrita de números, datas e textos no formato brasileiro.
const reaisInteiros = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const reaisCentavos = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const duasCasas = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const reais = (v: number) => reaisInteiros.format(v);
export const reaisComCentavos = (v: number) => reaisCentavos.format(v);
export const decimal = (v: number) => duasCasas.format(v);
export const porcento = (v: number) => `${decimal(v)}%`;

/** "6.500,00", "6.500", "6500" ou "6500.50" em número. Vazio devolve null; texto que não é valor devolve NaN. */
export function lerValor(texto: string): number | null {
  let t = texto.replace(/R\$|\s/g, '');
  if (!t) return null;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  else if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

export const dataBR = (d?: string | null) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : '');
export const dataHora = (d?: string | null) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
export const semAcento = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const unicos = <T,>(lista: T[]) => [...new Set(lista)];
