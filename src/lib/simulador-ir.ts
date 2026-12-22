// Contas do simulador de restituição de IR (isenção por doença grave).
export const PRIMEIRO_ANO = 2000;
const MESES_MAXIMOS = 60; // só dá para recuperar os últimos 5 anos

/** IR mensal estimado: tabela vigente desde maio/2025, com o desconto simplificado. */
export function irEstimado(bruto: number, mais65: boolean, ano: number) {
  const base = bruto - (mais65 ? 1903.98 : 0) - 607.20;
  let ir: number;
  if (base <= 2428.80) ir = 0;
  else if (base <= 2826.65) ir = base * 0.075 - 182.16;
  else if (base <= 3751.05) ir = base * 0.15 - 394.16;
  else if (base <= 4664.68) ir = base * 0.225 - 675.49;
  else ir = base * 0.275 - 908.73;
  if (ano >= 2026) { // redução da Lei 15.270/2025
    if (bruto <= 5000) ir = 0;
    else if (bruto <= 7350) ir -= Math.max(0, 978.62 - 0.133145 * bruto);
  }
  return Math.max(0, ir);
}

export interface Beneficio { bruto: number; irInformado: number | null; mais65: boolean; inicio: number; diagnostico: number }
export type Estimativa = ReturnType<typeof simular>;

/** Soma o IR do período recuperável: do maior entre início, diagnóstico e 60 meses atrás, até o mês anterior. */
export function simular(b: Beneficio, hoje: Date) {
  const anoAtual = hoje.getFullYear();
  const irDe = (ano: number) => b.irInformado ?? irEstimado(b.bruto, b.mais65, ano);
  const fim = anoAtual * 12 + hoje.getMonth() - 1; // meses contados desde o ano zero
  const inicio = Math.max(b.inicio * 12, b.diagnostico * 12, fim - (MESES_MAXIMOS - 1));
  let total = 0, meses = 0, trezes = 0;
  for (let m = inicio; m <= fim; m++) {
    const ir = irDe(Math.floor(m / 12));
    total += ir; meses++;
    if (m % 12 === 11) { total += ir; trezes++; } // 13º em dezembro
  }
  const escrever = (m: number) => `${String(m % 12 + 1).padStart(2, '0')}/${Math.floor(m / 12)}`;
  const mensal = irDe(anoAtual);
  return { total, mensal, anual: mensal * 13, meses, trezes, periodo: meses > 0 ? `${escrever(inicio)} a ${escrever(fim)}` : '—', estimado: b.irInformado === null };
}
