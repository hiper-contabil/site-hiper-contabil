// As soluções (nichos) que aparecem no menu, na página inicial, no rodapé e em "Outros segmentos".
import type { NomeIcone } from '@/lib/tipos-icone';

export interface Solucao { slug: string; titulo: string; resumo: string; icone: NomeIcone }

export const solucoes: Solucao[] = [
  { slug: 'saude', titulo: 'Serviços de Saúde', resumo: 'Médicos, dentistas, psicólogos, clínicas', icone: 'saude' },
  { slug: 'construcao-civil', titulo: 'Construção Civil', resumo: 'Construtoras, empreiteiras e obras', icone: 'capacete' },
  { slug: 'ongs-sindicatos', titulo: 'ONGs e Sindicatos', resumo: 'Associações, sindicatos e entidades', icone: 'pessoas' },
  { slug: 'tecnologia', titulo: 'Empresas de TI', resumo: 'Software, startups e serviços de TI', icone: 'monitor' },
  { slug: 'beleza', titulo: 'Indústria da Beleza', resumo: 'Salões, barbearias e estética', icone: 'tesoura' },
  { slug: 'simples-nacional', titulo: 'Simples Nacional em Geral', resumo: 'Comércio, serviços e indústria', icone: 'maleta' },
  { slug: 'holding', titulo: 'Holding e Gestão Patrimonial', resumo: 'Patrimônio, sucessão e imóveis', icone: 'instituicao' },
  { slug: 'advocacia', titulo: 'Advogados e Profissionais do Direito', resumo: 'Advogados e sociedades de advocacia', icone: 'balanca' },
  { slug: 'bpo-financeiro', titulo: 'BPO Financeiro', resumo: 'Financeiro terceirizado e relatórios', icone: 'carteira' },
  { slug: 'isencao-imposto-de-renda', titulo: 'Isenção de IR por Doença Grave', resumo: 'Aposentados e pensionistas: isenção e restituição', icone: 'porcentagemSelo' },
];

const porSlug = (slug: string) => solucoes.find(s => s.slug === slug)!;
export const linkSolucao = (slug: string) => `/nichos/${slug}`;

/** Quadro da página inicial, na ordem em que aparece lá. */
export const solucoesInicio: (Solucao & { destaque?: string; classe?: string })[] = [
  { ...porSlug('saude'), destaque: 'Nossa especialidade', classe: 'n-saude' },
  ...['advocacia', 'holding', 'simples-nacional', 'beleza', 'ongs-sindicatos', 'construcao-civil', 'tecnologia', 'bpo-financeiro'].map(porSlug),
  { ...porSlug('isencao-imposto-de-renda'), titulo: 'Isenção de IR por doença grave', destaque: 'Simule a sua restituição', classe: 'n-ir' },
];

/** Lista do rodapé. */
export const solucoesRodape: Solucao[] = [
  ...['saude', 'construcao-civil', 'ongs-sindicatos', 'tecnologia', 'beleza', 'simples-nacional'].map(porSlug),
  { ...porSlug('isencao-imposto-de-renda'), titulo: 'Isenção de IR por doença grave' },
];
