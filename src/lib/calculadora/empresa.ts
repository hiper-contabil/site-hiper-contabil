// A empresa da simulação: vinda do cadastro da Hiper ou informada por quem simula.
import type { Aliquotas } from './contas.ts';

export interface Grupo { nome: string; reducao: number }
export type Tributacao = 'LP' | 'LR';
export interface Empresa {
  /** Simulação sem identificação. */
  anonima: boolean;
  nome: string;
  tributacao: Tributacao;
  /** PIS + COFINS de hoje, em %. */
  pc: number;
  /** ISS em %. Zero quando não há notas recentes. */
  iss: number;
  atividade: string;
  grupo: Grupo;
}
export interface Vigentes { cbs: number; ibs: number }

export const TRIBUTACOES: Record<Tributacao, string> = { LP: 'Lucro Presumido', LR: 'Lucro Real' };

// Simulação sem identificação: a própria pessoa escolhe a atividade. Reduções da LC 214/2025
// sobre as alíquotas da CBS e do IBS: art. 127 (30%), arts. 128 a 130 (60%), art. 261 (locação, 70%); hotelaria, regime específico (40%).
export const ATIVIDADES: Record<string, Grupo> = {
  GERAL: { nome: 'Serviços em geral', reducao: 0 },
  SAUDE: { nome: 'Saúde', reducao: 60 },
  EDUCACAO: { nome: 'Educação', reducao: 60 },
  PROFISSAO: { nome: 'Profissão regulamentada, com direito à redução', reducao: 30 },
  PROFISSAO_SEM: { nome: 'Profissão regulamentada, sem direito à redução', reducao: 0 },
  LOCACAO: { nome: 'Locação de imóveis', reducao: 70 },
  HOTELARIA: { nome: 'Hotelaria', reducao: 40 },
};
export const PIS_COFINS: Record<string, number> = { LP: 3.65, LR: 9.25, LRC: 3.65 }; // LRC = Lucro Real no regime cumulativo

export const naoCumulativo = (e: Empresa) => e.pc > 4;
export function aliquotasDe(e: Empresa, vigentes: Vigentes): Aliquotas {
  const parte = 1 - e.grupo.reducao / 100;
  return { pc: e.pc, cbs: vigentes.cbs * parte, ibs: vigentes.ibs * parte };
}
export const descreverRamo = ({ grupo }: Empresa) => grupo.nome + (grupo.reducao ? ` (redução de ${grupo.reducao}%)` : '');
