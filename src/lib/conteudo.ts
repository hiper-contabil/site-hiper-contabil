// Vídeos e destaques do blog, vindos da API (versão completa) ou do arquivo gerado (versão estática).
import { dataBR } from './formato';
import { URL_CONTEUDO } from './versao';
import { categoriaDe, type Video } from './videos';

export interface Destaque { slug: string; titulo: string; resumo: string; categoria: string; data: string; capa: string }
interface Resposta {
  videos?: { titulo: string; descricao: string; video?: string; capa?: string; url: string; data: string; destaque?: boolean }[];
  posts?: Destaque[];
}
export interface Conteudo { videos: Video[]; posts: Destaque[] }

let pedido: Promise<Conteudo | null> | undefined;

/** Busca uma vez só por página, mesmo com várias ilhas pedindo. Devolve null se não der certo. */
export function carregarConteudo() {
  pedido ??= fetch(URL_CONTEUDO, { headers: { Accept: 'application/json' } })
    .then(r => (r.ok ? (r.json() as Promise<Resposta>) : null))
    .then(d => d && {
      videos: (d.videos ?? []).map(v => ({ titulo: v.titulo, url: v.url, data: dataBR(v.data), categoria: categoriaDe(`${v.titulo} ${v.descricao}`), arquivo: v.video || undefined, capa: v.capa || undefined, destaque: !!v.destaque })),
      posts: d.posts ?? [],
    })
    .catch(() => null);
  return pedido;
}
