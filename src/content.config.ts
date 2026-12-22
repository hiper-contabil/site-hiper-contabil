// Formato dos textos de cada segmento (src/content/nichos/*.json). Se faltar algo, o build avisa o que é.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import * as icones from '@/lib/icones';
import type { NomeIcone } from '@/lib/tipos-icone';

const bloco = z.object({ titulo: z.string(), texto: z.string() });

const nichos = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/nichos' }),
  schema: z.object({
    /** Resumo para o Google e as redes sociais. */
    descricao: z.string(),
    /** Etiqueta acima do título. */
    selo: z.string().optional(),
    titulo: z.string(),
    texto: z.string(),
    mensagemWhatsApp: z.string(),
    foto: z.object({ arquivo: z.string(), alt: z.string() }),
    /** Seção extra do Salão-Parceiro, logo após o topo. */
    salaoParceiro: z.boolean().default(false),
    publico: z.array(z.string()),
    servicos: z.array(bloco.extend({ icone: z.enum(Object.keys(icones) as [NomeIcone, ...NomeIcone[]]) })),
    /** Mostra a calculadora do Fator R. */
    fatorR: z.boolean().default(false),
    pontosDeAtencao: z.array(bloco),
    perguntas: z.array(z.object({ pergunta: z.string(), resposta: z.string() })),
  }),
});

export const collections = { nichos };
