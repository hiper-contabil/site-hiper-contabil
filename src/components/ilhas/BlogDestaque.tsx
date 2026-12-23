import { useEffect, useState } from 'react';
import { carregarConteudo, type Destaque } from '@/lib/conteudo';
import { dataBR } from '@/lib/formato';

/** Seção do blog na página inicial. Fica escondida enquanto não houver publicação no ar. */
export default function BlogDestaque() {
  const [posts, setPosts] = useState<Destaque[]>([]);
  useEffect(() => { carregarConteudo().then(c => { if (c) setPosts(c.posts.slice(0, 3)); }); }, []);
  return (
    <section className="secao" id="blog-destaque-sec" hidden={!posts.length}><div className="wrap">
      <div className="cabeca"><span className="eyebrow">Blog e comunicados</span><h2>Novidades da Hiper</h2><p>Notícias, comunicados e orientações da nossa equipe.</p></div>
      <div className="grade g3" id="blog-destaque">{posts.map(p => {
        const url = `/blog/${encodeURIComponent(p.slug)}`;
        return (
          <article className="post-card" key={p.slug}>
            {p.capa && <img src={p.capa} alt="" loading="lazy" />}
            <div>
              <div className="post-meta"><span className="tag">{p.categoria}</span><time dateTime={p.data}>{dataBR(p.data)}</time></div>
              <h3><a href={url}>{p.titulo}</a></h3><p>{p.resumo}</p><a className="link-seta" href={url}>Ler publicação</a>
            </div>
          </article>
        );
      })}</div>
      <div className="acoes" style={{ marginTop: 28 }}><a className="btn btn-contorno" href="/blog">Ver todas as publicações</a></div>
    </div></section>
  );
}
