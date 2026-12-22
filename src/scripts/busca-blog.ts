// Busca e filtro das publicações. Os cartões já vêm prontos no HTML (worker/paginas.js), para o Google.
import { semAcento } from '@/lib/formato';

const lista = document.getElementById('blog-lista');
const busca = document.getElementById('blog-busca') as HTMLInputElement | null;
const filtros = document.getElementById('blog-filtros');
const vazio = document.getElementById('blog-vazio');

// as páginas de cada publicação usam este mesmo modelo, sem a lista
if (lista && busca && filtros && vazio) {
  let categoria = 'Todas';
  const filtrar = () => {
    const procurado = semAcento(busca.value);
    let achados = 0;
    lista.querySelectorAll<HTMLElement>('.post-card').forEach(cartao => {
      const serve = (categoria === 'Todas' || cartao.dataset.categoria === categoria) && semAcento(cartao.dataset.busca || cartao.textContent).includes(procurado);
      cartao.hidden = !serve;
      if (serve) achados++;
    });
    vazio.hidden = achados > 0;
  };
  busca.addEventListener('input', filtrar);
  filtros.addEventListener('click', e => {
    const botao = (e.target as Element).closest('.filtro');
    if (!botao) return;
    filtros.querySelectorAll('.filtro').forEach(x => x.setAttribute('aria-pressed', String(x === botao)));
    categoria = botao.textContent;
    filtrar();
  });
}
