import { useState } from 'react';
import Ico from './Ico';
import { externo, linkWhatsApp } from '@/data/contato';
import { lerValor, reais } from '@/lib/formato';
import { whatsapp } from '@/lib/icones';

const MINIMO = 0.28; // folha ÷ faturamento a partir de 28%: Anexo III

export default function FatorR() {
  const [receita, setReceita] = useState('360.000');
  const [folha, setFolha] = useState('60.000');
  const r = lerValor(receita) || 0, f = lerValor(folha) || 0;
  const fator = r > 0 ? f / r : 0, atinge = fator >= MINIMO;

  let mensagem = 'Informe o faturamento.';
  if (r > 0) mensagem = atinge
    ? 'Com esse Fator R, as atividades sujeitas ao Fator R são tributadas pelo Anexo III, com alíquotas menores.'
    : `Faltam cerca de ${reais((MINIMO * r - f) / 12)} por mês em folha ou pró-labore para chegar a 28%. Vale avaliar se o aumento compensa com a economia de imposto.`;

  return (
    <div className="fr-calc" id="fr-calc">
      <label htmlFor="fr-rec">Faturamento dos últimos 12 meses (R$)<input id="fr-rec" inputMode="decimal" value={receita} onChange={e => setReceita(e.target.value)} /></label>
      <label htmlFor="fr-folha">Folha dos últimos 12 meses, com pró-labore e encargos (R$)<input id="fr-folha" inputMode="decimal" value={folha} onChange={e => setFolha(e.target.value)} /></label>
      <div className={`fr-medidor${atinge ? ' ok' : ''}`} aria-hidden="true"><span style={{ width: `${Math.min(100, fator * 100)}%` }} /><i style={{ left: '28%' }} /></div>
      <div className="fr-res">
        <div><small>Fator R</small><strong id="fr-pct">{(fator * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</strong></div>
        <div><small>Enquadramento</small><strong id="fr-anexo">{r > 0 ? (atinge ? 'Anexo III' : 'Anexo V') : '—'}</strong></div>
      </div>
      <p className="fr-msg" id="fr-msg">{mensagem}</p>
      <a className="btn btn-wa" href={linkWhatsApp('Olá! Fiz a conta do Fator R no site e quero ajuda para enquadrar minha empresa.')} {...externo}><Ico d={whatsapp} />Quero ajuda com o Fator R</a>
    </div>
  );
}
