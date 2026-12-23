import { useEffect, useRef, useState } from 'react';
import Ico from './Ico';
import { contato, externo, linkWhatsApp } from '@/data/contato';
import { lerValor, reais } from '@/lib/formato';
import { calculadora, circuloCheck, setaDireita, whatsapp } from '@/lib/icones';
import { emProducao, voltarAoInicioDe } from '@/lib/navegador';
import { PRIMEIRO_ANO, simular, type Beneficio, type Estimativa } from '@/lib/simulador-ir';

const ETAPAS = ['Benefício', 'Contato', 'Resultado'];
const TIPOS: [string, string?][] = [['Aposentadoria (INSS)'], ['Aposentadoria (servidor público)'], ['Pensão'], ['Previdência privada', 'Previdência privada (complementar)'], ['Reforma militar']];
type Dados = Beneficio & Estimativa & { tipo: string };
interface Pessoa { nome: string; whats: string; email: string; cidade: string }

/** Avisa a Hiper por e-mail (FormSubmit). Devolve se o contato foi registrado. */
async function registrarContato(p: Pessoa, d: Dados) {
  try {
    const r = await fetch(`https://formsubmit.co/ajax/${contato.email}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: `Simulação de isenção de IR — ${p.nome}`, _template: 'table',
        Nome: p.nome, WhatsApp: p.whats, 'E-mail': p.email, Cidade: p.cidade,
        'Tipo de rendimento': d.tipo, 'Valor bruto mensal': reais(d.bruto),
        'IR mensal informado': d.irInformado !== null ? reais(d.irInformado) : 'não informado (estimado)',
        '65 anos ou mais': d.mais65 ? 'Sim' : 'Não', 'Recebe desde': d.inicio, 'Ano do diagnóstico': d.diagnostico,
        'Restituição estimada': reais(d.total), 'Período considerado': d.periodo, 'Economia anual estimada': reais(d.anual),
      }),
    });
    return r.ok && String((await r.json()).success) === 'true';
  } catch { return false; }
}

function explicar(d: Dados) {
  if (!d.meses) return 'O período informado ainda não tem meses completos para recuperar, mas a isenção vale a partir do diagnóstico.';
  const decimos = d.trezes ? ` e ${d.trezes}${d.trezes > 1 ? ' décimos terceiros' : ' décimo terceiro'}` : '';
  return `Considerando ${d.meses} meses (${d.periodo})${decimos}${d.estimado ? ', com o IR estimado pela tabela.' : ', com o IR mensal que você informou.'}` +
    (d.total === 0 ? ' Pela tabela, o seu benefício pode não ter tido IR descontado. Se houve desconto no extrato, informe o valor e simule de novo.' : '');
}

const Erro = ({ id, texto }: { id: string; texto: string }) => <p className="sim-erro" id={id} role="alert" hidden={!texto}>{texto}</p>;
const texto = (f: FormData, nome: string) => String(f.get(nome) ?? '').trim();

export default function SimuladorIR() {
  const [etapa, setEtapa] = useState(1);
  const [erros, setErros] = useState<Record<number, string>>({});
  const [dados, setDados] = useState<Dados | null>(null);
  const [nome, setNome] = useState('');
  const [semRegistro, setSemRegistro] = useState(false);
  // o ano vem do relógio de quem usa, não do dia em que o site foi gerado
  const [anos, setAnos] = useState<number[]>([]);
  useEffect(() => { const atual = new Date().getFullYear(); setAnos(Array.from({ length: atual - PRIMEIRO_ANO + 1 }, (_, i) => atual - i)); }, []);

  const primeira = useRef(true);
  useEffect(() => { if (primeira.current) primeira.current = false; else voltarAoInicioDe('simulador'); }, [etapa]);
  const erro = (n: number, mensagem: string) => setErros({ ...erros, [n]: mensagem });

  function calcular(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), hoje = new Date(), anoValido = (a: number) => a >= PRIMEIRO_ANO && a <= hoje.getFullYear();
    const bruto = lerValor(texto(f, 'bruto')), ir = lerValor(texto(f, 'ir')), inicio = Number(f.get('inicio')), diagnostico = Number(f.get('diagnostico'));
    if (!bruto || !(bruto > 0) || bruto > 1_000_000) return erro(1, 'Informe um valor bruto mensal válido, por exemplo 6.500,00 (até R$ 1.000.000).');
    if (ir !== null && !(ir >= 0 && ir <= bruto)) return erro(1, 'Informe um IR mensal válido, entre zero e o valor bruto do benefício, ou deixe em branco.');
    if (!anoValido(inicio) || !anoValido(diagnostico)) return erro(1, 'Selecione o ano de início do benefício e o ano do diagnóstico.');
    erro(1, '');
    const beneficio: Beneficio = { bruto, irInformado: ir, mais65: f.get('s65') === '1', inicio, diagnostico };
    setDados({ tipo: texto(f, 'tipo'), ...beneficio, ...simular(beneficio, hoje) });
    setEtapa(2);
  }

  function identificar(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!dados) return setEtapa(1);
    const f = new FormData(e.currentTarget);
    const pessoa: Pessoa = { nome: texto(f, 'nome'), whats: texto(f, 'whats'), email: texto(f, 'email'), cidade: texto(f, 'cidade') };
    const digitos = pessoa.whats.replace(/\D/g, '').length;
    if (pessoa.nome.length < 2) return erro(2, 'Informe seu nome completo.');
    if (digitos < 10 || digitos > 13) return erro(2, 'Informe um WhatsApp com DDD.');
    erro(2, '');
    setSemRegistro(false);
    if (emProducao()) registrarContato(pessoa, dados).then(ok => setSemRegistro(!ok));
    setNome(pessoa.nome);
    setEtapa(3);
  }

  const selecao = (id: string, campo: string, rotulo: string) => (
    <label htmlFor={id}>{rotulo}<select id={id} name={campo} required><option value="">Selecione o ano</option>{anos.map(a => <option key={a} value={a}>{a === PRIMEIRO_ANO ? `${a} ou antes` : a}</option>)}</select></label>
  );

  return (
    <div className="sim" id="sim">
      <ol className="sim-etapas" aria-label="Etapas">{ETAPAS.map((t, i) => <li key={t} className={etapa === i + 1 ? 'ativa' : etapa > i + 1 ? 'feita' : ''}>{t}</li>)}</ol>

      <form className="sim-passo" id="sim-1" hidden={etapa !== 1} onSubmit={calcular}>
        <label htmlFor="s-tipo">Tipo de rendimento<select id="s-tipo" name="tipo" required>{TIPOS.map(([valor, rotulo]) => <option key={valor} value={valor}>{rotulo ?? valor}</option>)}</select></label>
        <label htmlFor="s-bruto">Valor bruto mensal do benefício (R$)<input id="s-bruto" name="bruto" inputMode="decimal" maxLength={16} placeholder="Ex.: 6.500,00" required /></label>
        <label htmlFor="s-ir"><span>Imposto de Renda descontado por mês (R$) <span className="opc">· opcional</span></span><input id="s-ir" name="ir" inputMode="decimal" maxLength={16} placeholder="Veja no extrato do benefício" /><small>Se não souber, deixe em branco e estimamos pela tabela do IR.</small></label>
        <div className="linha2">{selecao('s-inicio', 'inicio', 'Recebe o benefício desde')}{selecao('s-diag', 'diagnostico', 'Ano do diagnóstico')}</div>
        <fieldset className="sim-radio"><legend>Tem 65 anos ou mais?</legend>
          <label htmlFor="s-65s"><input type="radio" name="s65" id="s-65s" value="1" /> Sim</label>{' '}
          <label htmlFor="s-65n"><input type="radio" name="s65" id="s-65n" value="0" defaultChecked /> Não</label></fieldset>
        <button className="btn btn-wa" type="submit" disabled={!anos.length}><Ico d={calculadora} />Calcular minha estimativa</button>
        <Erro id="sim-erro-1" texto={erros[1] ?? ''} />
      </form>

      <form className="sim-passo" id="sim-2" hidden={etapa !== 2} onSubmit={identificar}>
        <div className="sim-pronto"><Ico d={circuloCheck} /><div><strong>Sua estimativa está pronta.</strong><span>Informe seus contatos para ver o resultado. Um especialista poderá falar com você para analisar o caso.</span></div></div>
        <label htmlFor="s-nome">Nome completo<input id="s-nome" name="nome" maxLength={120} autoComplete="name" required /></label>
        <div className="linha2">
          <label htmlFor="s-whats">WhatsApp<input id="s-whats" name="whats" maxLength={22} autoComplete="tel" inputMode="tel" placeholder="(27) 9 0000-0000" required /></label>
          <label htmlFor="s-email">E-mail<input id="s-email" name="email" type="email" autoComplete="email" required /></label>
        </div>
        <label htmlFor="s-cidade">Cidade / UF<input id="s-cidade" name="cidade" autoComplete="address-level2" placeholder="Ex.: Vitória/ES" /></label>
        <label className="sim-ok" htmlFor="s-lgpd"><input type="checkbox" id="s-lgpd" required /> <span>Autorizo a Hiper Contábil a entrar em contato sobre esta simulação. Meus dados serão usados apenas para essa finalidade, conforme a <a href="/privacidade" target="_blank">política de privacidade</a>.</span></label>
        <div className="acoes"><button className="btn btn-contorno" type="button" onClick={() => setEtapa(1)}>Voltar</button><button className="btn btn-wa" type="submit">Ver meu resultado <Ico d={setaDireita} /></button></div>
        <Erro id="sim-erro-2" texto={erros[2] ?? ''} />
      </form>

      <div className="sim-passo" id="sim-3" hidden={etapa !== 3}>
        <span className="mini-rot">Restituição estimada dos últimos 5 anos</span>
        <div className="sim-valor" id="r-total">{reais(dados?.total ?? 0)}</div>
        <p className="sim-sub" id="r-detalhe">{dados && explicar(dados)}</p>
        <div className="sim-cards">
          <div><small>Deixa de ser descontado por ano</small><strong id="r-ano">{reais(dados?.anual ?? 0)}</strong></div>
          <div><small>Desconto mensal considerado</small><strong id="r-mes">{reais(dados?.mensal ?? 0)}</strong></div>
        </div>
        <p className="nota">Estimativa sem correção. Na restituição, os valores são corrigidos pela taxa Selic, o que pode aumentar o total. O direito depende do laudo médico e da análise dos documentos.</p>
        <p className="sim-erro" id="r-aviso" role="alert" hidden={!semRegistro}>Não conseguimos registrar seu contato automaticamente. Toque no botão abaixo para falar com a Hiper pelo WhatsApp.</p>
        <a className="btn btn-wa" id="r-wa" {...externo} href={linkWhatsApp(dados && nome ? `Olá! Sou ${nome} e fiz a simulação de isenção de IR no site. Restituição estimada: ${reais(dados.total)} (${dados.periodo}). Gostaria que a Hiper analisasse o meu caso.` : undefined)}><Ico d={whatsapp} />Quero que a Hiper analise meu caso</a>
        <button className="link-seta sim-refazer" type="button" onClick={() => setEtapa(1)}>Fazer nova simulação</button>
      </div>
    </div>
  );
}
