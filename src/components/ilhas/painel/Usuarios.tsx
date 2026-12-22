import { useState } from 'react';
import { Caixa, Carregando, Selecao } from './campos';
import { useCarregar, usePainel, type Area, type Conta } from './contexto';
import CampoTexto from '../CampoTexto';
import Selo from '../Selo';
import { camposDe, mensagemDe } from '@/lib/api';

interface Usuario extends Conta { email: string; active: boolean; principal?: boolean }
type Lista = { itens: Usuario[] };
const AREAS: [Area, string][] = [['posts', 'Blog e comunicados'], ['videos', 'Vídeos'], ['forms', 'Fichas e empresas']];
const descrever = (u: Usuario) => (u.role === 'master' ? 'Master: acesso completo' : u.permissions.map(p => AREAS.find(a => a[0] === p)![1]).join(', ') || 'Sem áreas liberadas');

function Formulario({ usuario: u, aoSalvar, aoFechar }: { usuario: Usuario | null; aoSalvar: (l: Usuario[]) => void; aoFechar: () => void }) {
  const { api, avisar, sujar } = usePainel();
  async function salvar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { name, email, password, role, active, ...marcadas } = camposDe(e.currentTarget);
    const dados = { name, email, password, role, active: !!active, permissions: AREAS.map(a => a[0]).filter(k => marcadas[`p-${k}`]) };
    try { aoSalvar((await api<Lista>(`painel/usuarios${u ? `/${u.id}` : ''}`, { metodo: u ? 'PUT' : 'POST', dados })).itens); avisar('Usuário salvo.', 'ok'); }
    catch (x) { avisar(mensagemDe(x), 'erro'); }
  }
  return (
    <form className="form" onInput={() => sujar()} onSubmit={salvar}>
      <h3>{u ? 'Editar usuário' : 'Novo usuário'}</h3>
      <CampoTexto nome="name" rotulo="Nome" defaultValue={u?.name} required maxLength={100} />
      <CampoTexto nome="email" rotulo="E-mail" type="email" defaultValue={u?.email} required maxLength={200} autoComplete="off" />
      <CampoTexto nome="password" rotulo={u ? 'Nova senha (vazio mantém a atual)' : 'Senha inicial (10 ou mais caracteres)'} type="password" minLength={10} maxLength={128} autoComplete="new-password" required={!u} />
      <Selecao nome="role" rotulo="Perfil" opcoes={[['restricted', 'Restrito às áreas marcadas'], ['master', 'Master: acesso completo']]} inicial={u?.role ?? 'restricted'} />
      <div className="marcas">{AREAS.map(([k, rotulo]) => <Caixa key={k} nome={`p-${k}`} rotulo={rotulo} inicial={!!u && u.role !== 'master' && u.permissions.includes(k)} />)}</div>
      <Caixa nome="active" rotulo="Acesso ativo" inicial={u ? u.active : true} />
      <div className="acoes"><button className="btn btn-wa btn-peq">Salvar</button><button type="button" className="btn btn-contorno btn-peq" onClick={aoFechar}>Cancelar</button></div>
    </form>
  );
}

export default function Usuarios() {
  const { conta, sujar, largar } = usePainel();
  const { dados: itens, setDados: setItens, falhou } = useCarregar(async api => (await api<Lista>('painel/usuarios')).itens);
  const [editando, setEditando] = useState<Usuario | 'novo' | null>(null);
  if (!itens) return <Carregando falhou={falhou} />;
  const abrir = (u: Usuario | 'novo' | null) => { if (largar()) { sujar(false); setEditando(u); } };
  return (
    <>
      <h1>Usuários e permissões</h1>
      <p><button type="button" className="btn btn-wa btn-peq" onClick={() => abrir('novo')}>Novo usuário</button></p>
      <div id="u-form">{editando && <Formulario key={editando === 'novo' ? 'novo' : editando.id} usuario={editando === 'novo' ? null : editando} aoFechar={() => abrir(null)}
        aoSalvar={l => { sujar(false); setItens(l); setEditando(null); }} />}</div>
      <div className="tabela">{itens.map(u => (
        <div className="linha" key={u.id}>
          <span><strong>{u.name}</strong><small>{u.email}</small><small>{descrever(u)}</small></span>
          <Selo situacao={u.active ? 'concluido' : 'rejeitado'}>{u.active ? 'Ativo' : 'Bloqueado'}</Selo>
          <span className="linha-acoes">{u.principal || u.id === conta.id ? <small>não editável aqui</small> : <button type="button" className="link-acao" onClick={() => abrir(u)}>Editar</button>}</span>
        </div>
      ))}</div>
    </>
  );
}
