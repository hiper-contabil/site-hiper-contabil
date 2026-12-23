import { useEffect, useRef, useState } from 'react';
import { Caixa, Carregando, hoje, Selecao, Texto } from './campos';
import { useCarregar, usePainel } from './contexto';
import CampoTexto from '../CampoTexto';
import Selo from '../Selo';
import { camposDe, mensagemDe, type Api } from '@/lib/api';
import { dataBR, dataHora, semAcento } from '@/lib/formato';

interface Video { id: string; title: string; description: string; url: string; date: string; status: 'publicado' | 'oculto'; featured: 0 | 1 | boolean }
interface Sincronizacao { configurado: boolean; erro?: string; ultimoSucesso?: string; importados: number; capasNovas?: number; capasPendentes?: number }

const POR_VEZ = 30;
const FILTROS: [string, string, (v: Video) => boolean][] = [
  ['', 'Todos', () => true],
  ['destaque', 'Em destaque', v => !!v.featured && v.status === 'publicado'],
  ['publicado', 'No site', v => v.status === 'publicado'],
  ['oculto', 'Ocultos', v => v.status === 'oculto'],
];
const buscar = async (api: Api) => (await api<{ itens: Video[] }>('painel/videos')).itens;

function descrever(s: Sincronizacao) {
  if (!s.configurado) return 'Instagram não conectado. Os vídeos já cadastrados continuam no site.';
  if (s.erro) return s.erro;
  if (!s.ultimoSucesso) return 'Conectado. Ainda não sincronizou.';
  return `Última sincronização: ${dataHora(s.ultimoSucesso)} · ${s.importados} vídeo(s) novo(s)${s.capasNovas ? ` · ${s.capasNovas} capa(s) salva(s)` : ''}.` +
    (s.capasPendentes ? ` Faltam ${s.capasPendentes} capa(s); elas vêm nas próximas sincronizações.` : '');
}

function Formulario({ video: v, aoSalvar, aoFechar }: { video: Video | null; aoSalvar: (d: Partial<Video>) => void; aoFechar: () => void }) {
  const { sujar } = usePainel(), caixa = useRef<HTMLFormElement>(null);
  useEffect(() => { caixa.current?.scrollIntoView({ block: 'center' }); }, []);
  function salvar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { featured, ...d } = camposDe(e.currentTarget);
    aoSalvar({ ...d, featured: !!featured });
  }
  return (
    <form className="form" ref={caixa} onInput={() => sujar()} onSubmit={salvar}>
      {!v && <CampoTexto nome="url" rotulo="Link do Reel ou publicação" type="url" required maxLength={300} placeholder="https://www.instagram.com/reel/…" />}
      <CampoTexto nome="title" rotulo="Título" defaultValue={v?.title} required maxLength={250} />
      <Texto nome="description" rotulo="Resumo" rows={3} maxLength={2000} inicial={v?.description} />
      <div className="linha2"><CampoTexto nome="date" rotulo="Data" type="date" defaultValue={v?.date ?? hoje()} /><Selecao nome="status" rotulo="Situação" opcoes={[['publicado', 'No site'], ['oculto', 'Oculto']]} inicial={v?.status ?? 'publicado'} /></div>
      <Caixa nome="featured" rotulo="Destacar na página inicial" inicial={v ? !!v.featured : true} />
      <div className="acoes"><button className="btn btn-wa btn-peq">Salvar</button><button type="button" className="btn btn-contorno btn-peq" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export default function Videos() {
  const { api, avisar, sujar, largar } = usePainel();
  const { dados: itens, setDados: setItens, falhou } = useCarregar(buscar);
  const [estado, setEstado] = useState('');
  const [sincronizando, setSincronizando] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('');
  const [limite, setLimite] = useState(POR_VEZ);
  const [editando, setEditando] = useState<Video | 'novo' | null>(null);
  const [gravando, setGravando] = useState('');
  useEffect(() => { api<Sincronizacao>('painel/instagram').then(s => setEstado(descrever(s)), x => avisar(mensagemDe(x), 'erro')); }, []);
  if (!itens) return <Carregando falhou={falhou} />;

  const recarregar = async () => setItens(await buscar(api));
  const abrir = (v: Video | 'novo' | null) => { if (largar()) { sujar(false); setEditando(v); } };
  async function sincronizar() {
    setSincronizando(true); setEstado('Sincronizando…');
    try { setEstado(descrever(await api<Sincronizacao>('painel/instagram/sincronizar', { metodo: 'POST' }))); await recarregar(); } catch (x) { setEstado(mensagemDe(x)); }
    setSincronizando(false);
  }
  /** Cria (sem vídeo) ou altera um vídeo. */
  async function gravar(v: Video | null, mudancas: Partial<Video>) {
    if (v) setGravando(v.id);
    try {
      if (v) await api(`painel/videos/${encodeURIComponent(v.id)}`, { metodo: 'PUT', dados: { ...v, ...mudancas } });
      else await api('painel/videos', { metodo: 'POST', dados: mudancas });
      await recarregar();
      avisar(v ? 'Alteração salva.' : 'Vídeo adicionado.', 'ok');
      return true;
    } catch (x) { avisar(mensagemDe(x), 'erro'); return false; } finally { setGravando(''); }
  }

  const doFiltro = FILTROS.find(f => f[0] === filtro)![2];
  const lista = itens.filter(v => semAcento(v.title).includes(semAcento(busca)) && doFiltro(v));
  return (
    <>
      <h1>Vídeos do Instagram</h1>
      <div className="faixa-ficha"><span><strong>Sincronização</strong><br /><span id="ig-estado">{estado}</span></span><span></span>
        <button type="button" className="btn btn-contorno btn-peq" disabled={sincronizando} onClick={sincronizar}>Sincronizar agora</button>
        <button type="button" className="btn btn-wa btn-peq" onClick={() => abrir('novo')}>Adicionar vídeo</button></div>
      <p className="nota">Destaque: os 6 mais recentes em destaque aparecem na página inicial. Oculto: sai do site e a sincronização não o traz de volta.</p>
      <div id="video-form">{editando && <Formulario key={editando === 'novo' ? 'novo' : editando.id} video={editando === 'novo' ? null : editando} aoFechar={() => abrir(null)}
        aoSalvar={async d => { if (await gravar(editando === 'novo' ? null : editando, d)) { sujar(false); setEditando(null); } }} />}</div>
      <div className="busca"><label className="sr-only" htmlFor="busca-v">Buscar vídeo</label><input id="busca-v" type="search" placeholder="Buscar pelo título" value={busca} onChange={e => setBusca(e.target.value)} /></div>
      <div className="filtros">{FILTROS.map(([k, rotulo]) => <button key={k} type="button" className="filtro" aria-pressed={filtro === k} onClick={() => { setFiltro(k); setLimite(POR_VEZ); }}>{rotulo}</button>)}</div>
      <div id="lista-v">
        {lista.length ? <div className="tabela">{lista.slice(0, limite).map(v => {
          const oculto = v.status === 'oculto';
          return (
            <div className="linha" key={v.id}>
              <span><strong>{v.title}</strong><small>{dataBR(v.date) || 'sem data'} · <a href={v.url} target="_blank" rel="noopener">ver no Instagram</a></small></span>
              <span className="selos">{!!v.featured && !oculto && <Selo situacao="destaque">Destaque</Selo>}<Selo situacao={oculto ? 'rejeitado' : 'concluido'}>{oculto ? 'Oculto' : 'No site'}</Selo></span>
              <span className="linha-acoes">
                <button type="button" className="link-acao" disabled={gravando === v.id} onClick={() => gravar(v, { featured: !v.featured })}>{v.featured ? 'Tirar destaque' : 'Destacar'}</button>
                <button type="button" className="link-acao" disabled={gravando === v.id} onClick={() => gravar(v, { status: oculto ? 'publicado' : 'oculto' })}>{oculto ? 'Mostrar no site' : 'Ocultar'}</button>
                <button type="button" className="link-acao" onClick={() => abrir(v)}>Editar</button>
              </span>
            </div>
          );
        })}</div> : <p className="nota">Nenhum vídeo encontrado.</p>}
        {lista.length > limite && <button type="button" className="btn btn-contorno btn-peq" onClick={() => setLimite(limite + POR_VEZ)}>Mostrar mais ({lista.length - limite})</button>}
      </div>
    </>
  );
}
