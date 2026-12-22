import { useState } from 'react';
import { CampoIss, CampoMoeda, Erro, Opcao } from './campos';
import Ico from '../Ico';
import { lerNumero } from '@/lib/calculadora/campos';
import type { Empresa } from '@/lib/calculadora/empresa';
import { pedeFaturamento, perguntaDe, type ChavePergunta, type Periodo } from '@/lib/calculadora/perguntas';
import type { Entrada } from '@/lib/calculadora/respostas';
import { decimal } from '@/lib/formato';
import { porcentagemRisco } from '@/lib/icones';

const PERIODOS: { valor: Periodo; titulo: string; texto: string }[] = [
  { valor: '2026', titulo: 'Até 31/12/2026', texto: 'Regra de hoje: PIS, COFINS e ISS.' },
  { valor: '2027', titulo: 'A partir de 01/01/2027', texto: 'Regra nova: CBS, IBS e ISS.' },
];

/** ISS que já vem preenchido e a explicação que aparece embaixo dele. */
function issInicial(e: Empresa) {
  if (e.anonima) return { valor: decimal(e.iss), ajuda: 'Alíquota que você informou. Para mudar, clique no campo e digite a nova.' };
  if (e.iss) return { valor: decimal(e.iss), ajuda: 'Alíquota que aparece nas suas notas fiscais de serviço. Para mudar, clique no campo e digite a nova.' };
  if (e.atividade === 'LOCACAO') return { valor: '0,00', ajuda: 'O aluguel de imóveis não paga ISS: deixe 0,00. Se a empresa também emite nota com ISS, clique no campo e digite a alíquota.' };
  return { valor: '', ajuda: 'Não encontramos notas recentes com ISS. Informe a alíquota do seu município, por exemplo 2 ou 2,5.' };
}

interface Props {
  oculto: boolean; empresa: Empresa; pergunta: ChavePergunta;
  periodo: Periodo | null; aoMudarPeriodo: (p: Periodo) => void;
  aoVoltar: () => void; aoCalcular: (e: Entrada) => void;
}

export default function PassoValores({ oculto, empresa, pergunta, periodo, aoMudarPeriodo, aoVoltar, aoCalcular }: Props) {
  const inicial = issInicial(empresa);
  const [valor, setValor] = useState('');
  const [iss, setIss] = useState(inicial.valor);
  const [reajuste, setReajuste] = useState('');
  const [faturamento, setFaturamento] = useState('');
  const [erro, setErro] = useState('');
  const { titulo, pedePeriodo, campo } = perguntaDe(pergunta), { rotulo, ajuda } = campo(periodo);

  function calcular(e: React.SubmitEvent) {
    e.preventDefault();
    const v = lerNumero(valor), i = lerNumero(iss), f = lerNumero(faturamento), r = lerNumero(reajuste);
    if (pedePeriodo && !periodo) return setErro('Escolha o período: até 31/12/2026 ou a partir de 01/01/2027.');
    if (!v || !(v > 0) || v > 1e10) return setErro('Informe um valor válido, por exemplo 10.000,00.');
    if (i === null || !(i >= 0 && i <= 5)) return setErro('Informe a alíquota de ISS entre 0% e 5%, por exemplo 2,00.');
    if (f !== null && !(f >= 0)) return setErro('Informe o faturamento mensal em reais ou deixe em branco.');
    if (pergunta === 'repasse' && (r === null || !(r >= 0 && r <= 100))) return setErro('Informe o reajuste que pretende dar, entre 0% e 100%, por exemplo 3 ou 2,5.');
    setErro('');
    aoCalcular({ pergunta, periodo, valor: v, iss: i, faturamento: f, reajuste: r });
  }

  return (
    <form className="sim-passo" id="rt-3" hidden={oculto} noValidate onSubmit={calcular}>
      <div className="rt-periodo"><span className="mini-rot">Sua dúvida</span><strong id="rt-pergunta">{titulo}</strong></div>
      <fieldset className="rt-caminhos rt-periodos" id="rt-periodos" hidden={!pedePeriodo}><legend>Para qual período?</legend>
        {PERIODOS.map(p => <Opcao key={p.valor} {...p} id={`rt-c-${p.valor}`} nome="rt-periodo" marcado={periodo === p.valor} aoMarcar={() => { setErro(''); aoMudarPeriodo(p.valor); }} />)}
      </fieldset>
      <label htmlFor="rt-valor"><span id="rt-valor-rot">{rotulo}</span><CampoMoeda id="rt-valor" maxLength={18} placeholder="Ex.: 10.000,00" required valor={valor} aoMudar={setValor} /><small id="rt-valor-ajuda">{ajuda}</small></label>
      <label htmlFor="rt-iss"><span>Alíquota de ISS (%)</span><CampoIss id="rt-iss" required valor={iss} aoMudar={setIss} /><small id="rt-iss-ajuda">{inicial.ajuda}</small></label>
      <label htmlFor="rt-reaj" id="rt-reaj-campo" hidden={pergunta !== 'repasse'}><span>Reajuste que você pretende dar em 2027 (%)</span><input id="rt-reaj" inputMode="decimal" maxLength={6} placeholder="Ex.: 3" autoComplete="off" value={reajuste} onChange={e => setReajuste(e.target.value)} /><small>Por exemplo 3 ou 2,5. Se não pretende reajustar, informe 0.</small></label>
      <label htmlFor="rt-fat" id="rt-fat-campo" hidden={!pedeFaturamento(pergunta)}><span>Quanto você fatura por mês? (R$) <span className="opc">· opcional</span></span><CampoMoeda id="rt-fat" maxLength={18} placeholder="Ex.: 100.000,00" valor={faturamento} aoMudar={setFaturamento} /><small>Para mostrar a diferença por mês e por ano.</small></label>
      <div className="acoes"><button className="btn btn-contorno" type="button" onClick={aoVoltar}>Voltar</button><button className="btn btn-wa" type="submit"><Ico d={porcentagemRisco} />Calcular</button></div>
      <Erro id="rt-erro-3" texto={erro} />
    </form>
  );
}
