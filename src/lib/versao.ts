// Versão do site escolhida no build (veja astro.config.mjs).
export const COM_LOGIN = import.meta.env.PUBLIC_VERSAO !== 'estatica';

/** Sem login, a ficha online não existe: os links levam ao modelo em Word. */
export const LINK_FICHA = COM_LOGIN ? '/formularios' : '/modelos';

/** Vídeos e destaques do blog: API na versão completa, arquivo fixo na estática. */
export const URL_CONTEUDO = COM_LOGIN ? '/api/conteudo' : '/assets/dados/conteudo.json';
