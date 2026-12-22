import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import type { Registro } from './tipos';
import { FINALIDADES, formatarCnpj, secoes, situacoes, visivel, type Dependente, type Dia } from '@/lib/ficha/esquema';
import { dataBR, dataHora } from '@/lib/formato';

type Linha = [string, string];
const Tabela = ({ linhas }: { linhas: Linha[] }) => <table><tbody>{linhas.map(([a, b]) => <tr key={a}><th>{a}</th><td>{b}</td></tr>)}</tbody></table>;

const descreverDependente = (p: Dependente, n: number): Linha =>
  [`Dependente ${n + 1}`, `${p.name} · ${dataBR(p.birth)} · CPF ${p.cpf} · ${p.relationship} · ${FINALIDADES.filter(([k]) => p[k]).map(x => x[1]).join(', ')}`];
const descreverDia = (r: Dia): Linha =>
  [r.day, `${r.start} às ${r.end}${r.overnight ? ' (dia seguinte)' : ''}${r.breakOut ? ` · intervalo ${r.breakOut} às ${r.back}` : ''}`];

/** Versão para papel ou PDF, com espaço para assinaturas. Fica escondida na tela (styles/portal.css). */
export default function Impressao({ registro: reg }: { registro: Registro }) {
  const d = reg.data;
  return createPortal(
    <div id="impressao">
      <h1>Ficha de admissão — Hiper Contábil</h1>
      <p>{reg.protocol} · {situacoes[reg.status]} · {dataHora(reg.updated)}</p>
      {reg.employer && <p>{reg.employer.company} · CNPJ {formatarCnpj(reg.employer.cnpj)}</p>}
      {secoes.map((s, i) => (
        <Fragment key={s.titulo}>
          <h2>{s.titulo}</h2>
          <Tabela linhas={s.campos.filter(c => visivel(c, d)).map(c => [c.label, (c.type === 'date' ? dataBR(d[c.key] as string) : String(d[c.key] ?? '')) || '—'])} />
          {i === 4 && d.dependents.length > 0 && <Tabela linhas={d.dependents.map(descreverDependente)} />}
        </Fragment>
      ))}
      <h2>Horário de trabalho</h2><Tabela linhas={d.schedule.filter(r => r.working).map(descreverDia)} />
      <h2>Documentos preparados</h2><p>{d.documents.join('; ') || 'Nenhum marcado'}</p>
      <div className="assinaturas"><span>Empresa</span><span>Trabalhador(a)</span></div>
    </div>,
    document.body,
  );
}
