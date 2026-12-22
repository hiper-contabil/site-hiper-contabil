// Menu do celular e lista de soluções do cabeçalho.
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

const solucoes = cabecalho.querySelector<HTMLElement>('.nav-sol')!;
const botaoSolucoes = solucoes.querySelector('button')!;
function alternarSolucoes(abrir: boolean) {
  solucoes.classList.toggle('aberto', abrir);
  botaoSolucoes.setAttribute('aria-expanded', String(abrir));
}
botaoSolucoes.addEventListener('click', () => alternarSolucoes(!solucoes.classList.contains('aberto')));
document.addEventListener('click', e => { if (!solucoes.contains(e.target as Node)) alternarSolucoes(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') alternarSolucoes(false); });

// com mouse, abre ao passar por cima
if (matchMedia('(hover: hover) and (min-width: 1061px)').matches) {
  let fechar: ReturnType<typeof setTimeout>;
  solucoes.addEventListener('mouseenter', () => { clearTimeout(fechar); alternarSolucoes(true); });
  solucoes.addEventListener('mouseleave', () => { fechar = setTimeout(() => alternarSolucoes(false), 180); });
}
