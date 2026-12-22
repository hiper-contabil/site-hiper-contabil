import { useState } from 'react';
import type { Aliquotas, Conta } from '@/lib/calculadora/contas';
import { quando } from '@/lib/calculadora/perguntas';
import { porcento, reaisComCentavos as brl } from '@/lib/formato';

interface Props { conta: Conta; aliquotas: Aliquotas; iss: number; destaque?: boolean }
const centavos = (v: number) => Math.round(v * 100 + 1e-7) / 100;

function Copiar({ texto }: { texto: string }) {
  const [copiada, setCopiada] = useState(false);
  const copiar = () => navigator.clipboard?.writeText(texto).then(() => { setCopiada(true); setTimeout(() => setCopiada(false), 2500); });
  return <button className="link-seta rt-copiar" type="button" onClick={copiar}>{copiada ? 'Etiqueta copiada' : 'Copiar etiqueta'}</button>;
}

/** Até 31/12/2026 não há separação: o preço é um valor único, com os impostos embutidos. */
function DeHoje({ conta: c, aliquotas, iss }: Props) {
  return (
    <>
      <span className="mini-rot">Etiqueta do seu preço · {quando('2026')}</span>
      <dl><div className="rt-etq-total"><dt>Valor do serviço (impostos embutidos)<small>Embutidos no valor: PIS + COFINS {porcento(aliquotas.pc)}: {brl(c.pc)} · ISS {porcento(iss)}: {brl(c.iss)}</small></dt><dd>{brl(c.total)}</dd></div></dl>
      <p className="rt-etq-nota">Até 31/12/2026 o preço é um valor único, com os impostos dentro, e a nota sai com {brl(c.total)}. Desse valor, {brl(c.pc + c.iss)} são impostos e {brl(c.liquido)} ficam para a empresa.</p>
      <Copiar texto={`Valor do serviço: ${brl(c.total)} (impostos embutidos)`} />
    </>
  );
}

/** Na ordem em que a pessoa preenche a nota; o que fica para a empresa vai num bloco separado. */
function DaRegraNova({ conta: c, aliquotas }: Props) {
  // valores em centavos, para a soma das linhas da nota bater exatamente com o total
  const servico = centavos(c.total) - centavos(c.cbs) - centavos(c.ibs);
  const texto = [
    `Como preencher a nota fiscal (${quando('2027')})`, `Valor do serviço: ${brl(servico)} (ISS de ${brl(c.iss)} incluído)`, `CBS (destacar): ${brl(c.cbs)}`,
    `IBS (destacar): ${brl(c.ibs)}`, `Total que o cliente paga: ${brl(c.total)}`, `Fica para a empresa: ${brl(c.liquido)}`,
  ].join('\n');
  return (
    <>
      <span className="mini-rot">📝 Como preencher a sua nota fiscal · {quando('2027')}</span>
      <dl>
        <div className="rt-etq-servico"><dt>Valor do serviço (digite este valor no campo "Valor do serviço" da nota)<small>O ISS de {brl(c.iss)} já está dentro desse valor.</small></dt><dd>{brl(servico)}</dd></div>
        <div><dt>CBS {porcento(aliquotas.cbs)} (destacar na nota)</dt><dd>{brl(c.cbs)}</dd></div>
        <div><dt>IBS {porcento(aliquotas.ibs)} (destacar na nota)</dt><dd>{brl(c.ibs)}</dd></div>
        <div className="rt-etq-total"><dt>Total que o seu cliente vai pagar</dt><dd>{brl(c.total)}</dd></div>
      </dl>
      <div className="rt-etq-fica"><span>💰 O que fica para a sua empresa<small>É o que sobra depois de pagar o ISS, a CBS e o IBS.</small></span><strong>{brl(c.liquido)}</strong></div>
      <Copiar texto={texto} />
    </>
  );
}

export default function Etiqueta(props: Props) {
  return <div className={`rt-etiqueta${props.destaque ? ' rt-destaque' : ''}`}>{props.conta.ano === 2026 ? <DeHoje {...props} /> : <DaRegraNova {...props} />}</div>;
}
