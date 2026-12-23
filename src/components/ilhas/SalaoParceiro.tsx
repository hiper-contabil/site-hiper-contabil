import { useState } from 'react';
import { lerValor, reais } from '@/lib/formato';

/** Quanto do faturamento fica no salão (base do imposto) e quanto vai para os profissionais-parceiros. */
export default function SalaoParceiro() {
  const [faturamento, setFaturamento] = useState('60.000');
  const [cota, setCota] = useState(40);
  const total = lerValor(faturamento) || 0, parceiros = total * (100 - cota) / 100;
  return (
    <div className="sp-calc" id="sp-calc">
      <h3>Veja na prática</h3>
      <label htmlFor="sp-fat">Faturamento mensal do salão (R$)<input id="sp-fat" inputMode="decimal" value={faturamento} onChange={e => setFaturamento(e.target.value)} /></label>
      <label htmlFor="sp-cota">Cota do salão em cada serviço: <strong id="sp-cota-v">{cota}%</strong><input id="sp-cota" type="range" min="10" max="90" step="5" value={cota} onChange={e => setCota(Number(e.target.value))} /></label>
      <div className="sp-barra" aria-hidden="true"><span className="sp-salao" style={{ width: `${cota}%` }}>Salão</span><span className="sp-prof" style={{ width: `${100 - cota}%` }}>Profissionais</span></div>
      <div className="sp-res">
        <div><small>Receita do salão (base do imposto)</small><strong id="sp-r1">{reais(total * cota / 100)}</strong></div>
        <div><small>Cotas dos profissionais-parceiros</small><strong id="sp-r2">{reais(parceiros)}</strong></div>
        <div className="sp-dest"><small>Receita que deixa de ser tributada no salão, por ano</small><strong id="sp-r3">{reais(parceiros * 12)}</strong></div>
      </div>
      <p className="nota">Exemplo ilustrativo. O percentual de cada parte é definido no contrato de parceria.</p>
    </div>
  );
}
