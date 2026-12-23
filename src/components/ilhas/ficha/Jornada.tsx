import { Erro, Marca, Nota } from './campos';
import { useFicha } from './contexto';
import { documentos, gruposDocumentos, type Dia } from '@/lib/ficha/esquema';

const HORARIOS: ['start' | 'breakOut' | 'back' | 'end', string][] = [['start', 'Entrada'], ['breakOut', 'Saída para intervalo'], ['back', 'Retorno do intervalo'], ['end', 'Saída']];

function Horarios() {
  const { dados, editavel, mudar } = useFicha(), semana = dados.schedule;
  const alterar = (i: number, parte: Partial<Dia>) => mudar({ schedule: semana.map((r, n) => (n === i ? { ...r, ...parte } : r)) }, [`jornada-${i}`, 'schedule']);
  function copiarSegunda() {
    const { start, breakOut, back, end, overnight } = semana[0];
    mudar({ schedule: semana.map((r, i) => (i && r.working ? { ...r, start, breakOut, back, end, overnight } : r)) });
  }
  return (
    <>
      <h3>Horário de trabalho</h3>
      <p className="nota">Desmarque os dias sem expediente. Informe os dois horários do intervalo quando houver.{editavel && <> <button type="button" className="link-acao" onClick={copiarSegunda}>Copiar os horários de segunda para os outros dias de trabalho</button></>}</p>
      <Erro de="schedule" /><Nota de="schedule" />
      <div className="jornada">{semana.map((r, i) => (
        <fieldset key={r.day}><legend>{r.day}</legend>
          <Marca id={`dia-${i}`} marcado={r.working} texto="Dia de trabalho" aoMudar={v => alterar(i, { working: v })} />
          {r.working && <>
            <div className="horas">{HORARIOS.map(([k, rotulo]) => <label key={k} htmlFor={`h-${i}-${k}`}><span>{rotulo}</span><input id={`h-${i}-${k}`} type="time" value={r[k]} disabled={!editavel} onChange={e => alterar(i, { [k]: e.target.value })} /></label>)}</div>
            <Marca marcado={r.overnight} texto="Saída no dia seguinte" aoMudar={v => alterar(i, { overnight: v })} />
            <Erro de={`jornada-${i}`} />
          </>}
        </fieldset>
      ))}</div>
    </>
  );
}

function Documentos() {
  const { dados, mudar } = useFicha(), marcados = dados.documents;
  return (
    <>
      <h3>Checklist de documentos</h3>
      <p className="nota">Marque os documentos que já preparou. O checklist não envia anexos; a entrega e as assinaturas são combinadas com a equipe. Os nomes informados aqui não são assinatura digital.</p>
      <Nota de="documents" />
      {documentos.map((grupo, i) => (
        <details key={gruposDocumentos[i]} className="grupo-doc" open={i === 0 || undefined}><summary>{gruposDocumentos[i]}</summary>
          {grupo.map(d => <Marca key={d} marcado={marcados.includes(d)} texto={d} aoMudar={v => mudar({ documents: v ? [...marcados, d] : marcados.filter(x => x !== d) })} />)}
        </details>
      ))}
    </>
  );
}

export default function Jornada() {
  const { dados, mudar } = useFicha();
  return (
    <>
      <Horarios />
      <Documentos />
      <div className="confirmar">
        <Marca marcado={dados.confirmed} texto="Conferi as informações preenchidas e estou pronto(a) para encaminhá-las à análise da Hiper." aoMudar={v => mudar({ confirmed: v }, ['confirmed'])} />
        <Erro de="confirmed" />
      </div>
    </>
  );
}
