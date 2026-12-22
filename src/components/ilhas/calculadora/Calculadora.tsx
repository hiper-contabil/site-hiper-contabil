import { useEffect, useRef, useState } from 'react';
import PassoCliente from './PassoCliente';
import PassoInicio from './PassoInicio';
import PassoLivre from './PassoLivre';
import PassoPergunta from './PassoPergunta';
import PassoResultado from './PassoResultado';
import PassoValores from './PassoValores';
import Ico from '../Ico';
import { carregarPacote, VIGENTES_PADRAO } from '@/lib/calculadora/cadastro';
import { aliquotasDe, type Empresa, type Vigentes } from '@/lib/calculadora/empresa';
import type { ChavePergunta, Periodo } from '@/lib/calculadora/perguntas';
import { responder, type Resultado } from '@/lib/calculadora/respostas';
import { sair } from '@/lib/icones';
import { voltarAoInicioDe } from '@/lib/navegador';

const ETAPAS = ['Empresa', 'Sua dúvida', 'Valores', 'Resultado'];
// a etapa 1 tem três telas: a escolha, a identificação do cliente e a simulação livre
type Tela = 'inicio' | 'cliente' | 'livre' | 'pergunta' | 'valores' | 'resultado';
const ETAPA_DA_TELA: Record<Tela, number> = { inicio: 1, cliente: 1, livre: 1, pergunta: 2, valores: 3, resultado: 4 };

/** Calculadora da Reforma Tributária. As contas ficam em lib/calculadora; aqui, só o caminho entre as telas. */
export default function Calculadora() {
  const [tela, setTela] = useState<Tela>('inicio');
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [vigentes, setVigentes] = useState<Vigentes>(VIGENTES_PADRAO);
  const [pergunta, setPergunta] = useState<ChavePergunta>('ajuste');
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  // mudar a chave recria os formulários em branco
  const [visita, setVisita] = useState(0);
  const [simulacao, setSimulacao] = useState(0);
  const campoCnpj = useRef<HTMLInputElement>(null);
  const etapa = ETAPA_DA_TELA[tela];

  useEffect(() => { carregarPacote().catch(() => { /* tenta de novo ao consultar */ }); }, []);

  const primeira = useRef(true);
  useEffect(() => {
    if (primeira.current) { primeira.current = false; return; }
    voltarAoInicioDe('calculadora');
    if (tela === 'cliente') campoCnpj.current?.focus();
  }, [tela]);

  async function entrar(e: Empresa) {
    // a simulação sem identificação não depende do servidor: sem ele, usa as alíquotas padrão
    setVigentes(await carregarPacote().catch(() => VIGENTES_PADRAO));
    setEmpresa(e); setPeriodo(null); setResultado(null);
    setSimulacao(n => n + 1);
    setTela('pergunta');
  }
  /** Esquece a empresa e os valores e volta à escolha entre cliente e não cliente. */
  function sairDaEmpresa() {
    setEmpresa(null); setResultado(null);
    setVisita(n => n + 1);
    setTela('inicio');
  }
  const mudarEmpresa = () => setTela(empresa?.anonima ? 'livre' : 'cliente');

  return (
    <div className="sim rt" id="rt">
      <ol className="sim-etapas" aria-label="Etapas">{ETAPAS.map((t, i) => <li key={t} className={etapa === i + 1 ? 'ativa' : etapa > i + 1 ? 'feita' : ''}>{t}</li>)}</ol>
      <div className="rt-barra" id="rt-barra" hidden={etapa < 2}>
        <span id="rt-barra-quem">{empresa && (empresa.anonima ? 'Simulação sem identificação' : `Cliente Hiper: ${empresa.nome}`)}</span>
        <button className="rt-sair" type="button" id="rt-sair" onClick={sairDaEmpresa}><Ico d={sair} />Sair</button>
      </div>

      <PassoInicio oculto={tela !== 'inicio'} aoIdentificar={() => setTela('cliente')} aoSimular={() => setTela('livre')} />
      <PassoCliente key={`cliente-${visita}`} oculto={tela !== 'cliente'} campoCnpj={campoCnpj} aoVoltar={() => setTela('inicio')} aoEntrar={entrar} />
      <PassoLivre key={`livre-${visita}`} oculto={tela !== 'livre'} aoVoltar={() => setTela('inicio')} aoEntrar={entrar} />
      {empresa && (
        <>
          <PassoPergunta key={`pergunta-${simulacao}`} oculto={tela !== 'pergunta'} empresa={empresa} vigentes={vigentes} aoVoltar={mudarEmpresa}
            aoEscolher={p => { setPergunta(p); setPeriodo(null); setTela('valores'); }} />
          <PassoValores key={`valores-${simulacao}`} oculto={tela !== 'valores'} empresa={empresa} pergunta={pergunta} periodo={periodo} aoMudarPeriodo={setPeriodo}
            aoVoltar={() => setTela('pergunta')} aoCalcular={e => { setResultado(responder(e, empresa, aliquotasDe(empresa, vigentes))); setTela('resultado'); }} />
          {resultado && <PassoResultado oculto={tela !== 'resultado'} empresa={empresa} resultado={resultado}
            aoMudarValores={() => setTela('valores')} aoOutraPergunta={() => setTela('pergunta')} aoOutraEmpresa={mudarEmpresa} />}
        </>
      )}
    </div>
  );
}
