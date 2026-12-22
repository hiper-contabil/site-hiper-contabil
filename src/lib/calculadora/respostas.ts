// Monta a resposta de cada pergunta: conta principal, conta de comparação e os textos.
import { porcento, reaisComCentavos as brl } from '../formato.ts';
import { criarContas, type Aliquotas, type Conta, type Contas } from './contas.ts';
import { naoCumulativo, TRIBUTACOES, type Empresa } from './empresa.ts';
import { pedeFaturamento, perguntaDe, quando, type ChavePergunta, type Periodo } from './perguntas.ts';

export interface Entrada {
  pergunta: ChavePergunta;
  periodo: Periodo | null;
  valor: number;
  /** ISS em %. */
  iss: number;
  faturamento: number | null;
  /** Reajuste pretendido em % (só na pergunta "repasse"). */
  reajuste: number | null;
}
interface Resposta {
  hoje: Conta;
  nova: Conta;
  principal: Conta;
  outra: Conta;
  rotulo: string;
  destaque: string;
  explicacao: string;
  emUmAno?: string;
  /** Frase que vai na mensagem do WhatsApp. */
  resumo: string;
  comparacao?: { rotulo: string; texto: string };
}
export interface Resultado extends Resposta { comparacao: { rotulo: string; texto: string }; informado: string; nota: string; mensagem: string; entrada: Entrada; aliquotas: Aliquotas }

const IMPOSTOS = { 2026: 'PIS, COFINS e ISS', 2027: 'CBS, IBS e ISS' };
const nulo = (v: number) => Math.abs(v) < 0.005; // menos de meio centavo: não mudou
const maisOuMenos = (v: number) => (v > 0 ? 'a mais' : 'a menos');
const comSinal = (v: number) => (nulo(v) ? brl(0) : `${v < 0 ? '− ' : '+ '}${brl(Math.abs(v))}`);
const variacao = (nova: Conta, hoje: Conta) => (nova.total / hoje.total - 1) * 100;

type Calculo = Omit<Entrada, 'iss'> & { iss: number; c: Contas };

/** Perguntas com período: a principal é a do período escolhido e a outra serve de comparação. */
function porPeriodo(periodo: Periodo | null, hoje: Conta, nova: Conta) {
  const ate2026 = periodo === '2026';
  const seFosse = ate2026 ? 'Se fosse a partir de 01/01/2027' : 'Se fosse até 31/12/2026';
  return { principal: ate2026 ? hoje : nova, outra: ate2026 ? nova : hoje, per: (ate2026 ? '2026' : '2027') as Periodo, seFosse, rotuloComparacao: `Para comparar: ${seFosse.toLowerCase().replace('se fosse ', '')}` };
}

const RESPOSTAS: Record<ChavePergunta, (x: Calculo) => Resposta> = {
  // mesma condição nos dois períodos: o mesmo valor cobrado do cliente
  fica({ valor, iss, periodo, c }) {
    const hoje = c.hoje(valor, iss), nova = c.nova(valor, iss);
    const { principal, outra, per, seFosse, rotuloComparacao } = porPeriodo(periodo, hoje, nova), d = outra.liquido - principal.liquido;
    return {
      hoje, nova, principal, outra, rotulo: 'Fica para a sua empresa', destaque: brl(principal.liquido),
      explicacao: `Cobrando ${brl(valor)} do cliente ${quando(per)}, ${brl(principal.total - principal.liquido)} vão para os impostos sobre o faturamento (${IMPOSTOS[per]}).`,
      comparacao: { rotulo: rotuloComparacao, texto: `${seFosse}, cobrando os mesmos ${brl(valor)}, ficariam ${brl(outra.liquido)} para a empresa${nulo(d) ? ' (o mesmo valor).' : ` (${brl(Math.abs(d))} ${maisOuMenos(d)}).`}` },
      resumo: `cobrando ${brl(valor)} ${quando(per)}, ficam ${brl(principal.liquido)} para a empresa`,
    };
  },
  // mesma condição nos dois períodos: o mesmo valor que fica para a empresa
  cobrar({ valor, iss, periodo, c }) {
    const hoje = c.hojeParaSobrar(valor, iss), nova = c.novaParaSobrar(valor, iss);
    const { principal, outra, per, seFosse, rotuloComparacao } = porPeriodo(periodo, hoje, nova), d = outra.total - principal.total;
    return {
      hoje, nova, principal, outra, rotulo: `Cobre do seu cliente ${quando(per)}`, destaque: brl(principal.total),
      explicacao: `para ficar com ${brl(valor)} depois de todos os impostos sobre o faturamento (${IMPOSTOS[per]}).`,
      comparacao: { rotulo: rotuloComparacao, texto: `${seFosse}, para ficar com os mesmos ${brl(valor)}, você cobraria ${brl(outra.total)}${nulo(d) ? ' (o mesmo valor).' : ` (${brl(Math.abs(d))} ${maisOuMenos(d)}).`}` },
      resumo: `para ficar com ${brl(valor)}, cobrar ${brl(principal.total)} ${quando(per)}`,
    };
  },
  manter({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.novaParaSobrar(hoje.liquido, iss), d = nova.total - hoje.total;
    return {
      hoje, nova, principal: nova, outra: hoje, rotulo: 'A partir de 01/01/2027, cobre', destaque: brl(nova.total),
      explicacao: `para continuar ficando com ${brl(hoje.liquido)}, como hoje ao cobrar ${brl(valor)}. ${nulo(d) ? 'O valor cobrado não muda.' : `São ${brl(Math.abs(d))} (${porcento(Math.abs(d) / hoje.total * 100)}) ${maisOuMenos(d)} que hoje.`}`,
      resumo: `hoje cobro ${brl(valor)}; a partir de 2027 devo cobrar ${brl(nova.total)}`,
    };
  },
  // Contrato em andamento: tira PIS, COFINS e ISS do valor de hoje, chega ao que fica para a
  // empresa e, a partir dele, monta o valor de 2027 com ISS, CBS e IBS (mesma conta de "manter").
  ajuste({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.novaParaSobrar(hoje.liquido, iss), v = variacao(nova, hoje);
    return {
      hoje, nova, principal: nova, outra: hoje, rotulo: 'Novo valor do contrato a partir de 01/01/2027', destaque: brl(nova.total),
      explicacao: `Do contrato de ${brl(valor)} saem o PIS e a COFINS (${brl(hoje.pc)}) e entram a CBS (${brl(nova.cbs)}) e o IBS (${brl(nova.ibs)}). O ISS continua. ${nulo(v) ? 'O valor do contrato não muda' : `O contrato passa para ${brl(nova.total)} (${v > 0 ? '+' : '−'}${porcento(Math.abs(v))})`}, e continuam ficando ${brl(hoje.liquido)} para a empresa.`,
      resumo: `meu contrato de ${brl(valor)} deve passar para ${brl(nova.total)} a partir de 2027, trocando PIS e COFINS por CBS e IBS`,
    };
  },
  // mesmo faturamento nos dois períodos
  impostos({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.nova(valor, iss);
    const agora = hoje.total - hoje.liquido, depois = nova.total - nova.liquido, d = depois - agora;
    return {
      hoje, nova, principal: nova, outra: hoje, rotulo: 'Impostos por mês a partir de 01/01/2027', destaque: brl(depois),
      explicacao: `Faturando ${brl(valor)} por mês, hoje você paga ${brl(agora)} de PIS, COFINS e ISS. A partir de 01/01/2027, com o mesmo faturamento, passa a pagar ${brl(depois)} de CBS, IBS e ISS${nulo(d) ? ', o mesmo valor.' : `: ${brl(Math.abs(d))} ${maisOuMenos(d)} por mês.`}`,
      emUmAno: `Em um ano: ${brl(agora * 12)} hoje e ${brl(depois * 12)} a partir de 2027${nulo(d) ? '.' : ` (${brl(Math.abs(d * 12))} ${maisOuMenos(d)} em impostos).`}`,
      resumo: `faturando ${brl(valor)} por mês, pago ${brl(agora)} de impostos hoje e vou pagar ${brl(depois)} a partir de 2027`,
    };
  },
  reajuste({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.novaParaSobrar(hoje.liquido, iss), v = variacao(nova, hoje);
    return {
      hoje, nova, principal: nova, outra: hoje,
      rotulo: nulo(v) ? 'Você não precisa reajustar o preço' : v > 0 ? 'Reajuste necessário a partir de 01/01/2027' : 'Em 2027 você pode até reduzir o preço',
      destaque: nulo(v) ? porcento(0) : `${v > 0 ? '+ ' : '− '}${porcento(Math.abs(v))}`,
      explicacao: `Aplicando esse percentual a toda a sua tabela de preços e aos seus contratos, o que fica para a empresa depois dos impostos continua igual ao de hoje. Exemplo: um serviço de ${brl(hoje.total)} hoje passa a ${brl(nova.total)} a partir de 01/01/2027, e continuam ficando ${brl(hoje.liquido)} para a empresa.`,
      resumo: `para não perder dinheiro em 2027, meu reajuste precisa ser de ${porcento(v)}`,
    };
  },
  repasse({ valor, iss, faturamento, reajuste, c }) {
    const r = reajuste ?? 0, precoNovo = valor * (1 + r / 100);
    const hoje = c.hoje(valor, iss), nova = c.nova(precoNovo, iss), necessaria = c.novaParaSobrar(hoje.liquido, iss), d = nova.liquido - hoje.liquido;
    return {
      hoje, nova, principal: nova, outra: hoje,
      rotulo: nulo(d) ? 'Com esse reajuste, você ganha o mesmo que hoje' : d < 0 ? 'Com esse reajuste, você deixa de ganhar por nota' : 'Com esse reajuste, você ganha a mais por nota',
      destaque: comSinal(d),
      explicacao: `Reajustando ${porcento(r)}, o preço passa de ${brl(valor)} para ${brl(precoNovo)} e ficam ${brl(nova.liquido)} para a empresa, contra ${brl(hoje.liquido)} hoje. Para ganhar o mesmo que hoje, o reajuste precisaria ser de ${porcento(variacao(necessaria, hoje))} (preço de ${brl(necessaria.total)}).`,
      emUmAno: noAno(d, valor, faturamento),
      resumo: `reajustando ${porcento(r)} em 2027, a empresa recebe ${brl(Math.abs(d))} ${d < 0 ? 'a menos' : 'a mais'} por nota`,
    };
  },
  contrato({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.nova(valor, iss), justo = c.novaParaSobrar(hoje.liquido, iss), d = nova.liquido - hoje.liquido;
    return {
      hoje, nova, principal: nova, outra: hoje,
      rotulo: nulo(d) ? 'Sem mudar o valor, você recebe o mesmo que hoje' : d < 0 ? 'Sem mudar o valor, você perde por mês' : 'Sem mudar o valor, você ganha a mais por mês',
      destaque: comSinal(d),
      explicacao: `Com o contrato em ${brl(valor)} por mês, hoje ficam ${brl(hoje.liquido)} para a empresa; a partir de 01/01/2027 ficam ${brl(nova.liquido)}. Para receber exatamente o mesmo que hoje, o contrato precisaria ser de ${brl(justo.total)} por mês${nulo(justo.total - valor) ? '.' : ` (reajuste de ${porcento((justo.total / valor - 1) * 100)}).`}`,
      emUmAno: nulo(d) ? undefined : `Em 12 meses: ${brl(Math.abs(d * 12))} ${maisOuMenos(d)} para a empresa.`,
      resumo: `meu contrato de ${brl(valor)} por mês, sem reajuste em 2027, rende ${brl(Math.abs(d))} ${d < 0 ? 'a menos' : 'a mais'} por mês; o valor certo seria ${brl(justo.total)}`,
    };
  },
  // o valor informado é o serviço na nota, com o ISS dentro; CBS e IBS vão por fora
  nota({ valor, iss, c }) {
    const hoje = c.hoje(valor, iss), nova = c.novaPeloServico(valor, iss);
    return {
      hoje, nova, principal: nova, outra: hoje, rotulo: 'Total da sua nota fiscal a partir de 01/01/2027', destaque: brl(nova.total),
      explicacao: `Valor do serviço: ${brl(nova.total - nova.cbs - nova.ibs)}, com o ISS de ${brl(nova.iss)} incluído. Em destaque: CBS de ${brl(nova.cbs)} e IBS de ${brl(nova.ibs)}. O cliente paga ${brl(nova.total)} e ficam ${brl(nova.liquido)} para a empresa.`,
      resumo: `um serviço de ${brl(valor)} vai sair na nota com total de ${brl(nova.total)} a partir de 2027`,
    };
  },
  preco({ valor, iss, faturamento, c }) {
    const hoje = c.hoje(valor, iss), nova = c.nova(valor, iss), d = nova.liquido - hoje.liquido, sentido = d < 0 ? 'a menos' : 'a mais';
    return {
      hoje, nova, principal: nova, outra: hoje,
      rotulo: nulo(d) ? 'Mantendo o preço, nada muda' : `Mantendo o preço, você recebe ${sentido} por nota`,
      destaque: comSinal(d),
      explicacao: `Cobrando os mesmos ${brl(valor)}, hoje ficam ${brl(hoje.liquido)} para a empresa; a partir de 01/01/2027 ficam ${brl(nova.liquido)} (${porcento(Math.abs(d) / hoje.liquido * 100)} ${sentido}).`,
      emUmAno: noAno(d, valor, faturamento),
      resumo: `mantendo ${brl(valor)} em 2027, a empresa recebe ${brl(Math.abs(d))} ${sentido} por nota`,
    };
  },
};

/** Leva a diferença de uma nota para o faturamento do mês e do ano. */
function noAno(diferenca: number, valor: number, faturamento: number | null) {
  if (!faturamento || nulo(diferenca)) return undefined;
  const mensal = Math.abs(faturamento * diferenca / valor);
  return `Faturando ${brl(faturamento)} por mês, são cerca de ${brl(mensal)} ${maisOuMenos(diferenca)} por mês e ${brl(mensal * 12)} por ano para a empresa.`;
}

function escreverInformado({ pergunta, periodo, valor, faturamento, reajuste }: Entrada) {
  let texto = perguntaDe(pergunta).informado + brl(valor);
  if (periodo) texto = `${periodo === '2026' ? 'Até 31/12/2026' : 'A partir de 01/01/2027'} · ${texto}`;
  else if (pergunta !== 'nota') texto = `Hoje · ${texto}`;
  if (pergunta === 'repasse') texto += ` · Reajuste pretendido: ${porcento(reajuste ?? 0)}`;
  if (pedeFaturamento(pergunta) && faturamento) texto += ` · Faturamento mensal: ${brl(faturamento)}`;
  return texto;
}

function escreverNota(e: Empresa) {
  let nota = 'A simulação compara somente os impostos sobre o consumo: PIS, COFINS e ISS até 31/12/2026 com CBS, IBS e ISS a partir de 01/01/2027. ' +
    `"Fica para a empresa" é o valor depois desses impostos. Ramo de atividade considerado: ${e.grupo.nome}.`;
  if (e.tributacao === 'LR' && naoCumulativo(e)) nota += ' No Lucro Real não cumulativo, os créditos de PIS e COFINS de hoje (e os créditos de CBS e IBS a partir de 2027) não entram nesta simulação.';
  if (e.anonima) {
    nota += ' Tributação, atividade e ISS foram informados por você.';
    if (e.atividade === 'LOCACAO') nota += ' Na locação residencial, o redutor social de R$ 600,00 por imóvel (art. 260 da LC 214/2025) não entra nesta simulação.';
    else if (e.grupo.reducao) nota += ` A redução de ${e.grupo.reducao}% só vale se a atividade cumprir as condições da LC 214/2025.`;
  }
  return `${nota} Simulação informativa; os valores finais dependem da regulamentação e do seu enquadramento.`;
}

export function responder(entrada: Entrada, empresa: Empresa, aliquotas: Aliquotas): Resultado {
  const r = RESPOSTAS[entrada.pergunta]({ ...entrada, iss: entrada.iss / 100, c: criarContas(aliquotas) });
  const quem = empresa.anonima
    ? `Olá! Fiz a simulação da Reforma Tributária sem me identificar (${TRIBUTACOES[empresa.tributacao]}, ${empresa.grupo.nome})`
    : `Olá! Sou da empresa ${empresa.nome} e fiz a simulação da Reforma Tributária`;
  return {
    ...r, entrada, aliquotas,
    comparacao: r.comparacao ?? {
      rotulo: 'Para comparar: como é hoje, até 31/12/2026',
      texto: `Hoje você cobra ${brl(r.hoje.total)} e ficam ${brl(r.hoje.liquido)} para a empresa, depois do PIS, da COFINS e do ISS.`,
    },
    informado: escreverInformado(entrada),
    nota: escreverNota(empresa),
    mensagem: `${quem}: ${r.resumo}. Quero conversar sobre o resultado.`,
  };
}
