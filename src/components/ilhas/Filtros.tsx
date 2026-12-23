interface Props { opcoes: string[]; atual: string; aoEscolher: (opcao: string) => void; id?: string; rotulo: string }

/** Botões de categoria, um marcado por vez. */
export default function Filtros({ opcoes, atual, aoEscolher, id, rotulo }: Props) {
  return (
    <div className="filtros" id={id} role="group" aria-label={rotulo}>
      {opcoes.map(o => <button key={o} type="button" className="filtro" aria-pressed={o === atual} onClick={() => aoEscolher(o)}>{o}</button>)}
    </div>
  );
}
