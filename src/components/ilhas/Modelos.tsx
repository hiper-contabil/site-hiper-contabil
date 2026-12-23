import { useState } from 'react';
import Filtros from './Filtros';
import Ico from './Ico';
import { modelos, type Modelo } from '@/data/modelos';
import { semAcento, unicos } from '@/lib/formato';
import { baixar } from '@/lib/icones';

const TODOS = 'Todos';
const categorias = [TODOS, ...unicos(modelos.map(m => m.categoria))];

const Documento = ({ titulo, descricao, formato, arquivo }: Modelo) => (
  <div className="doc">
    <span className={`fmt ${formato.toLowerCase()}`}>{formato}</span>
    <div><h3>{titulo}</h3><p>{descricao}</p></div>
    <a className="btn btn-contorno btn-peq" href={`/modelos/${arquivo}`} download><Ico d={baixar} />Baixar</a>
  </div>
);

/** Busca, filtro e lista de modelos. "children" fica entre os filtros e a lista (convite da ficha online). */
export default function Modelos({ children }: { children?: React.ReactNode }) {
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState(TODOS);
  const lista = modelos.filter(m => (categoria === TODOS || m.categoria === categoria) && semAcento(`${m.titulo} ${m.descricao} ${m.categoria}`).includes(semAcento(busca)));
  return (
    <>
      <div className="busca"><label className="sr-only" htmlFor="busca-modelos">Buscar modelo</label><input id="busca-modelos" type="search" placeholder="Buscar modelo, por exemplo: recibo, IRPF, férias" value={busca} onChange={e => setBusca(e.target.value)} /></div>
      <Filtros id="filtros-modelos" rotulo="Filtrar por categoria" opcoes={categorias} atual={categoria} aoEscolher={setCategoria} />
      {children}
      <div className="docs" id="modelos-todos">
        {lista.length ? lista.map(m => <Documento key={m.arquivo} {...m} />) : <p className="nota">Nenhum modelo encontrado. Peça o documento que você precisa pelo WhatsApp.</p>}
      </div>
    </>
  );
}
