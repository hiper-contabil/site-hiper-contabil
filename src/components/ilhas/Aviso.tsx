export type TipoAviso = 'info' | 'ok' | 'erro';
export interface Mensagem { texto: string; tipo?: TipoAviso }

export default function Aviso({ texto, tipo = 'info', id }: Mensagem & { id?: string }) {
  return <p id={id} className={`aviso aviso-${tipo}`} role="status" hidden={!texto}>{texto}</p>;
}
