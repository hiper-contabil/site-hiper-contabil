import { useState } from 'react';
import Filtros from '../Filtros';
import GradeVideos from './GradeVideos';
import { useVideos } from './useVideos';
import { unicos } from '@/lib/formato';

const POR_VEZ = 12;
const TODOS = 'Todos';

/** Página de mídias: todos os vídeos, com filtro por assunto e "carregar mais". */
export default function GaleriaVideos() {
  const videos = useVideos();
  const [categoria, setCategoria] = useState(TODOS);
  const [limite, setLimite] = useState(POR_VEZ);
  const categorias = [TODOS, ...unicos(videos.map(v => v.categoria))];
  const atual = categorias.includes(categoria) ? categoria : TODOS;
  const lista = atual === TODOS ? videos : videos.filter(v => v.categoria === atual);
  const restantes = lista.length - limite;
  return (
    <>
      <Filtros id="filtros-videos" rotulo="Filtrar vídeos por assunto" opcoes={categorias.length > 2 ? categorias : []} atual={atual} aoEscolher={c => { setCategoria(c); setLimite(POR_VEZ); }} />
      <GradeVideos id="videos-todos" videos={lista.slice(0, limite)} />
      <div className="acoes mais-videos" id="mais-videos" hidden={restantes <= 0}>
        <button className="btn btn-contorno" type="button" onClick={() => setLimite(limite + POR_VEZ)}>{`Carregar mais vídeos (${restantes} restantes)`}</button>
      </div>
    </>
  );
}
