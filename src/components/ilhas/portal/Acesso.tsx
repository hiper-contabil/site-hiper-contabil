// Entrar, cadastrar a empresa e criar nova senha.
import { useState } from 'react';
import Aviso, { type Mensagem } from '../Aviso';
import CampoTexto from '../CampoTexto';
import { camposDe, mensagemDe, type Api } from '@/lib/api';
import { formatarCnpj } from '@/lib/ficha/esquema';

type Tela = 'entrar' | 'cadastrar' | 'redefinir';
export interface Empresa { company: string; cnpj: string; name: string }

const Campo = (p: React.ComponentProps<typeof CampoTexto>) => <CampoTexto prefixo="p" required {...p} />;
const CampoCnpj = () => <Campo nome="cnpj" rotulo="CNPJ" maxLength={18} autoComplete="username" autoCapitalize="characters" placeholder="00.000.000/0000-00" onBlur={e => { e.target.value = formatarCnpj(e.target.value); }} />;
const SenhaNova = ({ rotulo = 'Senha' }) => (
  <>
    <Campo nome="password" rotulo={rotulo} type="password" minLength={10} maxLength={128} autoComplete="new-password" dica="Use pelo menos 10 caracteres." />
    <Campo nome="confirm" rotulo="Confirmar senha" type="password" minLength={10} maxLength={128} autoComplete="new-password" />
  </>
);

const TELAS: Record<Tela, { titulo: string; texto: string; botao: string; campos: React.ReactNode; sucesso?: string; outras: [Tela, string][] }> = {
  entrar: {
    titulo: 'Portal do empregador', texto: 'Entre com o CNPJ e a senha para preencher, consultar e corrigir as fichas da empresa.', botao: 'Entrar',
    outras: [['cadastrar', 'Cadastrar empresa'], ['redefinir', 'Esqueci a senha']],
    campos: <><CampoCnpj /><Campo nome="password" rotulo="Senha" type="password" maxLength={128} autoComplete="current-password" /></>,
  },
  cadastrar: {
    titulo: 'Cadastrar empresa', texto: 'Depois do cadastro, a equipe da Hiper confere os dados e libera o acesso.', botao: 'Enviar cadastro',
    outras: [['entrar', 'Já tenho acesso']],
    sucesso: 'Cadastro recebido. A equipe da Hiper vai conferir os dados e liberar o acesso; depois é só entrar com o CNPJ e a senha.',
    campos: <>
      <CampoCnpj />
      <Campo nome="company" rotulo="Razão social" maxLength={250} autoComplete="organization" />
      <Campo nome="name" rotulo="Nome do responsável" maxLength={200} autoComplete="name" />
      <Campo nome="email" rotulo="E-mail de contato" type="email" maxLength={200} autoComplete="email" />
      <Campo nome="phone" rotulo="Telefone / WhatsApp" maxLength={30} inputMode="tel" autoComplete="tel" />
      <SenhaNova />
      <label className="sim-ok" htmlFor="p-aceite"><input type="checkbox" id="p-aceite" name="aceite" required /> <span>Li a <a href="/privacidade" target="_blank">política de privacidade</a> e declaro que represento esta empresa.</span></label>
    </>,
  },
  redefinir: {
    titulo: 'Criar nova senha', texto: 'Peça um código à Hiper pelo WhatsApp ou telefone. Ele vale por 24 horas.', botao: 'Salvar nova senha',
    outras: [['entrar', 'Voltar para o login']],
    sucesso: 'Senha alterada. Entre com a nova senha.',
    campos: <><CampoCnpj /><Campo nome="codigo" rotulo="Código recebido" maxLength={40} autoComplete="one-time-code" autoCapitalize="characters" /><SenhaNova rotulo="Nova senha" /></>,
  },
};

const Apresentacao = () => (
  <div><span className="eyebrow">Departamento pessoal</span><h2 style={{ marginTop: 12 }}>Ficha de admissão online</h2>
    <p className="portal-texto">Para funcionário, menor aprendiz ou estagiário. Preencha em etapas, salve quando quiser e acompanhe a análise.</p>
    <ul className="portal-lista"><li>Empresa, colaborador e endereço</li><li>Contrato, remuneração e benefícios</li><li>Dependentes e jornada de trabalho</li><li>Conferência e checklist de documentos</li></ul>
    <div className="acoes"><a className="btn btn-contorno btn-peq" href="/formularios?previa=1">Ver o formulário</a><a className="btn btn-contorno btn-peq" href="/modelos/ficha-admissao-funcionario.docx" download>Baixar em Word</a></div></div>
);

export default function Acesso({ api, inicial, aoEntrar }: { api: Api; inicial?: Mensagem; aoEntrar: (e: Empresa) => void }) {
  const [tela, setTela] = useState<Tela>('entrar');
  const [mensagem, setMensagem] = useState<Mensagem>(inicial ?? { texto: '' });
  const [enviando, setEnviando] = useState(false);
  const t = TELAS[tela];
  const trocar = (nova: Tela, m: Mensagem = { texto: '' }) => { setTela(nova); setMensagem(m); };

  async function enviar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const { confirm, aceite, ...d } = camposDe(e.currentTarget);
    if (confirm !== undefined && d.password !== confirm) return setMensagem({ texto: 'As senhas não são iguais.', tipo: 'erro' });
    setEnviando(true); setMensagem({ texto: 'Aguarde…' });
    try {
      const r = await api<{ empresa: Empresa }>(tela, { metodo: 'POST', dados: tela === 'cadastrar' ? { ...d, aceite: !!aceite } : d });
      if (tela === 'entrar') aoEntrar(r.empresa); else trocar('entrar', { texto: t.sucesso!, tipo: 'ok' });
    } catch (x) { setMensagem({ texto: mensagemDe(x), tipo: 'erro' }); } finally { setEnviando(false); }
  }

  return (
    <div className="portal-grade">
      <Apresentacao />
      <form className="form" id="form-acesso" key={tela} onSubmit={enviar}>
        <h3>{t.titulo}</h3><p className="nota">{t.texto}</p>
        {t.campos}
        <Aviso id="acesso-msg" {...mensagem} />
        <button className="btn btn-wa" type="submit" disabled={enviando}>{t.botao}</button>
        <div className="portal-links">{t.outras.map(([k, rotulo]) => <button key={k} type="button" className="link-acao" onClick={() => trocar(k)}>{rotulo}</button>)}</div>
        <p className="nota">Esta área é separada do Portal do Cliente (Nibo).</p>
      </form>
    </div>
  );
}
