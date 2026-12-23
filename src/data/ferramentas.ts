// As páginas do menu "Ferramentas".
import type { NomeIcone } from '@/lib/tipos-icone';

export interface Ferramenta { endereco: string; titulo: string; resumo: string; icone: NomeIcone }

export const ferramentas: Ferramenta[] = [
  { endereco: '/calculadora-reforma-tributaria', titulo: 'Calculadora da Reforma Tributária', resumo: 'Simule os impostos do seu negócio', icone: 'calculadoraSimples' },
  { endereco: '/cnpj-tecnico', titulo: 'Tutorial do CNPJ Técnico', resumo: 'Como fazer, passo a passo', icone: 'documentoCheck' },
  { endereco: '/emissao-guia-INSS', titulo: 'Guia do INSS', resumo: 'Calcule e emita, passo a passo', icone: 'guia' },
];
