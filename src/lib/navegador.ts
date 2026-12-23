// Ajudas que dependem do navegador (não usar durante o build).

/** Endereços publicados do site: só neles os formulários são enviados de verdade. */
export const emProducao = () => /(^|\.)hipercontabil\.com\.br$|\.pages\.dev$|\.workers\.dev$/.test(location.hostname);

/** Onde o mapa do Google pode ser incorporado: site publicado e teste neste computador. */
export const podeIncorporar = () => emProducao() || /^(localhost|127\.0\.0\.1)$/.test(location.hostname);

export function rolarAoTopo() {
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}

/** Volta ao começo de uma seção quando ele já saiu da tela (troca de etapa dos simuladores). */
export function voltarAoInicioDe(id: string) {
  const alvo = document.getElementById(id);
  if (alvo && alvo.getBoundingClientRect().top < 0) alvo.scrollIntoView({ behavior: 'smooth' });
}
