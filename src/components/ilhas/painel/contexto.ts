import { createContext, useContext, useEffect, useState } from 'react';
import type { TipoAviso } from '../Aviso';
import { mensagemDe, type Api } from '@/lib/api';

export type Area = 'posts' | 'videos' | 'forms';
export interface Conta { id: string; name: string; role: 'master' | 'restricted'; permissions: Area[] }
interface ContextoPainel {
  api: Api;
  conta: Conta;
  pode: (area: Area) => boolean;
  /** Mensagem no topo da área. Texto vazio esconde. */
  avisar: (texto: string, tipo?: TipoAviso) => void;
  /** Marca (ou desmarca) que há alterações não salvas. */
  sujar: (sujo?: boolean) => void;
  /** Pergunta antes de abandonar alterações não salvas. */
  largar: () => boolean;
}
const Contexto = createContext<ContextoPainel | null>(null);
export const ProvedorPainel = Contexto.Provider;
export const usePainel = () => useContext(Contexto)!;

/** Busca os dados da aba ao abrir. Enquanto não chegam, devolve null; se falhar, avisa no topo. */
export function useCarregar<T>(buscar: (api: Api) => Promise<T>) {
  const { api, avisar } = usePainel();
  const [dados, setDados] = useState<T | null>(null);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let montado = true;
    buscar(api).then(d => { if (montado) setDados(d); }, x => { if (montado) { setFalhou(true); avisar(mensagemDe(x), 'erro'); } });
    return () => { montado = false; };
  }, []);
  return { dados, setDados, falhou };
}
