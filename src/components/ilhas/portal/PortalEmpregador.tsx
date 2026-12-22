// Portal do empregador (/formularios): acesso, lista de fichas e preenchimento.
import { useEffect, useRef, useState } from 'react';
import Acesso, { type Empresa } from './Acesso';
import ListaFichas from './ListaFichas';
import type { Mensagem } from '../Aviso';
import FichaAdmissao, { type ControleFicha } from '../ficha/FichaAdmissao';
import type { Registro } from '../ficha/tipos';
import { criarApi, mensagemDe } from '@/lib/api';
import { fichaEmBranco, formatarCnpj } from '@/lib/ficha/esquema';

const ENDERECO = '/formularios';
const parametro = (nome: string) => new URLSearchParams(location.search).get(nome);
const modelo: Registro = { id: '', protocol: '', status: 'em_preenchimento', revision: 0, updated: '', data: fichaEmBranco() };

const Previa = () => (
  <>
    <p className="aviso aviso-info">Esta é uma prévia para consulta. Para preencher e salvar, <a href={ENDERECO}>acesse sua conta</a>.</p>
    <FichaAdmissao registro={modelo} previa />
  </>
);

type Tela = { nome: 'carregando' } | { nome: 'lista'; erro?: string } | { nome: 'ficha'; registro: Registro };

function Portal() {
  const [verificado, setVerificado] = useState(false);
  const [empresa, setEmpresa] = useState<Empresa | null>(null);
  const [aviso, setAviso] = useState<Mensagem>();
  const [tela, setTela] = useState<Tela>({ nome: 'carregando' });
  const [visita, setVisita] = useState(0); // muda a cada volta à lista, para buscar de novo
  const ficha = useRef<ControleFicha>(null);

  // com uma ficha aberta, a sessão expirada só mostra o erro: o que foi digitado continua na tela
  const [api] = useState(() => criarApi('/api/empresa/', () => { if (!ficha.current) sair('Sua sessão expirou. Entre novamente.'); }));

  function sair(texto: string) { setEmpresa(null); setAviso({ texto }); setTela({ nome: 'carregando' }); }
  function mostrarLista(erro?: string) { setVisita(n => n + 1); setTela({ nome: 'lista', erro }); }

  /** Mostra o que o endereço pede: a ficha (?ficha=…) ou a lista. */
  async function abrir() {
    const id = parametro('ficha');
    if (!id) return mostrarLista();
    setTela({ nome: 'carregando' });
    try { setTela({ nome: 'ficha', registro: await api<Registro>(`fichas/${id}`) }); }
    catch (x) { history.replaceState(null, '', ENDERECO); mostrarLista(mensagemDe(x)); }
  }
  const irPara = (endereco: string) => { history.pushState(null, '', endereco); abrir(); };
  const podeSair = async () => !ficha.current || ficha.current.encerrar();

  useEffect(() => {
    api<{ autenticado: boolean; empresa: Empresa }>('sessao')
      .then(s => { if (s.autenticado) setEmpresa(s.empresa); })
      .catch(() => setAviso({ texto: 'O portal está indisponível no momento. Tente mais tarde ou baixe a ficha em Word.', tipo: 'erro' }))
      .finally(() => setVerificado(true));
  }, []);
  useEffect(() => {
    if (!empresa) return;
    abrir();
    window.addEventListener('popstate', abrir);
    return () => window.removeEventListener('popstate', abrir);
  }, [empresa]);

  async function encerrarSessao() {
    if (!await podeSair()) return;
    try { await api('sair', { metodo: 'POST' }); } catch { /* sessão já encerrada */ }
    history.replaceState(null, '', ENDERECO);
    sair('Você saiu da conta.');
  }

  if (!verificado) return <p className="nota" role="status">Carregando…</p>;
  if (!empresa) return <Acesso key={aviso?.texto} api={api} inicial={aviso} aoEntrar={setEmpresa} />;
  return (
    <>
      <div className="portal-topo"><div><strong>{empresa.company}</strong><small>{formatarCnpj(empresa.cnpj)} · {empresa.name}</small></div><button type="button" className="btn btn-contorno btn-peq" onClick={encerrarSessao}>Sair</button></div>
      {tela.nome === 'carregando' && <p className="nota" role="status">Carregando…</p>}
      {tela.nome === 'lista' && <ListaFichas key={visita} api={api} inicial={tela.erro} aoAbrir={id => irPara(`?ficha=${id}`)} />}
      {tela.nome === 'ficha' && <>
        <p><button type="button" className="link-acao" onClick={async () => { if (await podeSair()) irPara(ENDERECO); }}>← Voltar às fichas da empresa</button></p>
        <FichaAdmissao key={tela.registro.id} ref={ficha} registro={tela.registro} api={api} />
      </>}
    </>
  );
}

export default function PortalEmpregador() {
  return parametro('previa') !== null ? <Previa /> : <Portal />;
}
