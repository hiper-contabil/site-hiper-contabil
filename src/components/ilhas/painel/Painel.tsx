// Painel da equipe (/admin): blog, vídeos, fichas, empresas e usuários.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Blog from './Blog';
import { ProvedorPainel, type Area, type Conta } from './contexto';
import Empresas from './Empresas';
import Fichas from './Fichas';
import Login from './Login';
import MinhaSenha from './MinhaSenha';
import Usuarios from './Usuarios';
import Videos from './Videos';
import VisaoGeral from './VisaoGeral';
import Aviso, { type Mensagem } from '../Aviso';
import { criarApi } from '@/lib/api';
import { useGuardaDeSaida } from '@/lib/useGuardaDeSaida';

interface Aba { chave: string; titulo: string; Tela: React.ComponentType; /** Área necessária; "master" é só do Master. */ exige?: Area | 'master' }
const ABAS: Aba[] = [
  { chave: 'inicio', titulo: 'Visão geral', Tela: VisaoGeral },
  { chave: 'blog', titulo: 'Blog e comunicados', Tela: Blog, exige: 'posts' },
  { chave: 'videos', titulo: 'Vídeos do Instagram', Tela: Videos, exige: 'videos' },
  { chave: 'fichas', titulo: 'Fichas de admissão', Tela: Fichas, exige: 'forms' },
  { chave: 'empresas', titulo: 'Empresas', Tela: Empresas, exige: 'forms' },
  { chave: 'usuarios', titulo: 'Usuários', Tela: Usuarios, exige: 'master' },
  { chave: 'senha', titulo: 'Minha senha', Tela: MinhaSenha },
];
const chaveDoEndereco = () => location.hash.slice(1).split('/')[0] || 'inicio';
// esconder a aba é só conveniência: quem barra o acesso é o servidor (worker/equipe.js)
const permite = (c: Conta, exige?: Aba['exige']) => !exige || c.role === 'master' || (exige !== 'master' && c.permissions.includes(exige));

type Sessao = { situacao: 'verificando' } | { situacao: 'indisponivel' } | { situacao: 'fora'; configurado: boolean; aviso?: string } | { situacao: 'dentro'; conta: Conta };

export default function Painel() {
  const [sessao, setSessao] = useState<Sessao>({ situacao: 'verificando' });
  const [chave, setChave] = useState(chaveDoEndereco);
  const [mensagem, setMensagem] = useState<Mensagem>({ texto: '' });
  const sujo = useRef(false);

  const avisar = useCallback((texto: string, tipo: Mensagem['tipo'] = 'info') => setMensagem({ texto, tipo }), []);
  const sair = useCallback((aviso: string) => { sujo.current = false; setMensagem({ texto: '' }); setSessao({ situacao: 'fora', configurado: true, aviso }); }, []);
  const largar = useCallback(() => !sujo.current || window.confirm('Há alterações não salvas. Descartar?'), []);
  const sujar = useCallback((s = true) => { sujo.current = s; }, []);
  const api = useMemo(() => criarApi('/api/', () => {
    // o erro da chamada aparece logo depois; este aviso explica como não perder o que foi digitado
    if (sujo.current) setTimeout(avisar, 0, 'Sua sessão expirou. Abra /admin em outra aba, entre e volte aqui para salvar.', 'erro');
    else sair('Sua sessão expirou. Entre novamente.');
  }), []);

  useGuardaDeSaida(() => sujo.current);
  useEffect(() => {
    api<{ autenticado: boolean; conta: Conta; configurado: boolean }>('equipe/sessao')
      .then(s => setSessao(s.autenticado ? { situacao: 'dentro', conta: s.conta } : { situacao: 'fora', configurado: s.configurado }))
      .catch(() => setSessao({ situacao: 'indisponivel' }));
    const mudou = () => { sujo.current = false; setMensagem({ texto: '' }); setChave(chaveDoEndereco()); };
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, []);

  if (sessao.situacao === 'verificando') return <p className="nota" role="status">Verificando acesso…</p>;
  if (sessao.situacao === 'indisponivel') return <p className="aviso aviso-erro">O painel está indisponível. Verifique se o servidor e o banco estão configurados.</p>;
  if (sessao.situacao === 'fora') return <Login key={sessao.aviso} api={api} configurado={sessao.configurado} inicial={sessao.aviso} aoEntrar={conta => setSessao({ situacao: 'dentro', conta })} />;

  const { conta } = sessao, abas = ABAS.filter(a => permite(conta, a.exige)), atual = abas.find(a => a.chave === chave) ?? abas[0];
  async function encerrarSessao() {
    if (!largar()) return;
    try { await api('equipe/sair', { metodo: 'POST' }); } catch { /* sessão já encerrada */ }
    sair('Você saiu do painel.');
  }
  return (
    <ProvedorPainel value={{ api, conta, pode: area => permite(conta, area), avisar, sujar, largar }}>
      <div className="painel-topo"><div><strong>Hiper · Administração</strong><small>{conta.name} · {conta.role === 'master' ? 'Master' : 'Restrito'}</small></div>
        <div className="acoes"><a className="btn btn-contorno btn-peq" href="/" target="_blank" rel="noopener">Ver site</a><button type="button" className="btn btn-contorno btn-peq" onClick={encerrarSessao}>Sair</button></div></div>
      <nav className="painel-abas" aria-label="Administração">{abas.map(a => <a key={a.chave} href={`#${a.chave}`} aria-current={a === atual ? 'page' : undefined} onClick={e => { if (!largar()) e.preventDefault(); }}>{a.titulo}</a>)}</nav>
      <Aviso id="msg" {...mensagem} />
      <div id="area"><atual.Tela key={atual.chave} /></div>
    </ProvedorPainel>
  );
}
