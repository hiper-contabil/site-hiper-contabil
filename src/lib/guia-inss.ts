// Contas do simulador do salário base (/emissao-guia-INSS).
import { decimal } from './formato.ts';

// Atualize os três valores quando sair a tabela nova do INSS: a página e os exemplos usam estes números.
export const ANO = 2026;
export const MINIMO = 1621.00;
export const TETO = 8475.55;

export const emReais = (v: number) => `R$ ${decimal(v)}`;
const centavos = (v: number) => Math.round(v * 100) / 100;

/** 20% do salário base, sem arredondar os centavos para cima. */
export const valorDaGuia = (base: number) => Math.floor(Math.round(base * 100) * 20 / 100) / 100;

export interface LinhaConta { rotulo: string; valor: string; total?: boolean }
export interface Resultado { titulo: string; mensagem: string; base: number | null; linhas: LinhaConta[] }

/** Salário base do mês. "comDesconto" é a remuneração que já teve INSS descontado. Devolve null se não há valor a recolher. */
export function calcularSalarioBase(particulares: number, planos: number, comDesconto: number): Resultado | null {
  const recebido = centavos(particulares + planos);
  if (!recebido) return null;

  const cabe = Math.max(0, centavos(TETO - comDesconto));
  let base: number | null = Math.min(recebido, cabe);
  let titulo = 'Digite este valor no campo “Salário Base”:', mensagem: string;
  if (!cabe) {
    base = null;
    titulo = 'Não há guia para emitir neste mês';
    mensagem = 'A remuneração que já teve INSS descontado atingiu o teto.';
  } else if (centavos(recebido + comDesconto) < MINIMO) {
    if (comDesconto) {
      base = null;
      titulo = 'Consulte o contador antes de emitir';
      mensagem = `A soma do mês ficou abaixo do salário mínimo de ${emReais(MINIMO)}.`;
    } else {
      base = MINIMO;
      mensagem = 'Você recebeu menos que o salário mínimo. Por isso, informe o mínimo.';
    }
  } else if (recebido > cabe) {
    mensagem = comDesconto
      ? 'Você recebeu mais do que ainda cabe no teto. Informe só esse valor, e não o total recebido.'
      : 'Você recebeu mais que o teto. Informe o teto, e não o total recebido.';
  } else {
    mensagem = 'O que você recebeu cabe no teto. Informe o valor inteiro.';
  }

  const linhas: LinhaConta[] = [
    { rotulo: 'Você recebeu sem desconto de INSS', valor: emReais(recebido) },
    { rotulo: `Teto do INSS em ${ANO}`, valor: emReais(TETO) },
  ];
  if (comDesconto) linhas.push(
    { rotulo: 'Remuneração que já teve INSS descontado', valor: `− ${emReais(comDesconto)}` },
    { rotulo: 'Quanto ainda cabe no teto', valor: emReais(cabe) },
  );
  if (base !== null) linhas.push(
    { rotulo: 'Salário base a informar', valor: emReais(base), total: true },
    { rotulo: 'Valor da guia: 20% do salário base', valor: emReais(valorDaGuia(base)), total: true },
  );
  return { titulo, mensagem, base, linhas };
}
