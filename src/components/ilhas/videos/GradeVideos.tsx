import { useCallback, useState } from 'react';
import CartaoVideo from './CartaoVideo';
import PlayerVideo from './PlayerVideo';
import type { Video } from '@/lib/videos';

export default function GradeVideos({ id, videos }: { id: string; videos: Video[] }) {
  const [aberto, setAberto] = useState<Video | null>(null);
  const fechar = useCallback(() => setAberto(null), []);
  return (
    <>
      <div className="v-grade" id={id}>
        {videos.length ? videos.map(v => <CartaoVideo key={v.url} video={v} aoAbrir={setAberto} />) : <p className="nota">Em breve, novos vídeos por aqui.</p>}
      </div>
      {aberto && <PlayerVideo video={aberto} aoFechar={fechar} />}
    </>
  );
}
