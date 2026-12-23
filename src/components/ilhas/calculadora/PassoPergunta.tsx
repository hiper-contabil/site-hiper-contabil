import { useState } from 'react';
import { Erro, Opcao } from './campos';
import Ico from '../Ico';
import { aliquotasDe, descreverRamo, naoCumulativo, TRIBUTACOES, type Empresa, type Vigentes } from '@/lib/calculadora/empresa';
import { PERGUNTAS, type ChavePergunta } from '@/lib/calculadora/perguntas';
import { porcento } from '@/lib/formato';
import { setaDireita } from '@/lib/icones';

interface Props { oculto: boolean; empresa: Empresa; vigentes: Vigentes; aoVoltar: () => void; aoEscolher: (p: ChavePergunta) => void }

export default function PassoPergunta({ oculto, empresa, vigentes, aoVoltar, aoEscolher }: Props) {
  const [pergunta, setPergunta] = useState<ChavePergunta | null>(null);
  const [erro, setErro] = useState('');
  const { pc, cbs, ibs } = aliquotasDe(empresa, vigentes);
  const comReducao = (efetiva: number, cheia: number) => porcento(efetiva) + (empresa.grupo.reducao ? ` (${porcento(cheia)} com redução)` : '');

  function continuar(e: React.SubmitEvent) {
    e.preventDefault();
    if (!pergunta) return setErro('Escolha o que você quer descobrir.');
    aoEscolher(pergunta);
  }

  return (
    <form className="sim-passo" id="rt-2" hidden={oculto} noValidate onSubmit={continuar}>
      <div className="rt-empresa">
        <span className="mini-rot">{empresa.anonima ? 'Dados informados por você' : 'Empresa'}</span>
        <strong id="rt-razao">{empresa.nome}</strong>
        <dl>
          <div><dt>Tributação</dt><dd id="rt-trib">{TRIBUTACOES[empresa.tributacao]}</dd></div>
          <div><dt>Ramo de atividade</dt><dd id="rt-ramo">{descreverRamo(empresa)}</dd></div>
          <div><dt>PIS + COFINS até 2026</dt><dd id="rt-pc">{porcento(pc)} {naoCumulativo(empresa) ? '(não cumulativo)' : '(cumulativo)'}</dd></div>
          <div><dt>CBS a partir de 2027</dt><dd id="rt-cbs">{comReducao(cbs, vigentes.cbs)}</dd></div>
          <div><dt>IBS a partir de 2027</dt><dd id="rt-ibs">{comReducao(ibs, vigentes.ibs)}</dd></div>
        </dl>
      </div>
      <fieldset className="rt-caminhos"><legend>O que você quer descobrir?</legend>
        {PERGUNTAS.map(p => <Opcao key={p.chave} id={`rt-q-${p.chave}`} nome="rt-pergunta" valor={p.chave} titulo={p.titulo} texto={p.explicacao} marcado={pergunta === p.chave} aoMarcar={() => { setPergunta(p.chave); setErro(''); }} />)}
      </fieldset>
      <div className="acoes"><button className="btn btn-contorno" type="button" onClick={aoVoltar}>Voltar</button><button className="btn btn-wa" type="submit">Continuar <Ico d={setaDireita} /></button></div>
      <Erro id="rt-erro-2" texto={erro} />
    </form>
  );
}
