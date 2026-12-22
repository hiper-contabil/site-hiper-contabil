// Portal do empregador e fichas de admissão.
import { Erro, json, agora, texto, emailValido, novaSenha, conferirSenha, corpo, abrirSessao, lerSessao, fecharSessao, derrubarSessoes, conferirCsrf, limitar, limparLimite, ip, aleatorio, sha256, iguais, diaSP } from './util.js';
import { fichaEmBranco, limparFicha, validarFicha, rotulos, validarCnpj, normalizarCnpj } from '../src/lib/ficha/esquema.ts';

const publica = c => ({ cnpj: c.cnpj, company: c.company, name: c.name, email: c.email });

async function exigirEmpresa(env, req) {
  const s = await lerSessao(env, req, 'client');
  const c = s && await env.DB.prepare("SELECT * FROM clients WHERE id=? AND status='ativo'").bind(s.user).first();
  if (!c) throw new Erro(401, 'Entre com o CNPJ e a senha da empresa.');
  if (req.method !== 'GET') conferirCsrf(req, s);
  return c;
}

const historico = async (env, id) => (await env.DB.prepare('SELECT revision,status,actor,reason,notes,at FROM admission_history WHERE admission=? ORDER BY id DESC').bind(id).all()).results.map(h => ({ ...h, notes: JSON.parse(h.notes) }));
async function completa(env, f, equipe) {
  const e = await env.DB.prepare('SELECT cnpj,company,name,email,phone FROM clients WHERE id=?').bind(f.owner).first();
  const h = await historico(env, f.id);
  // a empresa vê que foi "Equipe Hiper", sem o nome de quem analisou
  if (!equipe) h.forEach(x => { if (!['enviado'].includes(x.status)) x.actor = 'Equipe Hiper'; });
  return { id: f.id, protocol: f.protocol, status: f.status, revision: f.revision, reason: f.reason, notes: JSON.parse(f.notes), data: JSON.parse(f.data), created: f.created, updated: f.updated, employer: e, history: h };
}

// Grava a nova revisão; com registro no histórico quando muda de situação. Falha se outra aba já gravou.
async function transicao(env, f, m) {
  const n = { data: f.data, status: f.status, reason: f.reason, notes: f.notes, ...m.campos };
  const worker = JSON.parse(n.data).workerName || '', t = agora();
  const passos = [env.DB.prepare('UPDATE admissions SET data=?,worker=?,status=?,reason=?,notes=?,updated=?,revision=revision+1 WHERE id=? AND revision=?')
    .bind(n.data, worker, n.status, n.reason, n.notes, t, f.id, f.revision)];
  // o histórico só entra se a linha acima realmente gravou esta revisão agora
  if (m.ator) passos.push(env.DB.prepare('INSERT INTO admission_history(admission,revision,status,actor,reason,notes,data,at) SELECT id,revision,status,?,reason,notes,data,updated FROM admissions WHERE id=? AND revision=? AND updated=?').bind(m.ator, f.id, f.revision + 1, t));
  const r = await env.DB.batch(passos);
  if (!r[0].meta.changes) throw new Erro(409, 'A ficha foi alterada em outra aba. Recarregue a página antes de continuar.');
  return env.DB.prepare('SELECT * FROM admissions WHERE id=?').bind(f.id).first();
}

// ---------- Empresa ----------
export async function empresa(env, req, rota) {
  const metodo = req.method;
  if (rota === 'sessao' && metodo === 'GET') {
    const s = await lerSessao(env, req, 'client');
    const c = s && await env.DB.prepare("SELECT * FROM clients WHERE id=? AND status='ativo'").bind(s.user).first();
    return json(c ? { autenticado: true, csrf: s.csrf, empresa: publica(c) } : { autenticado: false });
  }
  if (rota === 'cadastrar' && metodo === 'POST') {
    await limitar(env, 'cadastro-ip:' + ip(req), 5);
    const d = await corpo(req), cnpj = normalizarCnpj(d.cnpj);
    if (!validarCnpj(cnpj)) throw new Erro(400, 'Confira o CNPJ e os dígitos verificadores.');
    const company = texto(d.company, 250, 'a razão social'), name = texto(d.name, 200, 'o nome do responsável'), email = texto(d.email, 200, 'o e-mail').toLowerCase(), phone = texto(d.phone, 30, 'o telefone com DDD');
    if (!emailValido(email)) throw new Erro(400, 'Informe um e-mail válido.');
    if (![10, 11].includes(phone.replace(/\D/g, '').length)) throw new Erro(400, 'Informe o telefone com DDD.');
    if (d.aceite !== true) throw new Erro(400, 'Confirme a leitura da política de privacidade.');
    const { salt, hash } = await novaSenha(env, d.password);
    const r = await env.DB.prepare('INSERT INTO clients(id,cnpj,company,name,email,phone,hash,salt,created) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(cnpj) DO NOTHING RETURNING id')
      .bind(crypto.randomUUID(), cnpj, company, name, email, phone, hash, salt, agora()).first();
    if (!r) throw new Erro(409, 'Já existe um cadastro para este CNPJ. Entre com a senha da empresa ou fale com a Hiper.');
    return json({ ok: true }, 201);
  }
  if (rota === 'entrar' && metodo === 'POST') {
    await limitar(env, 'empresa-ip:' + ip(req), 20);
    const d = await corpo(req), cnpj = normalizarCnpj(d.cnpj);
    await limitar(env, 'empresa:' + cnpj.slice(0, 20), 8);
    const c = await env.DB.prepare('SELECT * FROM clients WHERE cnpj=?').bind(cnpj).first();
    if (!await conferirSenha(env, c, d.password)) throw new Erro(401, 'CNPJ ou senha incorretos.');
    if (c.status === 'pendente') throw new Erro(403, 'Seu cadastro foi recebido e aguarda a liberação da Hiper. Se precisar, fale com a equipe pelo WhatsApp.');
    if (c.status !== 'ativo') throw new Erro(403, 'O acesso desta empresa está bloqueado. Fale com a Hiper.');
    await limparLimite(env, 'empresa:' + cnpj);
    const s = await abrirSessao(env, req, 'client', c.id);
    return json({ autenticado: true, csrf: s.csrf, empresa: publica(c) }, 200, { 'Set-Cookie': s.cookie });
  }
  if (rota === 'redefinir' && metodo === 'POST') { // com o código gerado pela Hiper no painel
    await limitar(env, 'redefinir-ip:' + ip(req), 10);
    const d = await corpo(req), cnpj = normalizarCnpj(d.cnpj);
    await limitar(env, 'redefinir:' + cnpj.slice(0, 20), 8);
    const c = await env.DB.prepare('SELECT * FROM clients WHERE cnpj=?').bind(cnpj).first();
    const h = await sha256(String(d.codigo || '').trim().toUpperCase());
    if (!c || !c.reset_hash || c.reset_expires < Date.now() || !iguais(h, c.reset_hash)) throw new Erro(403, 'Código inválido ou vencido. Peça um novo código à Hiper.');
    const { salt, hash } = await novaSenha(env, d.password);
    await env.DB.batch([env.DB.prepare("UPDATE clients SET salt=?,hash=?,reset_hash='',reset_expires=0 WHERE id=?").bind(salt, hash, c.id), derrubarSessoes(env, 'client', c.id)]);
    await limparLimite(env, 'empresa:' + cnpj);
    return json({ ok: true });
  }
  if (rota === 'sair' && metodo === 'POST') {
    const s = await lerSessao(env, req, 'client');
    if (s) conferirCsrf(req, s);
    return json({ ok: true }, 200, { 'Set-Cookie': await fecharSessao(env, req, 'client', s) });
  }
  const c = await exigirEmpresa(env, req);
  if (rota === 'fichas') {
    if (metodo === 'GET') return json({ itens: (await env.DB.prepare('SELECT id,protocol,worker,status,reason,updated FROM admissions WHERE owner=? ORDER BY updated DESC LIMIT 500').bind(c.id).all()).results });
    if (metodo === 'POST') {
      await corpo(req);
      const t = agora(), id = crypto.randomUUID(), ano = diaSP(new Date()).slice(0, 4);
      const n = (await env.DB.prepare("UPDATE counters SET value=value+1 WHERE name='admissao' RETURNING value").first()).value;
      await env.DB.prepare("INSERT INTO admissions(id,protocol,owner,data,status,created,updated) VALUES(?,?,?,?,'em_preenchimento',?,?)")
        .bind(id, `ADM-${ano}-${String(n).padStart(6, '0')}`, c.id, JSON.stringify({ ...fichaEmBranco(), company: c.company }), t, t).run();
      return json({ id }, 201);
    }
  }
  const m = rota.match(/^fichas\/([a-f0-9-]{36})(\/enviar)?$/);
  if (m) {
    const f = await env.DB.prepare('SELECT * FROM admissions WHERE id=? AND owner=?').bind(m[1], c.id).first();
    if (!f) throw new Erro(404, 'Ficha não encontrada.');
    if (metodo === 'GET' && !m[2]) return json(await completa(env, f, false));
    const d = await corpo(req);
    if (d.revision !== f.revision) throw new Erro(409, 'Outra aba atualizou esta ficha. O que você digitou não foi salvo; recarregue para ver a última versão.');
    if (!['em_preenchimento', 'rejeitado'].includes(f.status)) throw new Erro(409, 'Esta ficha já foi enviada e está bloqueada para edição.');
    let dados;
    try { dados = limparFicha({ ...d.data, company: c.company }); } catch (e) { throw new Erro(400, e.message); }
    if (metodo === 'PUT' && !m[2]) return json(await completa(env, await transicao(env, f, { campos: { data: JSON.stringify(dados) } }), false));
    if (metodo === 'POST' && m[2]) {
      const campos = validarFicha(dados);
      if (Object.keys(campos).length) throw new Erro(422, 'Confira os campos indicados antes de enviar.', { campos });
      return json(await completa(env, await transicao(env, f, { ator: c.name, campos: { data: JSON.stringify(dados), status: 'enviado', reason: '', notes: '{}' } }), false));
    }
  }
  throw new Erro(404, 'Recurso não encontrado.');
}

// ---------- Equipe ----------
export async function analise(env, req, id, conta) {
  if (!id) {
    if (req.method !== 'GET') throw new Erro(405, 'Operação não permitida.');
    return json({ itens: (await env.DB.prepare("SELECT a.id,a.protocol,a.worker,a.status,a.reason,a.updated,c.cnpj,c.company FROM admissions a JOIN clients c ON c.id=a.owner WHERE a.status<>'em_preenchimento' ORDER BY a.updated DESC LIMIT 1000").all()).results });
  }
  const f = await env.DB.prepare("SELECT * FROM admissions WHERE id=? AND status<>'em_preenchimento'").bind(id).first();
  if (!f) throw new Erro(404, 'Ficha não encontrada.');
  if (req.method === 'GET') return json(await completa(env, f, true));
  if (req.method !== 'POST') throw new Erro(405, 'Operação não permitida.');
  const d = await corpo(req);
  if (d.revision !== f.revision) throw new Erro(409, 'A ficha foi atualizada. Recarregue a análise.');
  const permitidas = { enviado: ['em_analise'], em_analise: ['rejeitado', 'concluido'] }[f.status] || [];
  if (!permitidas.includes(d.status)) throw new Erro(409, 'Esta mudança de situação não é permitida.');
  const corrigir = d.status === 'rejeitado';
  const reason = corrigir ? texto(d.reason, 2000, 'o motivo da correção') : '';
  const notes = {};
  if (corrigir && d.notes && typeof d.notes === 'object') {
    for (const [k, v] of Object.entries(d.notes)) {
      if (!(k in rotulos) || typeof v !== 'string' || v.length > 1000) throw new Erro(400, 'Apontamento de campo inválido.');
      if (v.trim()) notes[k] = v.trim();
    }
  }
  return json(await completa(env, await transicao(env, f, { ator: conta.name, campos: { status: d.status, reason, notes: JSON.stringify(notes) } }), true));
}

export async function empresas(env, req, id, acao) {
  const listar = async () => ({ itens: (await env.DB.prepare("SELECT c.id,c.cnpj,c.company,c.name,c.email,c.phone,c.status,c.created,(SELECT count(*) FROM admissions a WHERE a.owner=c.id) fichas FROM clients c ORDER BY c.status='pendente' DESC, c.company").all()).results });
  if (req.method === 'GET' && !id) return json(await listar());
  const c = id && await env.DB.prepare('SELECT * FROM clients WHERE id=?').bind(id).first();
  if (!c) throw new Erro(404, 'Empresa não encontrada.');
  const d = await corpo(req);
  if (req.method === 'PUT' && !acao) {
    if (!['ativo', 'bloqueado'].includes(d.status)) throw new Erro(400, 'Situação inválida.');
    await env.DB.batch([env.DB.prepare('UPDATE clients SET status=? WHERE id=?').bind(d.status, id), derrubarSessoes(env, 'client', id)]);
    return json(await listar());
  }
  if (req.method === 'POST' && acao === 'codigo') { // código de redefinição de senha, vale 24 horas
    const codigo = aleatorio(10).toUpperCase();
    await env.DB.prepare('UPDATE clients SET reset_hash=?,reset_expires=? WHERE id=?').bind(await sha256(codigo), Date.now() + 864e5, id).run();
    return json({ codigo });
  }
  if (req.method === 'DELETE' && !acao) { // recusa de cadastro ainda sem fichas
    const r = await env.DB.prepare("DELETE FROM clients WHERE id=? AND status='pendente' AND NOT EXISTS(SELECT 1 FROM admissions WHERE owner=clients.id)").bind(id).run();
    if (!r.meta.changes) throw new Erro(409, 'Só é possível excluir cadastros pendentes e sem fichas. Para os demais, use Bloquear.');
    return json(await listar());
  }
  throw new Erro(405, 'Operação não permitida.');
}
