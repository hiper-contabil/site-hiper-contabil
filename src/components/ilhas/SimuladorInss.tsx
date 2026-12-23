import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { calcularSalarioBase, emReais, type Resultado } from '@/lib/guia-inss';
import { aoDigitarValor, lerMascarado, mascararValor } from '@/lib/mascara-valor';

interface PropsCampo { id: string; rotulo: string; exemplo: string; children: React.ReactNode }

/** Campo de valor: os pontos entram ao digitar e os centavos, ao sair. */
function CampoValor({ id, rotulo, exemplo, children }: PropsCampo) {
  return (
    <label htmlFor={`ginss-${id}`}>{rotulo}
      <input id={`ginss-${id}`} name={id} inputMode="decimal" maxLength={16} autoComplete="off" placeholder={`Ex.: ${exemplo}`}
        onInput={aoDigitarValor}
        onBlur={e => { e.currentTarget.value = mascararValor(e.currentTarget.value, true); }}
        onFocus={e => { e.currentTarget.value = e.currentTarget.value.replace(/,00$/, ''); e.currentTarget.select(); }} />
      {children}
    </label>
  );
}

export default function SimuladorInss() {
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [erro, setErro] = useState('');
  const caixa = useRef<HTMLDivElement>(null);

  // mudou um valor: o resultado antigo some, para ninguém copiar número velho
  const limpar = () => { setResultado(null); setErro(''); };

  function calcular(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const campos = ['a', 'p', 'o'].map(nome => e.currentTarget.elements.namedItem(nome) as HTMLInputElement);
    campos.forEach(c => { c.value = mascararValor(c.value, true); });
    const [particulares, planos, comDesconto] = campos.map(c => lerMascarado(c.value));
    const novo = calcularSalarioBase(particulares, planos, comDesconto);
    flushSync(() => { setResultado(novo); setErro(novo ? '' : 'Digite quanto você recebeu no mês sem desconto de INSS, de particulares ou de planos de saúde.'); });
    if (novo) caixa.current?.scrollIntoView({ block: 'nearest' });
    else campos[0].focus();
  }

  return (
    <>
      <form className="sim-passo" id="ginss-f" noValidate onSubmit={calcular} onInput={limpar}>
        <CampoValor id="a" rotulo="Quanto você recebeu de pacientes ou clientes particulares? (R$)" exemplo="3.000,00">
          <small>Some todos os recibos de pessoas físicas no mês.</small>
        </CampoValor>
        <CampoValor id="p" rotulo="Quanto você recebeu de planos de saúde, sem desconto de INSS? (R$)" exemplo="2.000,00">
          <small>Só para médicos e dentistas, como pessoa física. Se não recebeu, deixe em branco.</small>
        </CampoValor>
        <CampoValor id="o" rotulo="Qual remuneração já teve INSS descontado? (R$)" exemplo="6.000,00">
          <small>Emprego, plantões, cooperativa. Informe a remuneração, não o valor do desconto. Se não teve, deixe em branco.</small>
          <small><strong>É servidor público?</strong> Não inclua o salário do cargo que desconta para a previdência própria. Ele não conta para o teto do INSS.</small>
        </CampoValor>
        <button className="btn btn-wa" type="submit">Calcular meu salário base</button>
        <p className="sim-erro" id="ginss-erro" role="alert" hidden={!erro}>{erro}</p>
      </form>
      <div id="ginss-res" className="ok" aria-live="polite" ref={caixa} hidden={!resultado}>
        <span className="tit" id="ginss-tit">{resultado?.titulo}</span>
        <b className="v" id="ginss-b" hidden={resultado?.base == null}>{resultado?.base != null && emReais(resultado.base)}</b>
        <p id="ginss-m">{resultado?.mensagem}</p>
        <table className="contas"><tbody id="ginss-t">
          {resultado?.linhas.map(l => <tr key={l.rotulo} className={l.total ? 't' : undefined}><td>{l.rotulo}</td><td className="n">{l.valor}</td></tr>)}
        </tbody></table>
      </div>
    </>
  );
}
