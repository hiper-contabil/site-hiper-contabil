// Campos da calculadora com máscara e os cartões de escolha.
import { useLayoutEffect, useRef } from 'react';
import { completarCasas, lerNumero, mascaraIss, mascaraMoeda } from '@/lib/calculadora/campos';

type Entrada = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { valor: string; aoMudar: (v: string) => void };

/** Valor em reais com os pontos de milhar entrando sozinhos, sem o cursor pular de lugar. */
export function CampoMoeda({ valor, aoMudar, ...resto }: Entrada) {
  const campo = useRef<HTMLInputElement>(null);
  const aDireita = useRef<number | null>(null); // quantos caracteres havia depois do cursor
  useLayoutEffect(() => {
    if (aDireita.current === null || !campo.current) return;
    const posicao = Math.max(0, valor.length - aDireita.current);
    campo.current.setSelectionRange(posicao, posicao);
    aDireita.current = null;
  });
  return (
    <input {...resto} ref={campo} inputMode="decimal" value={valor}
      onChange={e => { aDireita.current = e.target.value.length - (e.target.selectionStart ?? e.target.value.length); aoMudar(mascaraMoeda(e.target.value)); }}
      onBlur={() => aoMudar(completarCasas(valor))} />
  );
}

/** Alíquota de ISS. Ao clicar, um 0,00 some e outro valor fica selecionado, para ser substituído pelo que se digita. */
export function CampoIss({ valor, aoMudar, ...resto }: Entrada) {
  const eraZero = useRef(false);
  return (
    <input {...resto} inputMode="decimal" maxLength={5} placeholder="Ex.: 2,00" autoComplete="off" value={valor}
      onFocus={e => {
        const campo = e.currentTarget;
        eraZero.current = valor !== '' && lerNumero(valor) === 0;
        if (eraZero.current) aoMudar(''); else setTimeout(() => campo.select(), 0);
      }}
      onChange={e => aoMudar(mascaraIss(e.target.value))}
      onBlur={() => { aoMudar(valor === '' && eraZero.current ? '0,00' : completarCasas(valor)); eraZero.current = false; }} />
  );
}

interface PropsOpcao { id: string; nome: string; valor: string; marcado: boolean; aoMarcar: () => void; titulo: string; texto: string; selo?: string; alerta?: boolean }
export function Opcao({ id, nome, valor, marcado, aoMarcar, titulo, texto, selo, alerta }: PropsOpcao) {
  return (
    <label className="rt-caminho" htmlFor={id}><input type="radio" name={nome} id={id} value={valor} checked={marcado} onChange={aoMarcar} />
      <span><strong>{titulo}</strong><small>{texto}</small>{selo && <span className={`rt-selo${alerta ? ' rt-selo-alerta' : ''}`}>{selo}</span>}</span></label>
  );
}

export const Erro = ({ id, texto }: { id: string; texto: string }) => <p className="sim-erro" id={id} role="alert" hidden={!texto}>{texto}</p>;
