// As dúvidas que a calculadora responde, na ordem em que aparecem.
export type Periodo = '2026' | '2027';
export type ChavePergunta = 'ajuste' | 'fica' | 'cobrar' | 'manter' | 'preco' | 'impostos' | 'reajuste' | 'repasse' | 'contrato' | 'nota';

export interface Pergunta {
  chave: ChavePergunta;
  titulo: string;
  explicacao: string;
  /** Pergunta para qual período é a conta. */
  pedePeriodo?: boolean;
  /** Campo "Valor": rótulo e ajuda. */
  campo: (periodo: Periodo | null) => { rotulo: string; ajuda: string };
  /** Como o valor informado aparece no resultado. */
  informado: string;
}

export const quando = (p: Periodo) => (p === '2027' ? 'a partir de 01/01/2027' : 'até 31/12/2026');
const COBRADO = 'Valor cobrado do cliente, com impostos: ';
const campoCobradoHoje = () => ({ rotulo: 'Valor total cobrado do cliente hoje, já com impostos (R$)', ajuda: 'Valor total da nota fiscal de hoje, com PIS, COFINS e ISS incluídos.' });

export const PERGUNTAS: Pergunta[] = [
  {
    chave: 'ajuste', informado: 'Contrato atual, com impostos: ',
    titulo: 'Tenho contratos em andamento. Como devo ajustar o valor, substituindo os impostos que saem pelos que entram em 2027?',
    explicacao: 'Informe o valor atual do contrato. Saem o PIS e a COFINS, entram a CBS e o IBS, e o ISS continua. O valor que fica para a sua empresa não muda.',
    campo: () => ({ rotulo: 'Valor atual do contrato, já com impostos (R$)', ajuda: 'O valor que vai hoje na nota fiscal, com PIS, COFINS e ISS incluídos.' }),
  },
  {
    chave: 'fica', pedePeriodo: true, informado: COBRADO,
    titulo: 'Quanto sobra para mim de cada nota que eu emito, depois de pagar os impostos?',
    explicacao: 'Você informa o valor total da nota, de hoje ou de 2027, e vê quanto vai para impostos e quanto fica para a sua empresa.',
    campo: p => ({
      rotulo: `Valor total cobrado do cliente${p ? ` ${quando(p)}` : ''}, já com impostos (R$)`,
      ajuda: `Valor total da nota fiscal, ${p === '2027' ? 'com CBS, IBS e ISS incluídos' : 'com PIS, COFINS e ISS incluídos'}.`,
    }),
  },
  {
    chave: 'cobrar', pedePeriodo: true, informado: 'Quer que fique para a empresa: ',
    titulo: 'Quero receber um valor certo, já livre de impostos. Quanto preciso cobrar do meu cliente?',
    explicacao: 'Você informa quanto quer que fique para você, e a calculadora mostra o valor da nota, com os impostos já incluídos.',
    campo: p => ({
      rotulo: `Quanto você quer que fique para a empresa${p ? ` ${quando(p)}` : ''} (R$)`,
      ajuda: `Valor já descontado dos impostos tratados na reforma: ${p === '2027' ? 'CBS, IBS e ISS.' : p === '2026' ? 'PIS, COFINS e ISS.' : 'PIS, COFINS e ISS até 2026; CBS, IBS e ISS a partir de 2027.'}`,
    }),
  },
  {
    chave: 'manter', informado: COBRADO,
    titulo: 'Em 2027 os impostos mudam. Quanto eu preciso cobrar pelo meu serviço para continuar ganhando o mesmo que ganho hoje, depois de pagar os impostos?',
    explicacao: 'Você informa quanto cobra hoje, e a calculadora mostra o novo preço que mantém o seu ganho igual.',
    campo: campoCobradoHoje,
  },
  {
    chave: 'preco', informado: COBRADO,
    titulo: 'Se eu mantiver o mesmo preço de hoje em 2027, vou ganhar ou perder dinheiro? Quanto?',
    explicacao: 'Você informa o preço que cobra hoje e vê a diferença no que fica para você, por nota, por mês e por ano.',
    campo: campoCobradoHoje,
  },
  {
    chave: 'impostos', informado: 'Faturamento mensal, com impostos: ',
    titulo: 'Quanto eu pago de impostos hoje e quanto vou pagar a partir de 2027?',
    explicacao: 'Você informa quanto fatura por mês e vê os impostos de hoje e os de 2027 lado a lado, com a diferença em reais no mês e no ano.',
    campo: () => ({ rotulo: 'Quanto você fatura por mês hoje, já com impostos (R$)', ajuda: 'A soma das suas notas fiscais de um mês. Para 2027, consideramos o mesmo faturamento.' }),
  },
  {
    chave: 'reajuste', informado: COBRADO,
    titulo: 'De quanto precisa ser o reajuste do meu preço, em porcentagem, para eu não perder dinheiro em 2027?',
    explicacao: 'Serve para atualizar a sua tabela de preços e os seus contratos de uma vez só.',
    campo: () => ({ rotulo: 'Um preço que você cobra hoje, já com impostos (R$)', ajuda: 'Serve de exemplo. O percentual de reajuste vale para todos os seus preços.' }),
  },
  {
    chave: 'repasse', informado: COBRADO,
    titulo: 'Se eu não quiser repassar todo o aumento para o meu cliente, quanto eu deixo de ganhar?',
    explicacao: 'Você informa o reajuste que pretende dar e vê quanto vai ganhar a mais ou a menos que hoje.',
    campo: campoCobradoHoje,
  },
  {
    chave: 'contrato', informado: 'Contrato mensal, com impostos: ',
    titulo: 'Tenho um contrato com valor fixo que vai continuar em 2027. Quanto vou perder se o valor não mudar?',
    explicacao: 'A calculadora mostra a perda por mês e por ano, e o valor que o contrato precisaria ter para você não perder nada.',
    campo: () => ({ rotulo: 'Valor mensal do contrato hoje, já com impostos (R$)', ajuda: 'O valor que vai na nota fiscal todo mês, com PIS, COFINS e ISS incluídos.' }),
  },
  {
    chave: 'nota', informado: 'Valor do serviço na nota, com ISS: ',
    titulo: 'Como vai ficar a minha nota fiscal a partir de 2027?',
    explicacao: 'Você informa o valor do serviço e vê a nota como ela vai sair, com o ISS, a CBS e o IBS separados e o total que o cliente paga.',
    campo: () => ({ rotulo: 'Valor do serviço na nota fiscal, com o ISS incluído (R$)', ajuda: 'O valor que hoje você coloca na nota. A partir de 2027, a CBS e o IBS são somados por fora, em destaque.' }),
  },
];
export const perguntaDe = (chave: ChavePergunta) => PERGUNTAS.find(p => p.chave === chave)!;
export const pedeFaturamento = (chave: ChavePergunta) => chave === 'preco' || chave === 'repasse';
