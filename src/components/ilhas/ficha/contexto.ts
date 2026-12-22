import { createContext, useContext } from 'react';
import type { Erros, Ficha } from '@/lib/ficha/esquema';

/** O que as etapas precisam para mostrar e alterar a ficha. */
export interface ContextoFicha {
  dados: Ficha;
  erros: Erros;
  notas: Record<string, string>;
  editavel: boolean;
  /** Troca partes da ficha e limpa os erros desses campos. */
  mudar: (partes: Partial<Ficha>, errosResolvidos?: string[]) => void;
  /** Confere um campo quando a pessoa sai dele. */
  conferir: (campo: string) => void;
}
const Contexto = createContext<ContextoFicha | null>(null);
export const ProvedorFicha = Contexto.Provider;
export const useFicha = () => useContext(Contexto)!;
