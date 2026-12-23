// Peças de formulário da ficha: campo, caixa de marcar, erro e pedido de correção.
import { useFicha } from './contexto';
import type { Campo as Definicao } from '@/lib/ficha/esquema';

const NUMERICOS = ['cep', 'mobile', 'phone', 'nit', 'cpf'];

export function Erro({ de }: { de: string }) {
  const texto = useFicha().erros[de];
  return texto ? <small className="campo-erro" id={`erro-${de}`} role="alert">{texto}</small> : null;
}
export function Nota({ de }: { de: string }) {
  const texto = useFicha().notas[de];
  return texto ? <small className="campo-nota"><strong>Solicitação da equipe:</strong> {texto}</small> : null;
}
/** Atributos de acessibilidade de um campo com erro. */
export const invalido = (erros: Record<string, string>, chave: string) => (erros[chave] ? { 'aria-invalid': true, 'aria-describedby': `erro-${chave}` } : {});

export function Marca({ id, marcado, texto, aoMudar }: { id?: string; marcado: boolean; texto: string; aoMudar: (v: boolean) => void }) {
  return <label className="marca"><input id={id} type="checkbox" checked={marcado} disabled={!useFicha().editavel} onChange={e => aoMudar(e.target.checked)} /> <span>{texto}</span></label>;
}

export function Campo({ campo: c }: { campo: Definicao }) {
  const { dados, erros, editavel, mudar, conferir } = useFicha();
  const comum = {
    id: `c-${c.key}`, value: String(dados[c.key] ?? ''), disabled: !editavel || c.fixo, ...invalido(erros, c.key),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => mudar({ [c.key]: e.target.value }, [c.key]),
    onBlur: () => conferir(c.key),
  };
  const texto = !['number', 'date'].includes(c.type);
  return (
    <label className={c.type === 'textarea' ? 'largo' : ''} htmlFor={comum.id}>
      <span>{c.label}{c.required && <> <b aria-label="obrigatório">*</b></>}</span>
      {c.type === 'select' ? <select {...comum}><option value="">Selecione</option>{c.opcoes!.map(o => <option key={o}>{o}</option>)}</select>
        : c.type === 'textarea' ? <textarea {...comum} rows={4} maxLength={5000} />
          : <input {...comum} type={c.type} min={c.type === 'number' ? 0 : undefined} step={c.type === 'number' ? c.step || 1 : undefined}
              maxLength={texto ? 250 : undefined} inputMode={NUMERICOS.includes(c.key) ? 'numeric' : undefined} />}
      {c.dica && <small>{c.dica}</small>}
      <Erro de={c.key} /><Nota de={c.key} />
    </label>
  );
}
