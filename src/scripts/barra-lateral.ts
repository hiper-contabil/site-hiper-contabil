// Barra lateral: aparece ao rolar a página, abre ao passar o mouse e pode ser fixada aberta.
import { rolarAoTopo } from '@/lib/navegador';

const CHAVE = 'hiper-lateral-fixa';
const barra = document.querySelector<HTMLElement>('.barra-lateral')!;
const botaoFixar = barra.querySelector<HTMLButtonElement>('.bl-fixar')!;
const secaoDe = (link: HTMLAnchorElement) => { const href = link.getAttribute('href')!; return href.length > 1 && href[0] === '#' ? document.getElementById(href.slice(1)) : null; };

// ---- fixar aberta (lembrado entre as páginas)
let fixa = false;
try { fixa = localStorage.getItem(CHAVE) === '1'; } catch { /* navegador sem armazenamento */ }
function desenharFixar() {
  const texto = fixa ? 'Desafixar menu' : 'Fixar menu aberto';
  botaoFixar.setAttribute('aria-pressed', String(fixa));
  botaoFixar.title = texto;
  botaoFixar.querySelector('span')!.textContent = texto;
  barra.classList.toggle('fixada', fixa);
}
botaoFixar.addEventListener('click', () => {
  fixa = !fixa; desenharFixar(); conferir();
  try { localStorage.setItem(CHAVE, fixa ? '1' : '0'); } catch { /* idem */ }
});

// ---- cliques
barra.addEventListener('click', e => {
  const link = (e.target as Element).closest('a');
  if (!link) return;
  // blog ainda sem publicações em destaque: a seção está escondida, então abre a página
  if (secaoDe(link)?.hidden) { e.preventDefault(); location.href = '/blog'; return; }
  if (link.getAttribute('href') === '#') { e.preventDefault(); rolarAoTopo(); }
  // com o mouse, a barra fecha depois do clique (o foco no link a manteria aberta)
  if (e.detail) link.blur();
});

// ---- mostrar e esconder
const telaLarga = matchMedia('(min-width: 1001px)');
function conferir() {
  const mostrar = telaLarga.matches && window.scrollY > 180;
  barra.classList.toggle('visivel', mostrar);
  document.body.classList.toggle('lateral-visivel', mostrar);
  document.body.classList.toggle('lateral-fixa', mostrar && fixa);
}

// ---- destaca a seção que está na tela: a mais abaixo cujo topo já passou de 40% da altura
const links = [...barra.querySelectorAll<HTMLAnchorElement>('.bl-menu a[href^="#"]')];
function marcarSecao() {
  if (!links.length || !barra.classList.contains('visivel')) return;
  const linha = window.innerHeight * 0.4;
  let atual: HTMLAnchorElement | null = null, topoAtual = -Infinity;
  for (const link of links) {
    const secao = secaoDe(link);
    if (!secao || secao.hidden) continue;
    const topo = secao.getBoundingClientRect().top;
    if (topo <= linha && topo > topoAtual) { atual = link; topoAtual = topo; }
  }
  for (const link of links) if (link === atual) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
}

const aoRolar = () => { conferir(); marcarSecao(); };
desenharFixar();
window.addEventListener('scroll', aoRolar, { passive: true });
telaLarga.addEventListener('change', conferir);
aoRolar();
