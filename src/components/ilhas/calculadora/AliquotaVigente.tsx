import { useEffect, useState } from 'react';
import { carregarPacote, VIGENTES_PADRAO } from '@/lib/calculadora/cadastro';
import type { Vigentes } from '@/lib/calculadora/empresa';
import { porcento } from '@/lib/formato';

/** Alíquota no meio do texto, atualizada com a que está no arquivo de dados da calculadora. */
export default function AliquotaVigente({ de }: { de: 'cbs' | 'ibs' | 'total' }) {
  const [v, setV] = useState<Vigentes>(VIGENTES_PADRAO);
  useEffect(() => { carregarPacote().then(setV, () => { /* fica a padrão */ }); }, []);
  return <span>{porcento(de === 'total' ? v.cbs + v.ibs : v[de])}</span>;
}
