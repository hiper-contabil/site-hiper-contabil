// Ficha de admissão em seis etapas: preenchimento (empresa), consulta (equipe) e prévia do modelo.
import { useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Aviso from '../Aviso';
import Selo from '../Selo';
import { Campo } from './campos';
import { ProvedorFicha, type ContextoFicha } from './contexto';
import Dependentes from './Dependentes';
import Impressao from './Impressao';
import Jornada from './Jornada';
import type { Evento, Registro } from './tipos';
import { useRascunho } from './useRascunho';
import type { Api } from '@/lib/api';
import { etapaDo, formatarCnpj, novoDependente, rotulos, secoes, situacoes, validarFicha, visivel, type Erros } from '@/lib/ficha/esquema';
import { dataHora } from '@/lib/formato';

/** Usado por quem mostra a ficha para salvar antes de sair dela. */
export interface ControleFicha { encerrar: () => Promise<boolean> }
interface Props {
  registro: Registro;
  /** Prévia do modelo em branco, sem salvar nem imprimir. */
  previa?: boolean;
  /** Com a API, a ficha pode ser editada; sem ela, é só consulta. */
  api?: Api;
  ref?: React.Ref<ControleFicha>;
}
const ULTIMA = secoes.length - 1;

function Historico({ eventos }: { eventos: Evento[] }) {
  return (
    <details className="historico"><summary>Histórico de envios e análises ({eventos.length})</summary>
      {eventos.map((h, i) => (
        <article key={i}><strong>{situacoes[h.status]}</strong> <small>{dataHora(h.at)} · {h.actor}</small>
          {h.reason && <p>{h.reason}</p>}
          {Object.entries(h.notes ?? {}).map(([k, v]) => <p key={k}>{rotulos[k] || k}: {v}</p>)}
        </article>
      ))}
    </details>
  );
}

export default function FichaAdmissao({ registro, previa = false, api, ref }: Props) {
  const r = useRascunho(registro, api), { registro: reg, dados, editavel } = r;
  const [etapa, setEtapa] = useState(0);
  const [erros, setErros] = useState<Erros>({});
  const [imprimindo, setImprimindo] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({ encerrar: r.encerrar }), []);

  const subir = () => caixa.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const ir = (n: number) => { flushSync(() => setEtapa(n)); subir(); };
  const mostrarErros = (e: Erros) => { setErros(e); setEtapa(Math.min(...Object.keys(e).map(etapaDo))); };

  const contexto: ContextoFicha = {
    dados, erros, editavel, notas: reg.notes ?? {},
    mudar(partes, resolvidos = []) {
      // mudar qualquer dado exige conferir de novo
      const novas = 'confirmed' in partes ? partes : { ...partes, confirmed: false };
      if (partes.hasDependents === 'Sim' && !dados.dependents.length) novas.dependents = [novoDependente()];
      r.mudar(novas);
      if (resolvidos.length) setErros(e => Object.fromEntries(Object.entries(e).filter(([k]) => !resolvidos.includes(k))));
    },
    conferir(campo) {
      if (!editavel) return;
      const erro = String(dados[campo] ?? '').trim() && validarFicha(dados)[campo];
      setErros(({ [campo]: _, ...outros }) => (erro ? { ...outros, [campo]: erro } : outros));
    },
  };

  async function enviar() {
    if (r.ocupado) return r.dizer('Aguarde o salvamento terminar e toque em enviar de novo.');
    const pendentes = validarFicha(dados);
    if (Object.keys(pendentes).length) {
      flushSync(() => mostrarErros(pendentes));
      r.dizer('Confira os campos sinalizados antes de enviar.', 'erro');
      return subir();
    }
    setErros({});
    if (!window.confirm('Enviar esta ficha para análise? A edição fica bloqueada até a equipe concluir ou pedir correções.')) return;
    const recusados = await r.enviar();
    if (!recusados) subir();
    else if (Object.keys(recusados).length) mostrarErros(recusados);
  }
  function imprimir() {
    flushSync(() => setImprimindo(true));
    window.print();
  }

  const secao = secoes[etapa], pendencias = Object.keys(erros);
  const salvo = previa ? '' : r.ocupado ? 'Salvando…' : r.sujo ? 'Alterações ainda não salvas' : reg.updated ? `Último salvamento: ${dataHora(reg.updated)}` : '';

  return (
    <div id="ficha" ref={caixa}><ProvedorFicha value={contexto}><div className="ficha">
      {reg.protocol && <div className="ficha-id"><strong>{reg.protocol}</strong><span>{String(dados.workerName || '') || 'Colaborador ainda não informado'}</span>{reg.employer && <small>{reg.employer.company} · {formatarCnpj(reg.employer.cnpj)}</small>}</div>}
      <div className="ficha-barra">{previa ? <Selo situacao="em_preenchimento">Prévia do modelo</Selo> : <Selo situacao={reg.status}>{situacoes[reg.status]}</Selo>}<span className="ficha-salvo" role="status">{salvo}</span></div>
      {reg.reason && <aside className="ficha-motivo"><h3>Correção necessária</h3><p>{reg.reason}</p>{editavel && <p>Corrija as informações indicadas e envie novamente. O histórico é preservado.</p>}</aside>}

      <nav className="ficha-etapas" aria-label="Etapas da ficha">{secoes.map((s, i) => (
        <button key={s.titulo} type="button" aria-current={i === etapa ? 'step' : undefined} className={pendencias.some(k => etapaDo(k) === i) ? 'com-erro' : undefined} onClick={() => ir(i)}><span>{i + 1}</span>{s.titulo}</button>
      ))}</nav>

      <section className="ficha-painel"><span className="eyebrow">Etapa {etapa + 1} de {secoes.length}</span><h2>{secao.titulo}</h2><p>{secao.descricao}</p>
        {editavel && <p className="nota">* Necessário para enviar. Você pode salvar sem completar tudo.</p>}
        {pendencias.length > 0 && <p className="aviso aviso-erro" role="alert">{pendencias.length === 1 ? 'Há 1 campo' : `Há ${pendencias.length} campos`} para conferir. As etapas com pendência estão marcadas.</p>}
        <div className="campos">{secao.campos.filter(c => visivel(c, dados)).map(c => <Campo key={c.key} campo={c} />)}</div>
        {etapa === 4 && <Dependentes />}
        {etapa === ULTIMA && <Jornada />}
      </section>

      <div className="ficha-acoes">
        {etapa > 0 && <button type="button" className="btn btn-contorno btn-peq" onClick={() => ir(etapa - 1)}>Anterior</button>}
        {editavel && <button type="button" className="btn btn-contorno btn-peq" onClick={r.salvarAgora}>Salvar rascunho</button>}
        {!previa && <button type="button" className="btn btn-contorno btn-peq" onClick={imprimir}>Imprimir / PDF</button>}
        {etapa < ULTIMA ? <button type="button" className="btn btn-wa btn-peq" onClick={() => ir(etapa + 1)}>Próxima etapa</button>
          : editavel && <button type="button" className="btn btn-wa btn-peq" onClick={enviar}>{reg.status === 'rejeitado' ? 'Reenviar para análise' : 'Enviar para análise'}</button>}
      </div>
      <Aviso {...r.mensagem} />
      {!!reg.history?.length && <Historico eventos={reg.history} />}
      {imprimindo && <Impressao registro={{ ...reg, data: dados }} />}
    </div></ProvedorFicha></div>
  );
}
