// Regras dos vídeos: categoria pelo texto da legenda e o que tocar em cada caso.
export interface Video {
  titulo: string;
  url: string;
  data: string;
  categoria: string;
  /** Endereço direto do arquivo no Instagram. Ele expira; sem ele, vale o player do próprio Instagram. */
  arquivo?: string;
  capa?: string;
  destaque?: boolean;
}

const CATEGORIAS: [RegExp, string][] = [
  [/isen[çc][ãa]o|mol[ée]stia|doen[çc]a grave|aposentad/, 'Isenção de IR'],
  [/reforma tribut|ibs|cbs/, 'Reforma Tributária'],
  [/sa[úu]de|m[ée]dic|cl[íi]nica|dentist|psic[óo]log/, 'Saúde'],
  [/sal[ãa]o|beleza|est[ée]tica/, 'Beleza'],
  [/holding|patrim[ôo]n|sucess/, 'Holding'],
  [/simples nacional|mei|fator r/, 'Simples Nacional'],
  [/imposto de renda|irpf|declara[çc]/, 'Imposto de Renda'],
  [/equipe|escrit[óo]rio|hiper/, 'Institucional'],
];
export function categoriaDe(texto: string) {
  const t = texto.toLowerCase();
  return CATEGORIAS.find(([padrao]) => padrao.test(t))?.[1] ?? 'Dicas';
}

const idYouTube = (url: string) => /(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/.exec(url)?.[1];
export const noInstagram = (url: string) => /instagram\.com/.test(url);
export function playerInstagram(url: string) {
  const m = /instagram\.com\/(p|reel|tv)\/([\w-]+)/.exec(url);
  return m ? `https://www.instagram.com/${m[1]}/${m[2]}/embed` : undefined;
}
/** Endereço para tocar dentro de um quadro (iframe): Instagram ou YouTube. */
export function playerIncorporado(url: string) {
  const id = idYouTube(url);
  return playerInstagram(url) ?? (id && `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`);
}
export const vertical = (url: string) => noInstagram(url) || /shorts\//.test(url);
