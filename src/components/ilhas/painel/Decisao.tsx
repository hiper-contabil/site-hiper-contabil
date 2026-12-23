import { useRef, useState } from 'react';
import { usePainel } from './contexto';
import type { Registro } from '../ficha/tipos';
import { rotulos } from '@/lib/ficha/esquema';

export type Decisao = { status: 'em_analise' | 'concluido' } | { status: 'rejeitado'; reason: string; notes: Record<string, string> };
interface Apontamento { chave: number; campo: string; texto: string }

/** Resultado da análise de uma ficha: iniciar, pedir correção ou concluir. */
export default function DecisaoFicha({ registro, aoDecidir }: { registro: Registro; aoDecidir: (d: Decisao) => void }) {
  const { avisar, sujar } = usePainel();
  const [motivo, setMotivo] = useState('');
  const [apontamentos, setApontamentos] = useState<Apontamento[]>([]);
  const proxima = useRef(0), campoMotivo = useRef<HTMLTextAreaElement>(null);
  if (registro.status === 'enviado') return <button type="button" className="btn btn-wa" onClick={() => aoDecidir({ status: 'em_analise' })}>Iniciar análise</button>;
  if (registro.status !== 'em_analise') return null;

  const alterar = (chave: number, parte: Partial<Apontamento>) => setApontamentos(l => l.map(a => (a.chave === chave ? { ...a, ...parte } : a)));
  function rejeitar() {
    if (!motivo.trim()) { avisar('Informe o motivo da correção.', 'erro'); campoMotivo.current?.focus(); return; }
    const notes: Record<string, string> = {};
    for (const { campo, texto } of apontamentos) if (campo && texto.trim()) notes[campo] = (notes[campo] ? `${notes[campo]} ` : '') + texto.trim();
    aoDecidir({ status: 'rejeitado', reason: motivo, notes });
  }
  function concluir() { if (window.confirm('Concluir esta ficha? Ela não poderá mais ser alterada.')) aoDecidir({ status: 'concluido' }); }

  return (
    <section className="form" onInput={() => sujar()}>
      <h3>Resultado da análise</h3>
      <label htmlFor="motivo">Motivo e orientações de correção<textarea id="motivo" ref={campoMotivo} rows={3} maxLength={2000} placeholder="Ex.: o endereço não informa o número do imóvel." value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
      <strong>Apontamentos por campo (opcional)</strong>
      <div id="notas">{apontamentos.map(a => (
        <div className="apontamento" key={a.chave}>
          <select aria-label="Campo" value={a.campo} onChange={e => alterar(a.chave, { campo: e.target.value })}><option value="">Campo</option>{Object.entries(rotulos).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <input aria-label="O que corrigir" maxLength={1000} placeholder="O que precisa ser corrigido?" value={a.texto} onChange={e => alterar(a.chave, { texto: e.target.value })} />
          <button type="button" className="link-acao perigo" onClick={() => setApontamentos(l => l.filter(x => x.chave !== a.chave))}>Remover</button>
        </div>
      ))}</div>
      <button type="button" className="link-acao" onClick={() => setApontamentos([...apontamentos, { chave: proxima.current++, campo: '', texto: '' }])}>+ Apontar campo</button>
      <div className="acoes"><button type="button" className="btn btn-contorno btn-peq" onClick={rejeitar}>Pedir correção</button><button type="button" className="btn btn-wa btn-peq" onClick={concluir}>Concluir análise</button></div>
    </section>
  );
}
