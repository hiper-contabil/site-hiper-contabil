import type { Ficha, Situacao } from '@/lib/ficha/esquema';

export interface Empregador { company: string; cnpj: string; name: string; phone: string; email: string }
export interface Evento { status: Situacao; at: string; actor: string; reason?: string; notes?: Record<string, string> }
/** Ficha como o servidor devolve. Na prévia do modelo só existem os dados em branco. */
export interface Registro {
  id: string;
  protocol: string;
  status: Situacao;
  revision: number;
  updated: string;
  data: Ficha;
  reason?: string;
  notes?: Record<string, string>;
  history?: Evento[];
  employer?: Empregador;
}
