// Fórmulas da Calculadora da Reforma Tributária. Alíquotas em %, já com a redução do ramo; ISS em fração (0,02 = 2%).
//
// Até 31/12/2026: PIS/COFINS e ISS dentro do total.
// A partir de 2027 (L = líquido, i = ISS, t = CBS + IBS já com a redução do ramo):
//   preço do serviço S = L / (1 - i), com o ISS por dentro (ISS = S x i);
//   CBS e IBS = L x alíquota: o ISS fica fora da base delas (LC 214/2025, art. 12, § 2º, V)
//   e elas não entram na base do ISS;
//   total da nota T = S + CBS + IBS.  Partindo do total: L = T / (1 / (1 - i) + t).
export interface Aliquotas { pc: number; cbs: number; ibs: number }

export interface Conta {
  ano: 2026 | 2027;
  total: number;
  pc: number;
  cbs: number;
  ibs: number;
  iss: number;
  /** O que fica para a empresa: total menos todos os impostos sobre o faturamento. */
  liquido: number;
}
export type Contas = ReturnType<typeof criarContas>;

export function criarContas({ pc, cbs, ibs }: Aliquotas) {
  const PC = pc / 100, CBS = cbs / 100, IBS = ibs / 100;

  /** Regra de hoje, partindo do valor cobrado do cliente. */
  function hoje(total: number, iss: number): Conta {
    const valorPc = total * PC, valorIss = total * iss;
    return { ano: 2026, total, pc: valorPc, cbs: 0, ibs: 0, iss: valorIss, liquido: total - valorPc - valorIss };
  }
  /** Regra nova, partindo do valor cobrado do cliente. */
  function nova(total: number, iss: number): Conta {
    const liquido = total / (1 / (1 - iss) + CBS + IBS), servico = liquido / (1 - iss);
    return { ano: 2027, total, pc: 0, cbs: liquido * CBS, ibs: liquido * IBS, iss: servico * iss, liquido };
  }
  return {
    hoje,
    nova,
    /** Quanto cobrar, na regra de hoje, para sobrar o valor pedido. */
    hojeParaSobrar: (liquido: number, iss: number) => hoje(liquido / (1 - PC - iss), iss),
    /** Quanto cobrar, na regra nova, para sobrar o valor pedido. */
    novaParaSobrar: (liquido: number, iss: number) => nova(liquido / (1 - iss) + liquido * (CBS + IBS), iss),
    /** Regra nova partindo do valor do serviço (ISS dentro); CBS e IBS são somados por fora. */
    novaPeloServico: (servico: number, iss: number) => nova(servico + servico * (1 - iss) * (CBS + IBS), iss),
  };
}
