import { useState } from 'react';
import Ico from '../Ico';
import { externo } from '@/data/contato';
import { instagram, tocar } from '@/lib/icones';
import { noInstagram, type Video } from '@/lib/videos';

export default function CartaoVideo({ video, aoAbrir }: { video: Video; aoAbrir: (v: Video) => void }) {
  const [capaFalhou, setCapaFalhou] = useState(false);
  const capa = capaFalhou ? undefined : video.capa; // capa expirada: mostra o título sobre o fundo da marca
  return (
    <div className="video-item">
      <button type="button" className="video" onClick={() => aoAbrir(video)}>
        <div className={`capa${capa ? ' tem-img' : ''}`}>
          {capa && <img src={capa} alt="" loading="lazy" onError={() => setCapaFalhou(true)} />}
          <span className="play" aria-hidden="true"><Ico d={tocar} /></span>
          {!capa && <span className="capa-tit">{video.titulo}</span>}
        </div>
        <div className="meta"><span className="tag">{video.categoria}</span>{video.data && <span>{video.data}</span>}</div>
        <h3>{video.titulo}</h3>
      </button>
      {noInstagram(video.url) && <a className="link-ig" href={video.url} {...externo}><Ico d={instagram} />Ver no Instagram</a>}
    </div>
  );
}
