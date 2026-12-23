// Campos e validações da ficha de admissão. Usado no navegador e no servidor (worker/fichas.js).
// Base: ficha online do Tarcísio + campos do modelo em Word da Hiper (nascimento, CPF, RG, filiação).
export type Situacao = 'em_preenchimento' | 'enviado' | 'em_analise' | 'rejeitado' | 'concluido';
export interface Dependente { name: string; birth: string; cpf: string; relationship: string; family: boolean; ir: boolean; health: boolean }
export interface Dia { day: string; working: boolean; start: string; breakOut: string; back: string; end: string; overnight: boolean }
/** Conteúdo da ficha: os campos das etapas (texto) e as partes com estrutura própria. */
export interface Ficha {
  dependents: Dependente[];
  schedule: Dia[];
  documents: string[];
  confirmed: boolean;
  [campo: string]: unknown;
}
/** Mensagem de erro de cada campo. */
export type Erros = Record<string, string>;
export interface Campo {
  key: string;
  label: string;
  type: string;
  required: boolean;
  opcoes?: string[];
  dica?: string;
  step?: string;
  /** Preenchido pelo sistema; não pode ser editado. */
  fixo?: boolean;
  /** O campo só aparece quando outro tem este valor. */
  quando?: [campo: string, valor: string];
}
interface Etapa { titulo: string; descricao: string; campos: Campo[] }

export const simNao = ['Sim', 'Não'];
const f = (key: string, label: string, type = 'text', required = false, extra: Partial<Campo> = {}): Campo => ({ key, label, type, required, ...extra });

export const secoes: Etapa[] = [
  { titulo: 'Empresa e colaborador', descricao: 'Identifique a empresa, o colaborador e o vínculo.', campos: [
    f('company', 'Empresa', 'text', true, { fixo: true, dica: 'Empresa do CNPJ conectado.' }),
    f('branchCnpj', 'CNPJ da filial (se houver)'),
    f('workerName', 'Nome completo do colaborador', 'text', true),
    f('birthDate', 'Data de nascimento', 'date', true),
    f('cpf', 'CPF do colaborador', 'text', true),
    f('rg', 'RG / órgão emissor'),
    f('motherName', 'Nome da mãe'),
    f('workerType', 'Tipo de vínculo', 'select', true, { opcoes: ['Funcionário', 'Menor aprendiz', 'Estagiário'] }),
  ] },
  { titulo: 'Endereço e contato', descricao: 'Preencha um endereço completo e contatos atualizados.', campos: [
    f('cep', 'CEP', 'text', true),
    f('address', 'Endereço / logradouro', 'text', true),
    f('number', 'Número', 'text', true, { dica: 'Informe “S/N” quando não houver número.' }),
    f('complement', 'Complemento'),
    f('district', 'Bairro', 'text', true),
    f('city', 'Cidade', 'text', true),
    f('state', 'UF', 'select', true, { opcoes: ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'] }),
    f('phone', 'Telefone', 'tel'),
    f('mobile', 'Celular', 'tel', true),
    f('email', 'E-mail do colaborador', 'email', true),
  ] },
  { titulo: 'Admissão e remuneração', descricao: 'Dados do cargo, da contratação e da remuneração.', campos: [
    f('admissionDate', 'Data de admissão', 'date', true, { dica: 'Envie com pelo menos 2 dias úteis de antecedência do início das atividades.' }),
    f('role', 'Função', 'text', true),
    f('nit', 'NIT / PIS'),
    f('experience', 'Há contrato de experiência?', 'select', true, { opcoes: simNao }),
    f('initialDays', 'Prazo inicial (dias)', 'number', true, { quando: ['experience', 'Sim'] }),
    f('renewable', 'O contrato é prorrogável?', 'select', true, { opcoes: simNao, quando: ['experience', 'Sim'] }),
    f('extensionDays', 'Prazo da prorrogação (dias)', 'number', true, { quando: ['renewable', 'Sim'] }),
    f('salary', 'Salário / bolsa (R$)', 'number', true, { step: '0.01' }),
    f('unionFloor', 'Piso do sindicato (R$)', 'number', false, { step: '0.01' }),
    f('commission', 'Recebe comissão?', 'select', true, { opcoes: simNao }),
    f('commissionPercent', 'Percentual de comissão (%)', 'number', true, { quando: ['commission', 'Sim'], step: '0.01' }),
    f('unhealthy', 'Insalubridade', 'select', true, { opcoes: simNao }),
    f('hazard', 'Periculosidade', 'select', true, { opcoes: simNao }),
  ] },
  { titulo: 'Benefícios e informações pessoais', descricao: 'As opções “Sim” abrem os campos complementares.', campos: [
    f('previousEmployment', 'Já trabalhou nesta empresa?', 'select', true, { opcoes: simNao }),
    f('transport', 'Optante pelo vale-transporte?', 'select', true, { opcoes: simNao }),
    f('transportDiscount', 'Desconto de vale-transporte (% do salário)', 'number', true, { quando: ['transport', 'Sim'], step: '0.01' }),
    f('disability', 'Pessoa com deficiência?', 'select', true, { opcoes: simNao }),
    f('disabilityType', 'Tipo de deficiência', 'text', true, { quando: ['disability', 'Sim'], dica: 'O laudo será conferido pela equipe conforme a documentação.' }),
    f('healthPlan', 'Beneficiário de plano de saúde / odontológico?', 'select', true, { opcoes: simNao }),
    f('operator', 'Operadora do plano', 'text', true, { quando: ['healthPlan', 'Sim'] }),
    f('copayment', 'Coparticipação (%)', 'number', true, { quando: ['healthPlan', 'Sim'], step: '0.01' }),
    f('education', 'Grau de instrução', 'select', true, { opcoes: ['Não alfabetizado', 'Ensino fundamental', 'Ensino médio', 'Ensino superior', 'Pós-graduação', 'Mestrado', 'Doutorado', 'Outro'] }),
    f('educationComplete', 'Grau de instrução completo?', 'select', true, { opcoes: simNao }),
    f('skinColor', 'Cor ou raça (autodeclaração)', 'select', true, { opcoes: ['Branca', 'Preta', 'Parda', 'Amarela', 'Indígena', 'Não informado'] }),
    f('retired', 'Aposentado(a)?', 'select', true, { opcoes: simNao }),
    f('retirementDate', 'Data da aposentadoria', 'date', true, { quando: ['retired', 'Sim'] }),
    f('retirementReason', 'Motivo da aposentadoria', 'text', true, { quando: ['retired', 'Sim'] }),
    f('maritalStatus', 'Estado civil', 'select', true, { opcoes: ['Solteiro(a)', 'Casado(a)', 'União estável', 'Divorciado(a)', 'Viúvo(a)', 'Separado(a)', 'Outro'] }),
    f('maritalOther', 'Outro estado civil', 'text', true, { quando: ['maritalStatus', 'Outro'] }),
  ] },
  { titulo: 'Dependentes', descricao: 'Adicione os dependentes e indique a finalidade do cadastro.', campos: [
    f('hasDependents', 'Há dependentes a cadastrar?', 'select', true, { opcoes: simNao }),
  ] },
  { titulo: 'Jornada e conferência', descricao: 'Informe a jornada e confira as informações antes de enviar.', campos: [
    f('employerName', 'Nome do responsável pela empresa', 'text', true),
    f('workerSignatureName', 'Nome do trabalhador para conferência'),
    f('signatureDate', 'Data da conferência', 'date'),
    f('observations', 'Observações', 'textarea'),
  ] },
];
export const FINALIDADES: ['family' | 'ir' | 'health', string][] = [['family', 'Salário-família'], ['ir', 'Imposto de renda'], ['health', 'Plano de saúde / odontológico']];
export const dias = ['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'];
export const gruposDocumentos = ['Colaborador', 'Dependentes', 'Motorista, quando aplicável', 'Estagiário'];
export const documentos = [
  ['Ficha preenchida e assinada', 'Identificação (RG, CNH ou registro no conselho de classe)', 'CPF, se não constar na identificação', 'Carteira de Trabalho Digital', 'Título eleitoral', 'Cartão Nacional de Saúde (SUS)', 'Comprovante de endereço', 'Certificado de reservista, quando aplicável', 'Certidão de casamento, quando aplicável', 'Exame médico admissional (ASO)', 'Foto 3x4', 'Comprovante ou ficha do PIS/NIT', 'Dados bancários para pagamento'],
  ['Dependentes: certidão de nascimento', 'Dependentes: CPF', 'Dependentes: vacinação, quando aplicável', 'Dependentes: frequência escolar, quando aplicável'],
  ['Motorista: exame toxicológico', 'Motorista: CNH compatível com a função'],
  ['Estagiário: convênio com instituição de ensino', 'Estagiário: convênio com agente de integração', 'Estagiário: termo de compromisso', 'Estagiário: comprovante de matrícula'],
];
export const campos = secoes.flatMap(s => s.campos);
export const visivel = (c: Campo, d: Record<string, unknown>) => !c.quando || (d[c.quando[0]] === c.quando[1] && (c.key !== 'extensionDays' || d.experience === 'Sim'));
export const rotulos: Record<string, string> = { ...Object.fromEntries(campos.map(c => [c.key, c.label])), dependents: 'Dependentes', schedule: 'Jornada', documents: 'Documentos' };
export const situacoes: Record<Situacao, string> = { em_preenchimento: 'Em preenchimento', enviado: 'Enviada', em_analise: 'Em análise', rejeitado: 'Correção necessária', concluido: 'Concluída' };
export const fichaEmBranco = (): Ficha => ({ dependents: [], schedule: dias.map((day, i) => ({ day, working: i < 5, start: '', breakOut: '', back: '', end: '', overnight: false })), documents: [], confirmed: false });
export const novoDependente = (): Dependente => ({ name: '', birth: '', cpf: '', relationship: '', family: false, ir: false, health: false });
export const editavel = (s: Situacao) => s === 'em_preenchimento' || s === 'rejeitado';

const digitos = (s: unknown) => String(s || '').replace(/\D/g, '');
export function validarCpf(v: unknown) {
  const c = digitos(v);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  for (let n = 9; n < 11; n++) {
    let soma = 0;
    for (let i = 0; i < n; i++) soma += Number(c[i]) * (n + 1 - i);
    if ((soma * 10) % 11 % 10 !== Number(c[n])) return false;
  }
  return true;
}
// CNPJ numérico e alfanumérico (manual de dígitos verificadores da Receita Federal)
export const normalizarCnpj = (v: unknown) => String(v || '').toUpperCase().replace(/[.\-/\s]/g, '');
export function cnpjComDv(base: unknown) {
  let r = normalizarCnpj(base);
  if (!/^[A-Z0-9]{12}$/.test(r)) return '';
  for (let k = 0; k < 2; k++) {
    let soma = 0;
    for (let i = 0; i < r.length; i++) soma += (r.charCodeAt(i) - 48) * (2 + (r.length - 1 - i) % 8);
    r += soma % 11 < 2 ? '0' : String(11 - soma % 11);
  }
  return r;
}
export function validarCnpj(v: unknown) {
  const c = normalizarCnpj(v);
  return /^[A-Z0-9]{12}\d{2}$/.test(c) && !/^(\d)\1{13}$/.test(c) && cnpjComDv(c.slice(0, 12)) === c;
}
export function formatarCnpj(v: unknown) {
  const c = normalizarCnpj(v);
  return c.length === 14 ? c.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5') : c;
}
const dataOk = (s = '') => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const horaOk = (s = '') => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const minutos = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));

export function validarFicha(d: Ficha): Erros {
  const e: Erros = {}, hoje = new Date().toISOString().slice(0, 10);
  for (const c of campos) {
    if (!visivel(c, d)) continue;
    const v = String(d[c.key] ?? '').trim();
    if (!v) { if (c.required) e[c.key] = 'Preencha este campo.'; continue; }
    if (c.type === 'select' && !c.opcoes?.includes(v)) e[c.key] = 'Escolha uma opção válida.';
    if (c.type === 'date' && !dataOk(v)) e[c.key] = 'Informe uma data válida.';
    if (c.type === 'number' && (!Number.isFinite(Number(v)) || Number(v) < 0)) e[c.key] = 'Informe um número maior ou igual a zero.';
  }
  const ativo = (k: string) => !e[k] && visivel(campos.find(c => c.key === k)!, d) && String(d[k] ?? '').trim() !== '';
  if (ativo('cpf') && !validarCpf(d.cpf)) e.cpf = 'Confira o CPF do colaborador.';
  if (ativo('birthDate') && String(d.birthDate) > hoje) e.birthDate = 'Confira a data de nascimento.';
  if (ativo('email') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email))) e.email = 'Informe um e-mail válido.';
  if (ativo('cep') && digitos(d.cep).length !== 8) e.cep = 'O CEP deve ter 8 dígitos.';
  for (const k of ['mobile', 'phone']) if (ativo(k) && ![10, 11].includes(digitos(d[k]).length)) e[k] = 'Informe DDD e telefone com 10 ou 11 dígitos.';
  if (ativo('branchCnpj') && !validarCnpj(d.branchCnpj)) e.branchCnpj = 'Confira o CNPJ da filial.';
  for (const k of ['commissionPercent', 'transportDiscount', 'copayment']) if (ativo(k) && Number(d[k]) > 100) e[k] = 'O percentual deve estar entre 0 e 100.';
  if (ativo('salary') && Number(d.salary) <= 0) e.salary = 'Informe um valor maior que zero.';
  for (const k of ['initialDays', 'extensionDays']) if (ativo(k) && (!Number.isInteger(Number(d[k])) || Number(d[k]) <= 0)) e[k] = 'Informe uma quantidade inteira de dias maior que zero.';
  if (d.hasDependents === 'Sim') {
    if (!d.dependents?.length) e.dependents = 'Adicione pelo menos um dependente.';
    (d.dependents || []).forEach((p, i) => {
      const b = 'dependente-' + i + '-';
      if (!p.name?.trim()) e[b + 'name'] = 'Informe o nome.';
      if (!dataOk(p.birth) || p.birth > hoje) e[b + 'birth'] = 'Informe uma data de nascimento válida.';
      if (!validarCpf(p.cpf)) e[b + 'cpf'] = 'Confira o CPF do dependente.';
      if (!p.relationship?.trim()) e[b + 'relationship'] = 'Informe o parentesco.';
      if (!FINALIDADES.some(([k]) => p[k])) e[b + 'purpose'] = 'Escolha ao menos uma finalidade.';
    });
  }
  if (!Array.isArray(d.schedule) || d.schedule.length !== 7) e.schedule = 'Confira os sete dias da jornada.';
  else if (!d.schedule.some(r => r.working)) e.schedule = 'Informe ao menos um dia de trabalho.';
  (d.schedule || []).forEach((r, i) => {
    if (!r.working) return;
    const k = 'jornada-' + i;
    if (!horaOk(r.start) || !horaOk(r.end)) { e[k] = 'Informe entrada e saída.'; return; }
    const ini = minutos(r.start), fim = minutos(r.end) + (r.overnight ? 1440 : 0);
    if (fim <= ini || fim - ini > 1440) { e[k] = 'Confira entrada, saída e a opção de saída no dia seguinte.'; return; }
    if (!!r.breakOut !== !!r.back) { e[k] = 'Preencha os dois horários do intervalo.'; return; }
    if (!r.breakOut) return;
    if (!horaOk(r.breakOut) || !horaOk(r.back)) { e[k] = 'Confira os horários do intervalo.'; return; }
    let sai = minutos(r.breakOut), volta = minutos(r.back);
    if (sai < ini) sai += 1440;
    if (volta < sai) volta += 1440;
    if (volta <= sai || volta > fim) e[k] = 'O intervalo precisa estar dentro da jornada.';
  });
  if (d.confirmed !== true) e.confirmed = 'Confirme a conferência dos dados antes de enviar.';
  return e;
}

// Mantém só o que faz parte da ficha (campos ocultos são descartados). Recebe o que veio da internet.
export function limparFicha(recebido: unknown): Ficha {
  if (!recebido || typeof recebido !== 'object' || Array.isArray(recebido)) throw Error('Dados inválidos.');
  const x = recebido as Record<string, unknown>;
  const r = fichaEmBranco();
  for (const c of campos) {
    const v = x[c.key];
    if (!visivel(c, x) || v === undefined) continue;
    if (typeof v !== 'string' || v.length > (c.type === 'textarea' ? 5000 : 250)) throw Error('Campo inválido: ' + c.label);
    r[c.key] = v.trim();
  }
  r.confirmed = x.confirmed === true;
  r.documents = Array.isArray(x.documents) ? [...new Set<string>(x.documents.filter(v => documentos.flat().includes(v)))] : [];
  const deps = x.hasDependents === 'Sim' ? x.dependents || [] : [];
  if (!Array.isArray(deps) || deps.length > 20) throw Error('Limite de 20 dependentes.');
  r.dependents = deps.map(p => {
    if (!p || typeof p !== 'object') throw Error('Dependente inválido.');
    const o = novoDependente();
    for (const k of ['name', 'birth', 'cpf', 'relationship'] as const) o[k] = typeof p[k] === 'string' ? p[k].trim().slice(0, 250) : '';
    for (const [k] of FINALIDADES) o[k] = p[k] === true;
    return o;
  });
  const jornada = x.schedule as Partial<Dia>[] | undefined;
  r.schedule = dias.map((day, i) => {
    const p = jornada?.[i] || {}, hora = (v: unknown) => (typeof v === 'string' ? v.slice(0, 5) : '');
    return { day, working: p.working === true, overnight: p.overnight === true, start: hora(p.start), breakOut: hora(p.breakOut), back: hora(p.back), end: hora(p.end) };
  });
  return r;
}
/** Etapa (0 a 5) em que está o erro de um campo. */
export const etapaDo = (k: string) => {
  const i = secoes.findIndex(s => s.campos.some(c => c.key === k));
  return i >= 0 ? i : k.startsWith('depend') ? 4 : 5;
};
