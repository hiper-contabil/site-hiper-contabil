import { useRef, useState } from 'react';
import Ico from './Ico';
import { externo, linkWhatsApp } from '@/data/contato';
import { solucoes } from '@/data/solucoes';
import { whatsapp } from '@/lib/icones';

const ASSUNTOS = [...solucoes.map(s => s.titulo), 'Abertura de empresa', 'Imposto de Renda Pessoa Física', 'Outro assunto'];
const VAZIO = { nome: '', telefone: '', assunto: '', mensagem: '' };

/** Monta a mensagem com os campos e abre a conversa pronta no WhatsApp. Nada é enviado pelo site. */
export default function FormularioContato() {
  const [campos, setCampos] = useState(VAZIO);
  const link = useRef<HTMLAnchorElement>(null);
  const ligar = (nome: keyof typeof VAZIO) => ({
    value: campos[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setCampos({ ...campos, [nome]: e.target.value }),
  });
  const { nome, telefone, assunto, mensagem } = Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.trim()])) as typeof VAZIO;
  const texto = 'Olá! Vim pelo site da Hiper Contábil.\n' +
    (nome && `Nome: ${nome}\n`) + (telefone && `Telefone: ${telefone}\n`) + (assunto && `Assunto: ${assunto}\n`) + (mensagem && `\n${mensagem}`);

  return (
    <form className="form" id="form-wa" onSubmit={e => { e.preventDefault(); link.current?.click(); }}>
      <div className="linha2">
        <label htmlFor="f-nome">Nome<input id="f-nome" name="nome" autoComplete="name" placeholder="Seu nome" {...ligar('nome')} /></label>
        <label htmlFor="f-tel">Telefone<input id="f-tel" name="tel" autoComplete="tel" inputMode="tel" placeholder="(27) 9 0000-0000" {...ligar('telefone')} /></label>
      </div>
      <label htmlFor="f-assunto">Assunto<select id="f-assunto" name="assunto" {...ligar('assunto')}><option value="">Selecione</option>{ASSUNTOS.map(a => <option key={a}>{a}</option>)}</select></label>
      <label htmlFor="f-msg">Mensagem<textarea id="f-msg" name="mensagem" placeholder="Conte rapidamente como podemos ajudar" {...ligar('mensagem')} /></label>
      <a className="btn btn-wa" id="enviar-wa" ref={link} href={linkWhatsApp(texto)} {...externo}><Ico d={whatsapp} />Enviar pelo WhatsApp</a>
    </form>
  );
}
