import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Etiqueta from './Etiqueta';
import Ico from '../Ico';
import { externo, linkWhatsApp } from '@/data/contato';
import { descreverRamo, naoCumulativo, TRIBUTACOES, type Empresa } from '@/lib/calculadora/empresa';
import { perguntaDe } from '@/lib/calculadora/perguntas';
import type { Resultado } from '@/lib/calculadora/respostas';
import { decimal, porcento, reaisComCentavos as brl } from '@/lib/formato';
import { balao, imprimir } from '@/lib/icones';

interface Props { oculto: boolean; empresa: Empresa; resultado: Resultado; aoMudarValores: () => void; aoOutraPergunta: () => void; aoOutraEmpresa: () => void }

export default function PassoResultado({ oculto, empresa, resultado: r, aoMudarValores, aoOutraPergunta, aoOutraEmpresa }: Props) {
  const { hoje, nova, aliquotas, entrada } = r;
  const detalhe = useRef<HTMLDetailsElement>(null);
  const [geradoEm, setGeradoEm] = useState('');

  // Impressão (botão, Ctrl+P ou menu do navegador): põe a data e abre o cálculo completo no papel.
  // O cabeçalho impresso nunca mostra o CNPJ nem o código do cliente.
  useEffect(() => {
    if (oculto) return;
    let estavaAberto = false;
    const antes = () => {
      const agora = new Date();
      flushSync(() => setGeradoEm(`${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`));
      if (detalhe.current) { estavaAberto = detalhe.current.open; detalhe.current.open = true; }
    };
    const depois = () => { if (detalhe.current) detalhe.current.open = estavaAberto; };
    window.addEventListener('beforeprint', antes);
    window.addEventListener('afterprint', depois);
    return () => { window.removeEventListener('beforeprint', antes); window.removeEventListener('afterprint', depois); };
  }, [oculto]);

  const cabecalho = [
    ['Gerado em', geradoEm],
    [empresa.anonima ? 'Simulação' : 'Empresa', empresa.anonima ? 'Sem identificação' : empresa.nome],
    ['Tributação', `${TRIBUTACOES[empresa.tributacao]} ${naoCumulativo(empresa) ? '(não cumulativo)' : '(cumulativo)'}`],
    ['Ramo de atividade', descreverRamo(empresa)],
    ['PIS + COFINS até 2026', porcento(aliquotas.pc)],
    ['ISS', `${decimal(entrada.iss)}%`],
    ['CBS a partir de 2027', porcento(aliquotas.cbs)],
    ['IBS a partir de 2027', porcento(aliquotas.ibs)],
  ];
  const linhas: [string, string, string][] = [
    [`(−) PIS + COFINS (${porcento(aliquotas.pc)})`, brl(hoje.pc), '—'],
    [`(−) CBS (${porcento(aliquotas.cbs)})`, '—', brl(nova.cbs)],
    [`(−) IBS (${porcento(aliquotas.ibs)})`, '—', brl(nova.ibs)],
    [`(−) ISS (${porcento(entrada.iss)})`, brl(hoje.iss), brl(nova.iss)],
  ];

  return (
    <div className="sim-passo" id="rt-4" hidden={oculto}>
      <div className="rt-print-cab" aria-hidden="true">
        <div className="rt-print-topo"><img alt="Hiper Contábil" src="/assets/img/logo-hiper.png" /><div><strong>Calculadora da Reforma Tributária</strong><span>Resultado da simulação</span></div></div>
        <dl className="rt-print-dados">{cabecalho.map(([nome, valor]) => <div key={nome}><dt>{nome}:</dt><dd>{valor}</dd></div>)}</dl>
      </div>
      <div className="rt-periodo"><span className="mini-rot">Sua pergunta</span><strong id="rt-r-pergunta">{perguntaDe(entrada.pergunta).titulo}</strong><small id="rt-r-informado">{r.informado}</small></div>
      <span className="mini-rot" id="rt-r-rot">{r.rotulo}</span>
      <div className="sim-valor" id="rt-r-valor">{r.destaque}</div>
      <p className="sim-sub" id="rt-r-sub">{r.explicacao}</p>
      <p className="rt-ano" id="rt-r-ano" hidden={!r.emUmAno}>{r.emUmAno}</p>

      <div className="rt-etiquetas" id="rt-etiquetas"><Etiqueta conta={r.principal} aliquotas={aliquotas} iss={entrada.iss} destaque /></div>

      <div className="rt-comparar" id="rt-comparar">
        <span className="mini-rot" id="rt-cmp-rot">{r.comparacao.rotulo}</span>
        <p id="rt-cmp-texto">{r.comparacao.texto}</p>
        <div className="rt-etiquetas" id="rt-cmp-etq"><Etiqueta conta={r.outra} aliquotas={aliquotas} iss={entrada.iss} /></div>
      </div>

      <details className="rt-detalhe" ref={detalhe}><summary>Ver o cálculo completo</summary>
        <div className="rt-tabela-wrap">
          <table className="rt-tabela">
            <thead><tr><th scope="col"></th><th scope="col">Até 31/12/2026</th><th scope="col">A partir de 01/01/2027</th></tr></thead>
            <tbody>
              <tr className="rt-total"><th scope="row">Total cobrado do cliente (com impostos)</th><td>{brl(hoje.total)}</td><td>{brl(nova.total)}</td></tr>
              {linhas.map(([nome, a, b]) => <tr key={nome}><th scope="row">{nome}</th><td>{a}</td><td>{b}</td></tr>)}
              <tr className="rt-liquido"><th scope="row">(=) Fica para a sua empresa</th><td>{brl(hoje.liquido)}</td><td>{brl(nova.liquido)}</td></tr>
            </tbody>
          </table>
        </div>
      </details>

      <p className="nota" id="rt-r-nota">{r.nota}</p>
      <div className="rt-imprimir">
        <button className="btn btn-contorno" type="button" id="rt-imprimir" onClick={() => window.print()}><Ico d={imprimir} />Imprimir ou salvar em PDF</button>
        <small>Para gerar o PDF, escolha "Salvar como PDF" no lugar da impressora.</small>
      </div>
      <p className="rt-print-rodape" aria-hidden="true">Hiper Contábil · hipercontabil.com.br · (27) 3223-5977</p>
      <a className="btn btn-wa" id="rt-r-wa" {...externo} href={linkWhatsApp(r.mensagem)}><Ico d={balao} />Falar com a Hiper sobre o resultado</a>
      <div className="acoes">
        <button className="link-seta sim-refazer" type="button" onClick={aoMudarValores}>Mudar valores</button>
        <button className="link-seta sim-refazer" type="button" onClick={aoOutraPergunta}>Fazer outra pergunta</button>
        <button className="link-seta sim-refazer" type="button" id="rt-r-outro" onClick={aoOutraEmpresa}>{empresa.anonima ? 'Mudar os dados da simulação' : 'Consultar outro CNPJ'}</button>
      </div>
    </div>
  );
}
