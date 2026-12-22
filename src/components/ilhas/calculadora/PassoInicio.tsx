import Ico from '../Ico';
import { cadeadoFechado, calculadoraAberta, identidade, setaDireita } from '@/lib/icones';

interface Props { oculto: boolean; aoIdentificar: () => void; aoSimular: () => void }

export default function PassoInicio({ oculto, aoIdentificar, aoSimular }: Props) {
  return (
    <div className="sim-passo" id="rt-0" hidden={oculto}>
      <span className="mini-rot">Como você quer simular?</span>
      <div className="rt-entradas">
        <button className="rt-entrada rt-principal" type="button" id="rt-e-cliente" onClick={aoIdentificar}>
          <span className="rt-entrada-ico"><Ico d={identidade} /></span>
          <strong>Sou cliente Hiper e quero me identificar</strong>
          <small>Entre com o CNPJ e o código do cliente. Trazemos do nosso cadastro a tributação, o ramo de atividade e o ISS da sua empresa.</small>
          <span className="link-seta">Entrar com CNPJ e código <Ico d={setaDireita} /></span>
        </button>
        <button className="rt-entrada" type="button" id="rt-e-livre" onClick={aoSimular}>
          <span className="rt-entrada-ico"><Ico d={calculadoraAberta} /></span>
          <strong>Quero simular sem me identificar</strong>
          <small>Para clientes e não clientes. Você informa a forma de tributação, a atividade e o ISS, e nós aplicamos as reduções da lei.</small>
          <span className="link-seta">Simular com os meus dados <Ico d={setaDireita} /></span>
        </button>
      </div>
      <p className="rt-seguro"><Ico d={cadeadoFechado} />Na simulação sem identificação, nenhum dado da sua empresa sai do seu navegador.</p>
    </div>
  );
}
