import { useState } from 'react';
import { Carregando, hoje, Selecao, Texto } from './campos';
import { useCarregar, usePainel } from './contexto';
import CampoTexto from '../CampoTexto';
import { camposDe, mensagemDe } from '@/lib/api';
import { dataBR, semAcento } from '@/lib/formato';

type Situacao = 'publicado' | 'rascunho';
interface Post { id: string; title: string; slug: string; category: string; date: string; summary: string; body: string; cover: string; status: Situacao; version?: number }

const CATEGORIAS: [string, string][] = ['Notícias', 'Comunicados', 'Orientações'].map(c => [c, c]);
const slugDe = (s: string) => semAcento(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 200);
const novo = (): Post => ({ id: crypto.randomUUID(), title: '', slug: '', category: 'Notícias', date: hoje(), summary: '', body: '', cover: '', status: 'rascunho' });

function Editor({ post: p, aoSalvar, aoExcluir }: { post: Post; aoSalvar: (p: Post) => void; aoExcluir: () => void }) {
  const { api, avisar, sujar } = usePainel();
  const [salvando, setSalvando] = useState(false);
  const rota = `painel/posts/${encodeURIComponent(p.id)}`, noAr = p.status === 'publicado';

  async function salvar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const botao = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const status = (botao?.value as Situacao) || 'rascunho', d = camposDe(e.currentTarget);
    if (noAr && status === 'rascunho' && !window.confirm('Tirar esta publicação do ar?')) return;
    setSalvando(true);
    try {
      aoSalvar(await api<Post>(rota, { metodo: 'PUT', dados: { ...d, slug: slugDe(d.slug || d.title), status, version: p.version } }));
      avisar(status === 'publicado' ? 'Publicação salva e disponível no site.' : 'Rascunho salvo.', 'ok');
    } catch (x) { avisar(mensagemDe(x), 'erro'); setSalvando(false); }
  }
  async function excluir() {
    if (!window.confirm('Excluir este rascunho? Não é possível desfazer.')) return;
    try { await api(rota, { metodo: 'DELETE', dados: { version: p.version } }); aoExcluir(); avisar('Rascunho excluído.', 'ok'); }
    catch (x) { avisar(mensagemDe(x), 'erro'); }
  }

  return (
    <form className="form" onSubmit={salvar} onInput={() => sujar()}>
      <CampoTexto nome="title" rotulo="Título" defaultValue={p.title} required maxLength={250} />
      <div className="linha2"><Selecao nome="category" rotulo="Categoria" opcoes={CATEGORIAS} inicial={p.category} /><CampoTexto nome="date" rotulo="Data" type="date" defaultValue={p.date} /></div>
      <CampoTexto nome="slug" rotulo="Endereço da página (opcional)" defaultValue={p.slug} maxLength={200} placeholder="criado a partir do título" />
      <Texto nome="summary" rotulo="Resumo" rows={2} maxLength={2000} inicial={p.summary} />
      <Texto nome="body" rotulo="Texto" rows={14} maxLength={100000} inicial={p.body} dica="Deixe uma linha em branco entre os parágrafos. Use “## ” para subtítulo e “- ” para lista." />
      <CampoTexto nome="cover" rotulo="Imagem de capa (opcional)" defaultValue={p.cover} maxLength={2000} placeholder="https://… ou /assets/img/foto.jpg" />
      <div className="acoes">
        <button className="btn btn-wa btn-peq" value="publicado" disabled={salvando}>{noAr ? 'Salvar e manter no ar' : 'Publicar no site'}</button>
        <button className="btn btn-contorno btn-peq" value="rascunho" disabled={salvando}>{noAr ? 'Tirar do ar (rascunho)' : 'Salvar rascunho'}</button>
        {p.version && noAr && <a className="btn btn-contorno btn-peq" href={`/blog/${p.slug}`} target="_blank" rel="noopener">Ver no site</a>}
        {p.version && !noAr && <button type="button" className="link-acao perigo" disabled={salvando} onClick={excluir}>Excluir rascunho</button>}
      </div>
    </form>
  );
}

export default function Blog() {
  const { avisar, sujar, largar } = usePainel();
  const { dados: itens, setDados: setItens, falhou } = useCarregar(async api => (await api<{ itens: Post[] }>('painel/posts')).itens);
  const [atual, setAtual] = useState<Post | null>(null);
  const [excluiu, setExcluiu] = useState(false);
  if (!itens) return <Carregando falhou={falhou} />;

  const abrir = (p: Post | null) => { sujar(false); setAtual(p); };
  const escolher = (p: Post) => { if (largar()) { abrir(p); avisar(''); } };
  return (
    <>
      <h1>Blog e comunicados</h1>
      <div className="editor">
        <aside><button type="button" className="btn btn-wa btn-peq" onClick={() => escolher(novo())}>Nova publicação</button>
          <div className="editor-lista">{itens.length ? itens.map(x => (
            <button key={x.id} type="button" aria-current={x.id === atual?.id || undefined} onClick={() => escolher(x)}><strong>{x.title}</strong><small>{x.category} · {dataBR(x.date) || 'sem data'} · {x.status}</small></button>
          )) : <p className="nota">Nenhuma publicação.</p>}</div></aside>
        <div className="editor-corpo">{atual
          ? <Editor key={`${atual.id}-${atual.version}`} post={atual}
              aoSalvar={p => { setItens([p, ...itens.filter(x => x.id !== p.id)].sort((x, y) => y.date.localeCompare(x.date))); abrir(p); }}
              aoExcluir={() => { setItens(itens.filter(x => x.id !== atual.id)); abrir(null); setExcluiu(true); }} />
          : !excluiu && <p className="nota">Escolha uma publicação ou crie uma nova.</p>}</div>
      </div>
    </>
  );
}
