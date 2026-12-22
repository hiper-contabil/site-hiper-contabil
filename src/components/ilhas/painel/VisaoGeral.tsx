import { Carregando } from './campos';
import { useCarregar, usePainel } from './contexto';

type Itens = { itens: { status: string }[] };
type Cartao = [aba: string, quantidade: number, rotulo: string];

export default function VisaoGeral() {
  const { pode } = usePainel();
  const { dados: cartoes, falhou } = useCarregar(async api => {
    const buscar = (rota: string) => api<Itens>(`painel/${rota}`).then(r => (situacao: string) => r.itens.filter(x => x.status === situacao).length);
    const grupos = await Promise.all([
      pode('forms') && Promise.all([buscar('fichas'), buscar('empresas')]).then(([fichas, empresas]): Cartao[] => [
        ['fichas', fichas('enviado'), 'fichas recebidas para analisar'], ['fichas', fichas('em_analise'), 'fichas em análise'], ['empresas', empresas('pendente'), 'empresas aguardando liberação']]),
      pode('posts') && buscar('posts').then((posts): Cartao[] => [['blog', posts('publicado'), 'publicações no ar'], ['blog', posts('rascunho'), 'rascunhos']]),
      pode('videos') && buscar('videos').then((videos): Cartao[] => [['videos', videos('publicado'), 'vídeos no site'], ['videos', videos('oculto'), 'vídeos ocultos']]),
    ]);
    return grupos.flatMap(g => g || []);
  });
  if (!cartoes) return <Carregando falhou={falhou} />;
  return (
    <>
      <h1>Visão geral</h1>
      {cartoes.length
        ? <div className="contadores">{cartoes.map(([aba, n, rotulo]) => <a key={rotulo} href={`#${aba}`}><strong>{n}</strong><span>{rotulo}</span></a>)}</div>
        : <p>Seu usuário ainda não tem áreas liberadas. Fale com o Master.</p>}
    </>
  );
}
