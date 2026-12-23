// Campos usados nos formulários do painel.
export const Selecao = ({ nome, rotulo, opcoes, inicial }: { nome: string; rotulo: string; opcoes: [string, string][]; inicial?: string }) => (
  <label htmlFor={`f-${nome}`}>{rotulo}<select id={`f-${nome}`} name={nome} defaultValue={inicial}>{opcoes.map(([k, r]) => <option key={k} value={k}>{r}</option>)}</select></label>
);
export const Caixa = ({ nome, rotulo, inicial }: { nome: string; rotulo: string; inicial?: boolean }) => (
  <label className="marca"><input type="checkbox" name={nome} defaultChecked={inicial} /> <span>{rotulo}</span></label>
);
export const Texto = ({ nome, rotulo, dica, inicial, ...resto }: { nome: string; rotulo: string; dica?: string; inicial?: string; rows: number; maxLength: number }) => (
  <label htmlFor={`f-${nome}`}>{rotulo}<textarea id={`f-${nome}`} name={nome} defaultValue={inicial} {...resto} />{dica && <small>{dica}</small>}</label>
);
export const Carregando = ({ falhou }: { falhou: boolean }) => (falhou ? null : <p className="nota">Carregando…</p>);

/** Data de hoje no fuso do escritório (aaaa-mm-dd). */
export const hoje = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date());
