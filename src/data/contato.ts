// Contatos e endereços da Hiper. Mudou aqui, muda no site inteiro.
export const SITE = 'https://www.hipercontabil.com.br';
export const PORTAL_CLIENTE = 'https://passport.nibo.com.br/Account/Login';

export const contato = {
  telefone: '(27) 3223-5977',
  telefoneLink: 'tel:+552732235977',
  whatsapp: '552732235977',
  // recebe os contatos do simulador de IR e os currículos, pelo FormSubmit
  email: 'contato@hipercontabil.com.br',
};

export const redes = {
  instagram: 'https://www.instagram.com/hiper.contabil/',
  facebook: 'https://www.facebook.com/ContabilHiper',
  youtube: 'https://www.youtube.com/@hiper.contabil',
};

const ENDERECO = encodeURIComponent('Rua Francisco Rubim, 269 - Bento Ferreira, Vitória - ES, 29050-680');
export const mapas = {
  incorporado: `https://www.google.com/maps?q=${ENDERECO}&output=embed`,
  rota: `https://www.google.com/maps/dir/?api=1&destination=${ENDERECO}`,
  google: `https://www.google.com/maps/search/?api=1&query=${ENDERECO}`,
  waze: `https://www.waze.com/ul?q=${ENDERECO}&navigate=yes`,
};

export const MENSAGEM_PADRAO = 'Olá! Vim pelo site da Hiper Contábil e quero falar com um especialista.';
export const linkWhatsApp = (mensagem = MENSAGEM_PADRAO) => `https://wa.me/${contato.whatsapp}?text=${encodeURIComponent(mensagem)}`;

/** Atributos de um link que abre em outra aba. */
export const externo = { target: '_blank', rel: 'noopener' } as const;
