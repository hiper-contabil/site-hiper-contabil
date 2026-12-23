import { useEffect, useState } from 'react';
import Ico from './Ico';
import { contato, SITE } from '@/data/contato';
import { emProducao } from '@/lib/navegador';
import { setaDireita } from '@/lib/icones';

const AREAS = ['Contábil', 'Fiscal e tributário', 'Departamento pessoal', 'Legalização / societário', 'BPO financeiro', 'Imposto de Renda Pessoa Física', 'Atendimento e administrativo', 'Estágio', 'Outra'];

/** Currículo enviado ao e-mail da Hiper pelo FormSubmit, com o arquivo anexado. */
export default function FormularioCurriculo() {
  const [retorno, setRetorno] = useState(`${SITE}/obrigado`);
  const [previa, setPrevia] = useState(false);
  // volta para o mesmo endereço em que a pessoa estava (domínio próprio ou pages.dev)
  useEffect(() => { if (location.protocol === 'https:') setRetorno(`${location.origin}/obrigado`); }, []);

  return (
    <form className="form" id="form-cv" action={`https://formsubmit.co/${contato.email}`} method="POST" encType="multipart/form-data"
      onSubmit={e => { if (!emProducao()) { e.preventDefault(); setPrevia(true); } }}>
      <input type="hidden" name="_subject" value="Novo currículo pelo site — Trabalhe conosco" />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_captcha" value="false" />
      <input type="hidden" name="_next" value={retorno} />
      <input type="text" name="_honey" style={{ display: 'none' }} tabIndex={-1} autoComplete="off" />
      <div className="linha2">
        <label htmlFor="cv-nome">Nome completo<input id="cv-nome" name="Nome" autoComplete="name" required /></label>
        <label htmlFor="cv-email">E-mail<input id="cv-email" name="E-mail" type="email" autoComplete="email" required /></label>
      </div>
      <div className="linha2">
        <label htmlFor="cv-tel">Telefone / WhatsApp<input id="cv-tel" name="Telefone" autoComplete="tel" inputMode="tel" required /></label>
        <label htmlFor="cv-cidade">Cidade<input id="cv-cidade" name="Cidade" autoComplete="address-level2" /></label>
      </div>
      <label htmlFor="cv-area">Área de interesse<select id="cv-area" name="Área de interesse" required><option value="">Selecione</option>{AREAS.map(a => <option key={a}>{a}</option>)}</select></label>
      <label htmlFor="cv-link"><span>LinkedIn <span className="opc">· opcional</span></span><input id="cv-link" name="LinkedIn" inputMode="url" placeholder="linkedin.com/in/seu-perfil" /></label>
      <label htmlFor="cv-msg">Conte um pouco sobre você<textarea id="cv-msg" name="Mensagem" /></label>
      <label htmlFor="cv-arq" className="arquivo">Currículo (PDF ou Word, até 5 MB)<input id="cv-arq" name="attachment" type="file" accept=".pdf,.doc,.docx" required /></label>
      <label className="sim-ok" htmlFor="cv-lgpd"><input type="checkbox" id="cv-lgpd" required /> <span>Autorizo a Hiper Contábil a guardar meus dados e meu currículo para processos seletivos, conforme a <a href="/privacidade" target="_blank">política de privacidade</a>.</span></label>
      <button className="btn btn-wa" type="submit"><Ico d={setaDireita} />Enviar currículo</button>
      <p className="sim-erro" id="cv-aviso" role="status" hidden={!previa}>Prévia: no site publicado, o currículo será enviado por e-mail para a Hiper.</p>
    </form>
  );
}
