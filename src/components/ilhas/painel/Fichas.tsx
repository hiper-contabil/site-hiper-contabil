import { useState } from 'react';
import { Carregando } from './campos';
import { useCarregar, usePainel } from './contexto';
import DecisaoFicha, { type Decisao } from './Decisao';
import FichaAdmissao from '../ficha/FichaAdmissao';
import type { Registro } from '../ficha/tipos';
import Selo from '../Selo';
import { mensagemDe, type Api } from '@/lib/api';
import { formatarCnpj, situacoes, type Situacao } from '@/lib/ficha/esquema';
import { dataHora, semAcento } from '@/lib/formato';

interface Item { id: string; protocol: string; cnpj: string; company: string; worker: string; status: Situacao; updated: string; reason?: string }
const SITUACOES: [Situacao, string][] = [['enviado', 'Recebidas'], ['em_analise', 'Em análise'], ['rejeitado', 'Correções pedidas'], ['concluido', 'Concluídas']];
const buscar = async (api: Api) => (await api<{ itens: Item[] }>('painel/fichas')).itens;

export default function Fichas() {
  const { api, avisar, sujar, largar } = usePainel();
  const { dados: itens, setDados: setItens, falhou } = useCarregar(buscar);
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState<Situacao | ''>('');
  const [empresa, setEmpresa] = useState('');
  const [aberta, setAberta] = useState<Registro | null>(null);
  if (!itens) return <Carregando falhou={falhou} />;

  async function abrir(id: string) {
    try { setAberta(await api<Registro>(`painel/fichas/${id}`)); avisar(''); } catch (x) { avisar(mensagemDe(x), 'erro'); }
  }
  async function decidir(r: Registro, d: Decisao) {
    try {
      const nova = await api<Registro>(`painel/fichas/${r.id}`, { metodo: 'POST', dados: { revision: r.revision, ...d } });
      sujar(false);
      setItens(await buscar(api));
      await abrir(nova.id);
      avisar('Situação atualizada. A empresa verá o resultado no portal.', 'ok');
    } catch (x) { avisar(mensagemDe(x), 'erro'); }
  }

  if (aberta) {
    const { name, phone, email } = aberta.employer!, chave = `${aberta.id}-${aberta.revision}-${aberta.status}`;
    return (
      <>
        <p><button type="button" className="link-acao" onClick={() => { if (largar()) { sujar(false); setAberta(null); } }}>← Voltar às fichas</button></p>
        <p className="nota">Contato: {name} · {phone} · {email}</p>
        <FichaAdmissao key={chave} registro={aberta} />
        <div id="decisao"><DecisaoFicha key={chave} registro={aberta} aoDecidir={d => decidir(aberta, d)} /></div>
      </>
    );
  }

  const empresas = new Map(itens.map(x => [x.cnpj, x.company]));
  const lista = itens.filter(x => (!situacao || x.status === situacao) && (!empresa || x.cnpj === empresa) &&
    semAcento(`${x.protocol} ${x.cnpj} ${formatarCnpj(x.cnpj)} ${x.company} ${x.worker} ${x.reason}`).includes(semAcento(busca)));
  return (
    <>
      <h1>Fichas de admissão</h1>
      <div className="contadores">{SITUACOES.map(([k, rotulo]) => <button key={k} type="button" aria-pressed={situacao === k} onClick={() => setSituacao(situacao === k ? '' : k)}><strong>{itens.filter(x => x.status === k).length}</strong><span>{rotulo}</span></button>)}</div>
      <div className="busca">
        <label className="sr-only" htmlFor="busca-f">Buscar ficha</label><input id="busca-f" type="search" value={busca} placeholder="Protocolo, CNPJ, empresa ou colaborador" onChange={e => setBusca(e.target.value)} />
        <label className="sr-only" htmlFor="emp-f">Empresa</label><select id="emp-f" value={empresa} onChange={e => setEmpresa(e.target.value)}><option value="">Todas as empresas</option>{[...empresas].map(([cnpj, nome]) => <option key={cnpj} value={cnpj}>{nome}</option>)}</select>
      </div>
      <div id="lista-f">{lista.length ? <div className="tabela">{lista.map(x => (
        <button type="button" className="linha" key={x.id} onClick={() => abrir(x.id)}>
          <span><strong>{x.worker || 'Sem nome'}</strong><small>{x.protocol} · {x.company} · {formatarCnpj(x.cnpj)}</small><small>{dataHora(x.updated)}</small>{x.reason && <small className="motivo">{x.reason}</small>}</span>
          <Selo situacao={x.status}>{situacoes[x.status]}</Selo><span className="link-acao">Abrir</span>
        </button>
      ))}</div> : <p className="nota">Nenhuma ficha encontrada.</p>}</div>
    </>
  );
}
