import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Ico from '../Ico';
import { externo } from '@/data/contato';
import { fechar, instagram } from '@/lib/icones';
import { noInstagram, playerIncorporado, vertical, type Video } from '@/lib/videos';

/** Janela por cima da página com o vídeo tocando. Fecha no X, no fundo ou com Esc. */
export default function PlayerVideo({ video, aoFechar }: { video: Video; aoFechar: () => void }) {
  // o endereço direto do Instagram expira: nesse caso usa o player do próprio Instagram
  const [arquivoExpirou, setArquivoExpirou] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const quadro = playerIncorporado(video.url);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') aoFechar(); };
    document.addEventListener('keydown', tecla);
    botao.current?.focus();
    return () => document.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={video.titulo} onClick={e => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className={`modal-caixa${vertical(video.url) ? ' vertical' : ''}`}>
        <button className="modal-fechar" type="button" aria-label="Fechar" ref={botao} onClick={aoFechar}><Ico d={fechar} /></button>
        <div className="modal-midia">
          {video.arquivo && !(arquivoExpirou && quadro)
            ? <video src={video.arquivo} poster={video.capa} controls autoPlay playsInline onError={() => setArquivoExpirou(true)} />
            : <iframe src={quadro} title={video.titulo} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />}
        </div>
        {noInstagram(video.url) && <a className="modal-ig" href={video.url} {...externo}><Ico d={instagram} />Ver no Instagram, curtir e comentar</a>}
      </div>
    </div>,
    document.body,
  );
}
