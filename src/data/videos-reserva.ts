// Vídeos que aparecem enquanto a lista completa não chega (ou se ela estiver fora do ar).
// Os vídeos do site são editados no painel (/admin), não aqui.
import type { Video } from '@/lib/videos';

export const videosReserva: Pick<Video, 'titulo' | 'url' | 'data'>[] = [
  { titulo: 'Palestra sobre Reforma Tributária para clientes da Hiper', url: 'https://www.instagram.com/reel/Ddogr88xvN2/', data: '2026-09-23' },
  { titulo: 'Reforma Tributária para médicos pessoa física', url: 'https://www.instagram.com/reel/DdjRZNgBVkW/', data: '2026-09-21' },
  { titulo: 'Holding e planejamento patrimonial', url: 'https://www.instagram.com/reel/DdTtLEihJvM/', data: '2026-09-15' },
  { titulo: 'Reforma Tributária: preparação das empresas', url: 'https://www.instagram.com/reel/DdEipA5RQPH/', data: '2026-09-09' },
  { titulo: 'Receita Saúde: cinco pontos para profissionais da saúde', url: 'https://www.instagram.com/reel/DchLHkvxZR2/', data: '2026-08-26' },
  { titulo: 'Pró-labore para médicos e psicólogos com clínica', url: 'https://www.instagram.com/reel/DcRUzADRm2a/', data: '2026-08-20' },
];
