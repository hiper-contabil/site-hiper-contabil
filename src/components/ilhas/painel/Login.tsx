import { useState } from 'react';
import type { Conta } from './contexto';
import Aviso, { type Mensagem } from '../Aviso';
import CampoTexto from '../CampoTexto';
import { camposDe, mensagemDe, type Api } from '@/lib/api';

interface Props { api: Api; configurado: boolean; inicial?: string; aoEntrar: (c: Conta) => void }

/** Entrada da equipe. Sem nenhum usuário cadastrado, cria o Master principal com o código de instalação. */
export default function Login({ api, configurado, inicial = '', aoEntrar }: Props) {
  const [mensagem, setMensagem] = useState<Mensagem>({ texto: inicial });
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = camposDe(e.currentTarget);
    if (!configurado && d.password !== d.confirm) return setMensagem({ texto: 'As senhas não são iguais.', tipo: 'erro' });
    setEnviando(true); setMensagem({ texto: 'Aguarde…' });
    try { aoEntrar((await api<{ conta: Conta }>(configurado ? 'equipe/entrar' : 'equipe/primeiro-acesso', { metodo: 'POST', dados: d })).conta); }
    catch (x) { setMensagem({ texto: mensagemDe(x), tipo: 'erro' }); setEnviando(false); }
  }

  const email = <CampoTexto nome="email" rotulo="E-mail" type="email" required maxLength={200} autoComplete="username" />;
  return (
    <form className="form painel-login" onSubmit={enviar}>
      {configurado ? <>
        <h1>Área restrita</h1><p className="nota">Acesso exclusivo da equipe Hiper.</p>
        {email}
        <CampoTexto nome="password" rotulo="Senha" type="password" required maxLength={128} autoComplete="current-password" />
      </> : <>
        <h1>Criar acesso administrativo</h1><p className="nota">Cadastre o Master principal com o código de instalação definido no Cloudflare.</p>
        <CampoTexto nome="codigo" rotulo="Código de instalação" type="password" required maxLength={200} autoComplete="off" />
        <CampoTexto nome="name" rotulo="Seu nome" required maxLength={100} autoComplete="name" />
        {email}
        <CampoTexto nome="password" rotulo="Senha" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
        <CampoTexto nome="confirm" rotulo="Confirmar senha" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
        <p className="nota">Use pelo menos 10 caracteres.</p>
      </>}
      <Aviso id="msg" {...mensagem} />
      <button className="btn btn-wa" type="submit" disabled={enviando}>{configurado ? 'Entrar' : 'Criar acesso'}</button>
    </form>
  );
}
