import { useEffect, useState } from 'react';
import Aviso, { type Mensagem } from '../Aviso';
import Selo from '../Selo';
import { mensagemDe, type Api } from '@/lib/api';
import { situacoes, type Situacao } from '@/lib/ficha/esquema';
import { dataHora, semAcento } from '@/lib/formato';

interface Item { id: string; protocol: string; worker: string; status: Situacao; updated: string; reason?: string }
const GRUPOS: { chave: string; rotulo: string; situacoes: Situacao[] }[] = [
  { chave: 'em_preenchimento', rotulo: 'Em preenchimento', situacoes: ['em_preenchimento'] },
  { chave: 'aguardando', rotulo: 'Enviadas / em análise', situacoes: ['enviado', 'em_analise'] },
  { chave: 'rejeitado', rotulo: 'Precisam de correção', situacoes: ['rejeitado'] },
  { chave: 'concluido', rotulo: 'Concluídas', situacoes: ['concluido'] },
];
const ACAO: Partial<Record<Situacao, string>> = { em_preenchimento: 'Continuar', rejeitado: 'Corrigir' };

const Linha = ({ ficha: x, aoAbrir }: { ficha: Item; aoAbrir: () => void }) => (
  <button type="button" className="linha" onClick={aoAbrir}>
    <span><strong>{x.worker || 'Colaborador não informado'}</strong><small>{x.protocol} · {dataHora(x.updated)}</small>{x.reason && <small className="motivo">{x.reason}</small>}</span>
    <Selo situacao={x.status}>{situacoes[x.status]}</Selo><span className="link-acao">{ACAO[x.status] ?? 'Consultar'}</span>
  </button>
);

export default function ListaFichas({ api, inicial, aoAbrir }: { api: Api; inicial?: string; aoAbrir: (id: string) => void }) {
  const [itens, setItens] = useState<Item[] | null>(null);
  const [mensagem, setMensagem] = useState<Mensagem>({ texto: inicial ?? '', tipo: 'erro' });
  const [grupo, setGrupo] = useState('');
  const [busca, setBusca] = useState('');
  const [criando, setCriando] = useState(false);
  const falhou = (x: unknown) => setMensagem({ texto: mensagemDe(x), tipo: 'erro' });
  useEffect(() => { api<{ itens: Item[] }>('fichas').then(r => setItens(r.itens), falhou); }, []);

  if (!itens) return mensagem.texto ? <Aviso {...mensagem} /> : <p className="nota" role="status">Carregando…</p>;

  const doGrupo = (chave: string) => itens.filter(x => GRUPOS.find(g => g.chave === chave)!.situacoes.includes(x.status));
  const lista = (grupo ? doGrupo(grupo) : itens).filter(x => semAcento(`${x.protocol} ${x.worker} ${x.reason}`).includes(semAcento(busca)));
  async function criar() {
    setCriando(true);
    try { aoAbrir((await api<{ id: string }>('fichas', { metodo: 'POST' })).id); } catch (x) { setCriando(false); falhou(x); }
  }

  return (
    <>
      <Aviso id="lista-msg" {...mensagem} />
      <div className="faixa-ficha"><span><strong>Nova ficha de admissão</strong><br />Inicie uma ficha para cada colaborador.</span><span></span><button type="button" className="btn btn-wa btn-peq" disabled={criando} onClick={criar}>Nova ficha</button></div>
      <div className="contadores">{GRUPOS.map(g => <button key={g.chave} type="button" aria-pressed={grupo === g.chave} onClick={() => setGrupo(grupo === g.chave ? '' : g.chave)}><strong>{doGrupo(g.chave).length}</strong><span>{g.rotulo}</span></button>)}</div>
      <div className="busca"><label className="sr-only" htmlFor="busca-ficha">Buscar ficha</label><input id="busca-ficha" type="search" placeholder="Buscar por protocolo, colaborador ou motivo" value={busca} onChange={e => setBusca(e.target.value)} /></div>
      <div id="fichas">{lista.length
        ? <div className="tabela">{lista.map(x => <Linha key={x.id} ficha={x} aoAbrir={() => aoAbrir(x.id)} />)}</div>
        : <p className="nota">{itens.length ? 'Nenhuma ficha encontrada com esse filtro.' : 'Você ainda não tem fichas. Comece por “Nova ficha”.'}</p>}</div>
    </>
  );
}
