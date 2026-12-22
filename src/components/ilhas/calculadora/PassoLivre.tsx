import { useState } from 'react';
import Aviso, { type DadosAviso } from './Aviso';
import { CampoIss, Erro, Opcao } from './campos';
import Ico from '../Ico';
import { lerNumero } from '@/lib/calculadora/campos';
import { ATIVIDADES, PIS_COFINS, type Empresa } from '@/lib/calculadora/empresa';
import { setaDireita } from '@/lib/icones';

type Cartao = { valor: string; titulo: string; texto: string; selo?: string; alerta?: boolean };
const TRIBUTACOES: Cartao[] = [
  { valor: 'LP', titulo: 'Lucro Presumido', texto: 'PIS e COFINS de 3,65% (regime cumulativo).' },
  { valor: 'LR', titulo: 'Lucro Real não cumulativo', texto: 'PIS e COFINS de 9,25%.' },
  { valor: 'LRC', titulo: 'Lucro Real cumulativo', texto: 'PIS e COFINS de 3,65%.' },
  { valor: 'SN', titulo: 'Simples Nacional', texto: 'Tem regras próprias na reforma.', selo: 'Fora desta calculadora', alerta: true },
];
const ATIVIDADE: Cartao[] = [
  { valor: 'GERAL', titulo: 'Serviços em geral', texto: 'Demais serviços, sem redução prevista na lei.' },
  { valor: 'SAUDE', titulo: 'Saúde', texto: 'Serviços de saúde listados no Anexo III da LC 214/2025.' },
  { valor: 'EDUCACAO', titulo: 'Educação', texto: 'Serviços de ensino listados no Anexo II da LC 214/2025.' },
  { valor: 'PROFISSAO', titulo: 'Profissão regulamentada, com direito à redução', texto: 'Contador, advogado, engenheiro, arquiteto, administrador e as demais do art. 127 da LC 214/2025, cumprindo os requisitos da lei.' },
  { valor: 'PROFISSAO_SEM', titulo: 'Profissão regulamentada, sem direito à redução', texto: 'Mesmas profissões, quando a empresa não cumpre os requisitos do art. 127 da LC 214/2025.' },
  { valor: 'LOCACAO', titulo: 'Locação de imóveis', texto: 'Aluguel, cessão onerosa e arrendamento de imóveis.' },
  { valor: 'HOTELARIA', titulo: 'Hotelaria', texto: 'Hotéis, pousadas e similares, no regime específico da LC 214/2025.' },
  { valor: 'VENDA', titulo: 'Venda de imóveis', texto: 'Tem regras próprias, com redutores na base de cálculo.', selo: 'Análise com a Hiper', alerta: true },
];
const seloReducao = (valor: string) => { const r = ATIVIDADES[valor]?.reducao; return r ? `Redução de ${r}%` : 'Sem redução'; };

const AVISO_SIMPLES: DadosAviso = {
  titulo: 'O Simples Nacional tem regras próprias',
  texto: 'Empresas do Simples Nacional têm regras próprias na Reforma Tributária e não usam esta calculadora, feita para o Lucro Presumido e o Lucro Real. Fale com a Hiper para uma análise do seu caso.',
  mensagem: 'Olá! Minha empresa é do Simples Nacional e quero entender como a Reforma Tributária afeta o meu preço.',
};
const AVISO_VENDA: DadosAviso = {
  titulo: 'A venda de imóveis precisa de uma análise própria',
  texto: 'Na venda de imóveis, a CBS e o IBS têm redução de 50% e redutores na base de cálculo (redutor de ajuste e redutor social), que dependem do valor de aquisição e de cada imóvel. Fale com a Hiper para uma análise do seu caso.',
  mensagem: 'Olá! Minha empresa vende imóveis e quero entender como a Reforma Tributária afeta as minhas operações.',
};

interface Props { oculto: boolean; aoVoltar: () => void; aoEntrar: (e: Empresa) => void }

export default function PassoLivre({ oculto, aoVoltar, aoEntrar }: Props) {
  const [tributacao, setTributacao] = useState('');
  const [atividade, setAtividade] = useState('');
  const [iss, setIss] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState<DadosAviso | null>(null);
  const limpar = () => { setErro(''); setAviso(null); };

  function escolherAtividade(valor: string) {
    limpar(); setAtividade(valor);
    if (valor === 'LOCACAO' && !iss) setIss('0,00');
  }

  function continuar(e: React.SubmitEvent) {
    e.preventDefault();
    limpar();
    const aliquota = lerNumero(iss);
    if (!tributacao) return setErro('Escolha a forma de tributação da empresa.');
    if (tributacao === 'SN') return setAviso(AVISO_SIMPLES);
    if (!atividade) return setErro('Escolha a atividade principal da empresa.');
    if (atividade === 'VENDA') return setAviso(AVISO_VENDA);
    if (aliquota === null || !(aliquota >= 0 && aliquota <= 5)) return setErro('Informe a alíquota de ISS entre 0% e 5%, por exemplo 2,00. Se a empresa não paga ISS, informe 0.');
    aoEntrar({ anonima: true, nome: 'Simulação sem identificação', tributacao: tributacao === 'LP' ? 'LP' : 'LR', pc: PIS_COFINS[tributacao], iss: aliquota, atividade, grupo: ATIVIDADES[atividade] });
  }

  return (
    <form className="sim-passo" id="rt-1l" hidden={oculto} noValidate onSubmit={continuar}>
      <div className="rt-periodo"><span className="mini-rot">Simulação sem identificação</span><strong>Conte como é a sua empresa</strong><small>Usamos estas respostas no lugar do cadastro da Hiper. Nada é enviado.</small></div>
      <fieldset className="rt-caminhos rt-opcoes"><legend>Forma de tributação</legend>
        {TRIBUTACOES.map(t => <Opcao key={t.valor} {...t} id={`rt-trib-${t.valor.toLowerCase()}`} nome="rt-trib" marcado={tributacao === t.valor} aoMarcar={() => { limpar(); setTributacao(t.valor); }} />)}
      </fieldset>
      <fieldset className="rt-caminhos rt-opcoes"><legend>Atividade principal</legend>
        {ATIVIDADE.map(a => <Opcao key={a.valor} {...a} selo={a.selo ?? seloReducao(a.valor)} id={`rt-ativ-${a.valor.toLowerCase()}`} nome="rt-ativ" marcado={atividade === a.valor} aoMarcar={() => escolherAtividade(a.valor)} />)}
      </fieldset>
      <label htmlFor="rt-livre-iss"><span>Alíquota de ISS (%)</span><CampoIss id="rt-livre-iss" valor={iss} aoMudar={v => { setIss(v); setErro(''); }} /><small id="rt-livre-iss-ajuda">{atividade === 'LOCACAO'
        ? 'O aluguel de imóveis não paga ISS: deixe 0,00. Se a empresa também emite nota de serviço com ISS, clique no campo e digite a alíquota.'
        : 'A alíquota que aparece nas suas notas fiscais de serviço, entre 0% e 5%. Exemplo: 2 ou 2,5.'}</small></label>
      <div className="acoes"><button className="btn btn-contorno" type="button" onClick={() => { setAviso(null); aoVoltar(); }}>Voltar</button><button className="btn btn-wa" type="submit">Continuar <Ico d={setaDireita} /></button></div>
      <Erro id="rt-erro-1l" texto={erro} />
      <Aviso id="rt-aviso-l" aviso={aviso} />
    </form>
  );
}
