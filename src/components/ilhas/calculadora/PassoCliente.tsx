import { useState } from 'react';
import Aviso, { type DadosAviso } from './Aviso';
import { Erro } from './campos';
import Ico from '../Ico';
import { externo, linkWhatsApp } from '@/data/contato';
import { abrirRegistro, carregarPacote, ErroConsulta, type Registro } from '@/lib/calculadora/cadastro';
import { cnpjValido, mascaraCnpj, mascaraCodigo, soDigitos } from '@/lib/calculadora/campos';
import type { Empresa } from '@/lib/calculadora/empresa';
import { busca } from '@/lib/icones';

/** Motivo para a calculadora não servir a esta empresa, ou null se ela pode simular. */
function impedimento(d: Registro | null, cnpj: string): DadosAviso | null {
  if (!d) return {
    titulo: 'CNPJ e código não conferem',
    texto: 'Confira o CNPJ e o código do cliente: o código vai em toda a documentação que a Hiper Contábil envia para a sua empresa. A calculadora é exclusiva para clientes da Hiper. Se precisar, fale com a gente.',
    mensagem: `Olá! Tentei usar a Calculadora da Reforma Tributária com o CNPJ ${mascaraCnpj(cnpj)} e não consegui entrar.`,
  };
  if (d.t === 'SN') return {
    titulo: `${d.r} é do Simples Nacional`,
    texto: 'Empresas do Simples Nacional têm regras próprias na Reforma Tributária e não podem usar esta calculadora, feita para o Lucro Presumido e o Lucro Real. Fale com a Hiper para uma análise do seu caso.',
    mensagem: `Olá! Sou da empresa ${d.r} (Simples Nacional) e quero entender como a Reforma Tributária afeta o meu preço.`,
  };
  if (d.t !== 'LP' && d.t !== 'LR') return {
    titulo: `Calculadora não disponível para ${d.r}`,
    texto: 'A forma de tributação da sua empresa não é atendida por esta calculadora. Fale com a Hiper para uma análise do seu caso.',
    mensagem: `Olá! Sou da empresa ${d.r} e quero entender como a Reforma Tributária me afeta.`,
  };
  if (d.g === 'FORA') return {
    titulo: `A reforma para ${d.r} precisa de uma análise própria`,
    texto: `A atividade principal da empresa (${d.m}) tem regras diferentes da prestação de serviços com ISS, que é o que esta calculadora simula. Fale com a Hiper para uma análise do seu caso.`,
    mensagem: `Olá! Sou da empresa ${d.r} e quero entender como a Reforma Tributária afeta a minha atividade.`,
  };
  return null;
}

interface Props { oculto: boolean; campoCnpj: React.Ref<HTMLInputElement>; aoVoltar: () => void; aoEntrar: (e: Empresa) => void }

export default function PassoCliente({ oculto, campoCnpj, aoVoltar, aoEntrar }: Props) {
  const [cnpj, setCnpj] = useState('');
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState<DadosAviso | null>(null);
  const [consultando, setConsultando] = useState(false);
  const mudar = (gravar: (v: string) => void, valor: string) => { gravar(valor); setErro(''); setAviso(null); };

  async function consultar(e: React.SubmitEvent) {
    e.preventDefault();
    setAviso(null);
    const numeros = soDigitos(cnpj);
    if (!cnpjValido(numeros)) return setErro('Informe um CNPJ válido, com 14 números.');
    if (!(parseInt(codigo, 10) > 0)) return setErro('Informe o código do cliente na Hiper Contábil (até 5 números). Ele vai em toda a documentação que enviamos para a sua empresa.');
    if (!window.crypto?.subtle) return setErro('Seu navegador não permite a consulta. Atualize o navegador ou fale com a Hiper.');
    setErro(''); setConsultando(true);
    try {
      const d = await abrirRegistro(numeros, codigo), motivo = impedimento(d, numeros);
      if (motivo || !d) return setAviso(motivo);
      const { grupos } = await carregarPacote();
      aoEntrar({ anonima: false, nome: d.r, tributacao: d.t as Empresa['tributacao'], pc: d.pc, iss: d.iss, atividade: d.g, grupo: grupos[d.g] || { nome: 'Padrão (sem redução)', reducao: 0 } });
    } catch (x) {
      setErro((x instanceof ErroConsulta && x.message) || 'Não foi possível consultar agora. Tente de novo em instantes.');
    } finally { setConsultando(false); }
  }

  return (
    <form className="sim-passo" id="rt-1" hidden={oculto} noValidate onSubmit={consultar}>
      <div className="rt-periodo"><span className="mini-rot">Cliente Hiper</span><strong>Identifique a sua empresa</strong></div>
      <label htmlFor="rt-cnpj">CNPJ da empresa<input id="rt-cnpj" ref={campoCnpj} inputMode="numeric" autoComplete="off" maxLength={18} placeholder="00.000.000/0000-00" required value={cnpj} onChange={e => mudar(setCnpj, mascaraCnpj(e.target.value))} /></label>
      <label htmlFor="rt-codigo">Código do cliente na Hiper Contábil<input id="rt-codigo" inputMode="numeric" autoComplete="off" maxLength={14} placeholder="Ex.: 00123 ou 123" required value={codigo} onChange={e => mudar(setCodigo, mascaraCodigo(e.target.value))} /><small>É o número que identifica a sua empresa na Hiper (pode digitar com ou sem os zeros à esquerda). Ele vai em toda a documentação que a Hiper Contábil envia para a sua empresa. Não encontrou? <a id="rt-codigo-wa" {...externo} href={linkWhatsApp('Olá! Quero usar a Calculadora da Reforma Tributária e preciso do código da minha empresa.')}>Peça para a gente</a>.</small></label>
      <div className="acoes"><button className="btn btn-contorno" type="button" onClick={() => { setAviso(null); aoVoltar(); }}>Voltar</button><button className="btn btn-wa" type="submit" id="rt-consultar" disabled={consultando}><Ico d={busca} />Consultar empresa</button></div>
      <Erro id="rt-erro-1" texto={erro} />
      <Aviso id="rt-aviso" aviso={aviso} />
    </form>
  );
}
