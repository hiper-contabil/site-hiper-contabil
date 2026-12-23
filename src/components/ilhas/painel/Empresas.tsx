import { useState } from 'react';
import { Carregando } from './campos';
import { useCarregar, usePainel } from './contexto';
import Selo from '../Selo';
import { mensagemDe } from '@/lib/api';
import { formatarCnpj } from '@/lib/ficha/esquema';

type Situacao = 'pendente' | 'ativo' | 'bloqueado';
interface Empresa { id: string; company: string; cnpj: string; name: string; phone: string; email: string; status: Situacao; fichas: number }
type Lista = { itens: Empresa[] };
type Acao = 'ativo' | 'bloqueado' | 'excluir' | 'codigo';

const SITUACAO: Record<Situacao, { rotulo: string; cor: string }> = {
  pendente: { rotulo: 'Aguardando liberação', cor: 'em_analise' }, ativo: { rotulo: 'Liberada', cor: 'concluido' }, bloqueado: { rotulo: 'Bloqueada', cor: 'rejeitado' },
};

export default function Empresas() {
  const { api, avisar } = usePainel();
  const { dados: itens, setDados: setItens, falhou } = useCarregar(async a => (await a<Lista>('painel/empresas')).itens);
  const [ocupada, setOcupada] = useState('');
  if (!itens) return <Carregando falhou={falhou} />;

  async function agir(c: Empresa, acao: Acao) {
    if (acao === 'bloqueado' && !window.confirm(`Bloquear o acesso de ${c.company}?`)) return;
    if (acao === 'excluir' && !window.confirm(`Recusar e excluir o cadastro de ${c.company}? Não é possível desfazer.`)) return;
    const rota = `painel/empresas/${c.id}`;
    setOcupada(c.id);
    try {
      if (acao === 'codigo') {
        const { codigo } = await api<{ codigo: string }>(`${rota}/codigo`, { metodo: 'POST' });
        avisar(`Código para ${c.company}: ${codigo} — vale 24 horas. Envie só para o responsável; ele usa “Esqueci a senha” em /formularios.`, 'ok');
      } else {
        setItens((await api<Lista>(rota, acao === 'excluir' ? { metodo: 'DELETE' } : { metodo: 'PUT', dados: { status: acao } })).itens);
        avisar('Cadastro atualizado.', 'ok');
      }
    } catch (x) { avisar(mensagemDe(x), 'erro'); } finally { setOcupada(''); }
  }
  const Botao = ({ de, acao, perigo, children }: { de: Empresa; acao: Acao; perigo?: boolean; children: string }) =>
    <button type="button" className={`link-acao${perigo ? ' perigo' : ''}`} disabled={ocupada === de.id} onClick={() => agir(de, acao)}>{children}</button>;

  return (
    <>
      <h1>Empresas</h1>
      <p className="nota">Antes de liberar, confirme por telefone ou WhatsApp que a pessoa representa a empresa. Um CNPJ válido não comprova isso.</p>
      {itens.length ? <div className="tabela">{itens.map(c => (
        <div className="linha" key={c.id}>
          <span><strong>{c.company}</strong><small>{formatarCnpj(c.cnpj)} · {c.fichas} ficha(s)</small><small>{c.name} · {c.phone} · {c.email}</small></span>
          <Selo situacao={SITUACAO[c.status].cor}>{SITUACAO[c.status].rotulo}</Selo>
          <span className="linha-acoes">
            {c.status === 'ativo' ? <><Botao de={c} acao="codigo">Gerar código de senha</Botao><Botao de={c} acao="bloqueado" perigo>Bloquear</Botao></> : <Botao de={c} acao="ativo">Liberar</Botao>}
            {c.status === 'pendente' && <Botao de={c} acao="excluir" perigo>Recusar e excluir</Botao>}
          </span>
        </div>
      ))}</div> : <p className="nota">Nenhuma empresa cadastrada.</p>}
    </>
  );
}
