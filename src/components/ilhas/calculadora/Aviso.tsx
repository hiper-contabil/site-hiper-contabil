import Ico from '../Ico';
import { externo, linkWhatsApp } from '@/data/contato';
import { balao } from '@/lib/icones';

export interface DadosAviso { titulo: string; texto: string; mensagem: string }

/** Situação que a calculadora não atende: explica e leva para o WhatsApp. */
export default function Aviso({ id, aviso }: { id: string; aviso: DadosAviso | null }) {
  return (
    <div className="rt-aviso" id={id} hidden={!aviso}>
      <strong>{aviso?.titulo}</strong>
      <p>{aviso?.texto}</p>
      <a className="btn btn-wa" {...externo} href={linkWhatsApp(aviso?.mensagem)}><Ico d={balao} />Falar com a Hiper</a>
    </div>
  );
}
