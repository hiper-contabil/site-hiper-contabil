type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'id'> & { nome: string; rotulo: string; dica?: string; prefixo?: string };

/** Rótulo e campo de uma linha, para formulários lidos com FormData. */
export default function CampoTexto({ nome, rotulo, dica, prefixo = 'f', ...resto }: Props) {
  const id = `${prefixo}-${nome}`;
  return <label htmlFor={id}>{rotulo}<input id={id} name={nome} {...resto} />{dica && <small>{dica}</small>}</label>;
}
