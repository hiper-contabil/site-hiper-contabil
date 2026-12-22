// Modelos de documentos da página /modelos. Os arquivos ficam em public/modelos/.
export interface Modelo { titulo: string; descricao: string; categoria: string; formato: 'DOCX' | 'XLSX' | 'PDF'; arquivo: string }

export const modelos: Modelo[] = [
  { titulo: 'Requerimento de isenção de IR por moléstia grave', descricao: 'Modelo de pedido à fonte pagadora (INSS, regime próprio ou previdência privada).', categoria: 'Isenção de IR', formato: 'DOCX', arquivo: 'requerimento-isencao-ir-molestia-grave.docx' },
  { titulo: 'Checklist de documentos para a declaração de IRPF', descricao: 'Tudo o que separar antes de enviar seus dados para a declaração.', categoria: 'Pessoa física', formato: 'DOCX', arquivo: 'checklist-documentos-irpf.docx' },
  { titulo: 'Checklist para abertura de empresa', descricao: 'Informações e documentos dos sócios e do negócio para iniciar a legalização.', categoria: 'Legalização', formato: 'DOCX', arquivo: 'checklist-abertura-de-empresa.docx' },
  { titulo: 'Recibo de Pagamento a Autônomo (RPA)', descricao: 'Recibo para pagamento de serviços prestados por pessoa física.', categoria: 'Departamento pessoal', formato: 'DOCX', arquivo: 'recibo-pagamento-autonomo-rpa.docx' },
  { titulo: 'Ficha cadastral de admissão', descricao: 'Dados e documentos do novo funcionário para o registro e o eSocial.', categoria: 'Departamento pessoal', formato: 'DOCX', arquivo: 'ficha-admissao-funcionario.docx' },
  { titulo: 'Declaração de faturamento (12 meses)', descricao: 'Modelo usado em pedidos de crédito, financiamentos e cadastros.', categoria: 'Empresas', formato: 'DOCX', arquivo: 'declaracao-de-faturamento.docx' },
  { titulo: 'Contrato de prestação de serviços', descricao: 'Modelo-base para ajustar com as condições do seu negócio.', categoria: 'Empresas', formato: 'DOCX', arquivo: 'contrato-prestacao-de-servicos.docx' },
  { titulo: 'Planilha de fluxo de caixa mensal', descricao: 'Entradas, saídas e saldo do mês, com fórmulas prontas.', categoria: 'Financeiro', formato: 'XLSX', arquivo: 'fluxo-de-caixa-mensal.xlsx' },
];
