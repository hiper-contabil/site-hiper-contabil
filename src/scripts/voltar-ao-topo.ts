import { rolarAoTopo } from '@/lib/navegador';

const botao = document.querySelector<HTMLButtonElement>('.topo-flutuante')!;
const conferir = () => { botao.hidden = window.scrollY < 300; };
botao.addEventListener('click', rolarAoTopo);
window.addEventListener('scroll', conferir, { passive: true });
conferir();
