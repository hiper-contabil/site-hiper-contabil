// Menu do celular e listas do cabeçalho (Soluções e Ferramentas).
const cabecalho = document.querySelector<HTMLElement>('.site-header')!;
const botao = cabecalho.querySelector<HTMLButtonElement>('.menu-btn')!;

function alternarMenu(abrir: boolean) {
  document.body.classList.toggle('menu-aberto', abrir);
  botao.setAttribute('aria-expanded', String(abrir));
  botao.setAttribute('aria-label', abrir ? 'Fechar menu' : 'Abrir menu');
  // o menu começa logo abaixo do cabeçalho, mesmo com a barra superior visível
  if (abrir) document.documentElement.style.setProperty('--menu-topo', `${Math.max(0, Math.round(cabecalho.getBoundingClientRect().bottom))}px`);
}
const aberto = () => document.body.classList.contains('menu-aberto');

botao.addEventListener('click', () => alternarMenu(!aberto()));
cabecalho.querySelectorAll('.nav a').forEach(link => link.addEventListener('click', () => alternarMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && aberto()) { alternarMenu(false); botao.focus(); } });
matchMedia('(min-width: 1061px)').addEventListener('change', m => { if (m.matches) alternarMenu(false); });

const listas = [...cabecalho.querySelectorAll<HTMLElement>('.nav-sol')];
function alternarLista(lista: HTMLElement, abrir: boolean) {
  lista.classList.toggle('aberto', abrir);
  lista.querySelector('button')!.setAttribute('aria-expanded', String(abrir));
}
const fecharListas = (menos?: HTMLElement) => listas.forEach(l => { if (l !== menos) alternarLista(l, false); });
document.addEventListener('click', e => fecharListas(listas.find(l => l.contains(e.target as Node))));
document.addEventListener('keydown', e => { if (e.key === 'Escape') fecharListas(); });

const comMouse = matchMedia('(hover: hover) and (min-width: 1061px)').matches;
listas.forEach(lista => {
  lista.querySelector('button')!.addEventListener('click', () => alternarLista(lista, !lista.classList.contains('aberto')));
  if (!comMouse) return;
  // com mouse, abre ao passar por cima
  let fechar: ReturnType<typeof setTimeout>;
  lista.addEventListener('mouseenter', () => { clearTimeout(fechar); fecharListas(lista); alternarLista(lista, true); });
  lista.addEventListener('mouseleave', () => { fechar = setTimeout(() => alternarLista(lista, false), 180); });
});
