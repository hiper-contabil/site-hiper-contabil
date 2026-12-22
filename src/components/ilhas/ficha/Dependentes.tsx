import { Erro, invalido, Marca, Nota } from './campos';
import { useFicha } from './contexto';
import { FINALIDADES, novoDependente, type Dependente } from '@/lib/ficha/esquema';

const LIMITE = 20;
const CAMPOS: ['name' | 'birth' | 'cpf' | 'relationship', string, string][] = [['name', 'Nome completo', 'text'], ['birth', 'Data de nascimento', 'date'], ['cpf', 'CPF', 'text'], ['relationship', 'Parentesco', 'text']];

export default function Dependentes() {
  const { dados, erros, editavel, mudar } = useFicha(), lista = dados.dependents;
  if (dados.hasDependents !== 'Sim') return null;
  const alterar = (i: number, parte: Partial<Dependente>, resolvido: string) => mudar({ dependents: lista.map((p, n) => (n === i ? { ...p, ...parte } : p)) }, [resolvido]);
  // ao remover, a numeração muda: os erros antigos já não apontam para o dependente certo
  const remover = (i: number) => mudar({ dependents: lista.filter((_, n) => n !== i) }, Object.keys(erros));

  return (
    <div className="bloco">
      <Erro de="dependents" /><Nota de="dependents" />
      {lista.map((p, i) => (
        <fieldset key={i}><legend>Dependente {i + 1}</legend>
          <div className="campos">{CAMPOS.map(([k, rotulo, tipo]) => {
            const chave = `dependente-${i}-${k}`, id = `d-${i}-${k}`;
            return <label key={k} htmlFor={id}><span>{rotulo}</span><input id={id} type={tipo} value={p[k]} maxLength={250} disabled={!editavel} {...invalido(erros, chave)} onChange={e => alterar(i, { [k]: e.target.value }, chave)} /><Erro de={chave} /></label>;
          })}</div>
          <div className="marcas">{FINALIDADES.map(([k, rotulo]) => <Marca key={k} marcado={p[k]} texto={rotulo} aoMudar={v => alterar(i, { [k]: v }, `dependente-${i}-purpose`)} />)}</div>
          <Erro de={`dependente-${i}-purpose`} />
          {editavel && <button type="button" className="link-acao perigo" onClick={() => remover(i)}>Remover dependente {i + 1}</button>}
        </fieldset>
      ))}
      {editavel && lista.length < LIMITE && <button type="button" className="btn btn-contorno btn-peq" onClick={() => mudar({ dependents: [...lista, novoDependente()] })}>Adicionar dependente</button>}
    </div>
  );
}
