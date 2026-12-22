import { usePainel } from './contexto';
import CampoTexto from '../CampoTexto';
import { camposDe, mensagemDe } from '@/lib/api';

export default function MinhaSenha() {
  const { api, avisar } = usePainel();
  async function salvar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget, d = camposDe(formulario);
    if (d.nova !== d.confirm) return avisar('As senhas não são iguais.', 'erro');
    try { await api('equipe/senha', { metodo: 'POST', dados: d }); formulario.reset(); avisar('Senha alterada. As outras sessões foram encerradas.', 'ok'); }
    catch (x) { avisar(mensagemDe(x), 'erro'); }
  }
  return (
    <form className="form painel-login" onSubmit={salvar}>
      <h1>Minha senha</h1>
      <CampoTexto nome="atual" rotulo="Senha atual" type="password" required maxLength={128} autoComplete="current-password" />
      <CampoTexto nome="nova" rotulo="Nova senha (10 ou mais caracteres)" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
      <CampoTexto nome="confirm" rotulo="Confirmar nova senha" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
      <button className="btn btn-wa">Alterar senha</button>
    </form>
  );
}
