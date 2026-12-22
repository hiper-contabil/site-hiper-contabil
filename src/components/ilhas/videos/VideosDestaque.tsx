import GradeVideos from './GradeVideos';
import { useVideos } from './useVideos';

const QUANTOS = 6;

/** Vídeos da página inicial: os marcados como destaque no painel ou, sem nenhum, os mais recentes. */
export default function VideosDestaque() {
  const videos = useVideos(), destaques = videos.filter(v => v.destaque);
  return <GradeVideos id="videos-destaque" videos={(destaques.length ? destaques : videos).slice(0, QUANTOS)} />;
}
