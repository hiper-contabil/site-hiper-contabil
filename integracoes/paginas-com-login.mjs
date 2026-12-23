// Páginas que só existem na versão completa. Na versão estática elas nem chegam a ser geradas.
const PAGINAS = { '/admin': 'src/paginas-com-login/admin.astro', '/formularios': 'src/paginas-com-login/formularios.astro' };

export default function paginasComLogin() {
  return {
    name: 'hiper:paginas-com-login',
    hooks: {
      'astro:config:setup': ({ config, injectRoute }) => {
        if (process.env.PUBLIC_VERSAO === 'estatica') return;
        for (const [pattern, arquivo] of Object.entries(PAGINAS)) injectRoute({ pattern, entrypoint: new URL(arquivo, config.root), prerender: true });
      },
    },
  };
}
