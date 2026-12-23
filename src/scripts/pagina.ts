// Pequenos cuidados de todas as páginas.

// foto que não carregou: mostra um fundo no lugar
document.querySelectorAll<HTMLImageElement>('.foto img').forEach(foto => {
  const falhou = () => { foto.parentElement!.classList.add('sem-foto'); foto.remove(); };
  if (foto.complete && foto.src && !foto.naturalWidth && foto.loading !== 'lazy') falhou();
  else foto.addEventListener('error', falhou);
});

// o ano do rodapé acompanha o calendário, mesmo sem gerar o site de novo
const ano = document.getElementById('ano');
if (ano) ano.textContent = String(new Date().getFullYear());
