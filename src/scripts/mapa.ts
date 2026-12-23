// O mapa do Google entra por cima da ilustração, só nos endereços do site e no teste local.
import { podeIncorporar } from '@/lib/navegador';

if (podeIncorporar()) document.querySelectorAll<HTMLElement>('.mapa[data-embed]').forEach(mapa => {
  const quadro = document.createElement('iframe');
  quadro.title = 'Mapa de localização da Hiper Contábil';
  quadro.loading = 'lazy';
  quadro.referrerPolicy = 'no-referrer-when-downgrade';
  quadro.allowFullscreen = true;
  quadro.src = mapa.dataset.embed!;
  mapa.appendChild(quadro);
});
