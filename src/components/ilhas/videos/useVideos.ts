import { useEffect, useState } from 'react';
import { videosReserva } from '@/data/videos-reserva';
import { carregarConteudo } from '@/lib/conteudo';
import { dataBR } from '@/lib/formato';
import { categoriaDe, type Video } from '@/lib/videos';

const reserva: Video[] = videosReserva.map(v => ({ ...v, data: dataBR(v.data), categoria: categoriaDe(v.titulo) }));

/** Começa com a lista de reserva e troca pela completa assim que ela chega. */
export function useVideos() {
  const [videos, setVideos] = useState(reserva);
  useEffect(() => { carregarConteudo().then(c => { if (c?.videos.length) setVideos(c.videos); }); }, []);
  return videos;
}
