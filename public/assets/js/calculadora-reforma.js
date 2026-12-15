/* ===================== Calculadora Reforma Tributária (clientes Hiper) ===================== */
(function () {
  "use strict";
  var raiz = document.getElementById("rt");
  if (!raiz) return;

  var WA = "552732235977";
  var API = "/api/calculadora";
  var TRIB = { LP: "Lucro Presumido", LR: "Lucro Real" };
  var pacote = null, empresa = null, cnpjAtual = "";

  /* ---------- utilidades ---------- */
  function $(id) { return document.getElementById(id); }
  function so(v) { return String(v || "").replace(/\D/g, ""); }
  function brl(v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(v) { return v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + "%"; }
  function numero(txt) {
    var s = String(txt || "").trim().replace(/[R$\s%]/g, "");
    if (!s) return null;
    if (s.indexOf(",") >= 0) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function mascaraCnpj(v) {
    var d = so(v).slice(0, 14), r = d.slice(0, 2);
    if (d.length > 2) r += "." + d.slice(2, 5);
    if (d.length > 5) r += "." + d.slice(5, 8);
    if (d.length > 8) r += "/" + d.slice(8, 12);
    if (d.length > 12) r += "-" + d.slice(12, 14);
    return r;
  }
  function cnpjValido(c) {
    if (!/^\d{14}$/.test(c) || /^(\d)\1{13}$/.test(c)) return false;
    function dv(base) {
      var pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      var s = 0; for (var i = 0; i < base.length; i++) s += +base[i] * pesos[i];
      var r = s % 11; return r < 2 ? 0 : 11 - r;
    }
    return dv(c.slice(0, 12)) === +c[12] && dv(c.slice(0, 13)) === +c[13];
  }
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); }
  function juntar(a, b) { var u = new Uint8Array(a.length + b.length); u.set(a, 0); u.set(b, a.length); return u; }
  function waLink(texto) { return "https://wa.me/" + WA + "?text=" + encodeURIComponent(texto); }

  function mostra(n) {
    raiz.querySelectorAll(".sim-passo").forEach(function (el) { el.hidden = el.getAttribute("data-passo") !== String(n); });
    raiz.querySelectorAll(".sim-etapas li").forEach(function (li) { var e = +li.getAttribute("data-e"); li.className = e === n ? "ativa" : (e < n ? "feita" : ""); });
    var alvo = $("calculadora"); if (alvo && alvo.getBoundingClientRect().top < 0) alvo.scrollIntoView({ behavior: "smooth" });
  }
  function erro(id, msg) { var e = $(id); e.textContent = msg || ""; e.hidden = !msg; }
  function aviso(titulo, texto, msgWa) {
    $("rt-aviso-titulo").textContent = titulo;
    $("rt-aviso-texto").textContent = texto;
    $("rt-aviso-wa").href = waLink(msgWa);
    $("rt-aviso").hidden = false;
  }

  /* ---------- consulta no servidor ----------
     Daqui só sai um identificador calculado com o CNPJ e o código. O servidor devolve o
     registro dessa empresa, cifrado, e ele é aberto aqui mesmo. A lista nunca é baixada. */
  function carregar() {
    if (pacote) return Promise.resolve(pacote);
    return fetch(API).then(function (r) {
      if (!r.ok) throw new Error("dados");
      return r.json();
    }).then(function (j) {
      pacote = j;
      document.querySelectorAll('[data-rt="cbs"]').forEach(function (el) { el.textContent = pct(j.cbs); });
      return j;
    });
  }
  function buscar(id) {
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id }) }).then(function (r) {
      if (r.status === 404) return null;
      if (r.ok) return r.json();
      if (r.status !== 429) throw new Error("consulta");
      return r.json().then(function (j) { var e = new Error("limite"); e.aviso = j.erro; throw e; });
    });
  }
  // A empresa só abre com o CNPJ e o código do cliente na Hiper (com ou sem zeros à esquerda).
  function abrir(cnpj, codigo) {
    var enc = new TextEncoder(), sal = b64(pacote.sal);
    var material = enc.encode(cnpj + "|" + String(parseInt(codigo, 10)));
    return crypto.subtle.importKey("raw", material, "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: sal, iterations: pacote.iteracoes, hash: "SHA-256" }, base, 384);
    }).then(function (bits) {
      bits = new Uint8Array(bits);
      return buscar(hex(bits.slice(0, 16))).then(function (caixa) {
        if (!caixa) return null;
        return crypto.subtle.importKey("raw", bits.slice(16, 48), "AES-GCM", false, ["decrypt"]).then(function (chave) {
          return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(caixa.i) }, chave, b64(caixa.c));
        }).then(function (claro) { return JSON.parse(new TextDecoder().decode(claro)); });
      });
    });
  }

  /* ---------- máscara de valor em reais: 10000 -> 10.000 ; 10000,5 -> 10.000,5 ---------- */
  function mascaraMoeda(v) {
    var s = String(v || "").replace(/[^\d,]/g, "");
    var i = s.indexOf(",");
    var inteiro = (i >= 0 ? s.slice(0, i) : s).replace(/,/g, "").replace(/^0+(?=\d)/, "");
    var dec = i >= 0 ? s.slice(i + 1).replace(/,/g, "").slice(0, 2) : null;
    if (i >= 0 && !inteiro) inteiro = "0";
    inteiro = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return dec === null ? inteiro : inteiro + "," + dec;
  }
  function completarCentavos(campo) {
    var n = numero(campo.value);
    if (n !== null && campo.value) campo.value = n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  ["rt-valor", "rt-fat"].forEach(function (id) {
    var campo = $(id);
    campo.addEventListener("input", function () {
      var antes = campo.value, pos = campo.selectionStart, direita = antes.length - pos;
      campo.value = mascaraMoeda(antes);
      var nova = Math.max(0, campo.value.length - direita);
      try { campo.setSelectionRange(nova, nova); } catch (e) { /* campo sem seleção */ }
    });
    campo.addEventListener("blur", function () { completarCentavos(campo); });
  });

  /* ---------- etapa 1: CNPJ ---------- */
  var campoCnpj = $("rt-cnpj");
  var campoCodigo = $("rt-codigo");
  campoCnpj.addEventListener("input", function () { campoCnpj.value = mascaraCnpj(campoCnpj.value); $("rt-aviso").hidden = true; erro("rt-erro-1", ""); });
  // Código: vale só o número. Zeros à esquerda, pontos e vírgulas são ignorados (0045, 0,045, 045 e 45 são o mesmo código).
  campoCodigo.addEventListener("input", function () {
    var d = so(campoCodigo.value), sig = d.replace(/^0+/, "");
    campoCodigo.value = "0".repeat(Math.min(d.length - sig.length, 6)) + sig.slice(0, 5);
    $("rt-aviso").hidden = true; erro("rt-erro-1", "");
  });

  $("rt-1").addEventListener("submit", function (ev) {
    ev.preventDefault();
    $("rt-aviso").hidden = true;
    var cnpj = so(campoCnpj.value), codigo = so(campoCodigo.value);
    if (!cnpjValido(cnpj)) return erro("rt-erro-1", "Informe um CNPJ válido, com 14 números.");
    if (!codigo || !(parseInt(codigo, 10) > 0)) return erro("rt-erro-1", "Informe o código do cliente na Hiper Contábil (até 5 números). Ele vai em toda a documentação que enviamos para a sua empresa.");
    if (!window.crypto || !crypto.subtle) return erro("rt-erro-1", "Seu navegador não permite a consulta. Atualize o navegador ou fale com a Hiper.");
    erro("rt-erro-1", "");
    var botao = $("rt-consultar"); botao.disabled = true;
    carregar().then(function () { return abrir(cnpj, codigo); }).then(function (d) {
      botao.disabled = false;
      cnpjAtual = cnpj;
      if (!d) {
        return aviso("CNPJ e código não conferem",
          "Confira o CNPJ e o código do cliente: o código vai em toda a documentação que a Hiper Contábil envia para a sua empresa. A calculadora é exclusiva para clientes da Hiper. Se precisar, fale com a gente.",
          "Olá! Tentei usar a Calculadora da Reforma Tributária com o CNPJ " + mascaraCnpj(cnpj) + " e não consegui entrar.");
      }
      if (d.t === "SN") {
        return aviso(d.r + " é do Simples Nacional",
          "Empresas do Simples Nacional têm regras próprias na Reforma Tributária e não podem usar esta calculadora, feita para o Lucro Presumido e o Lucro Real. Fale com a Hiper para uma análise do seu caso.",
          "Olá! Sou da empresa " + d.r + " (Simples Nacional) e quero entender como a Reforma Tributária afeta o meu preço.");
      }
      if (d.t !== "LP" && d.t !== "LR") {
        return aviso("Calculadora não disponível para " + d.r,
          "A forma de tributação da sua empresa não é atendida por esta calculadora. Fale com a Hiper para uma análise do seu caso.",
          "Olá! Sou da empresa " + d.r + " e quero entender como a Reforma Tributária me afeta.");
      }
      if (d.g === "FORA") {
        return aviso("A reforma para " + d.r + " precisa de uma análise própria",
          "A atividade principal da empresa (" + d.m + ") tem regras diferentes da prestação de serviços com ISS, que é o que esta calculadora simula. Fale com a Hiper para uma análise do seu caso.",
          "Olá! Sou da empresa " + d.r + " e quero entender como a Reforma Tributária afeta a minha atividade.");
      }
      empresa = d;
      preencherEmpresa();
      mostra(2);
    }).catch(function (e) {
      botao.disabled = false;
      erro("rt-erro-1", (e && e.aviso) || "Não foi possível consultar agora. Tente de novo em instantes.");
    });
  });

  /* ---------- etapa 2: cenário ---------- */
  function grupo() { return pacote.grupos[empresa.g] || { nome: "Padrão (sem redução)", reducao: 0 }; }
  function aliqCbs() { return pacote.cbs * (1 - grupo().reducao / 100); }

  function preencherEmpresa() {
    var g = grupo();
    $("rt-razao").textContent = empresa.r;
    $("rt-trib").textContent = TRIB[empresa.t];
    $("rt-ramo").textContent = g.nome + (g.reducao ? " (redução de " + g.reducao + "%)" : "");
    $("rt-pc").textContent = pct(empresa.pc) + (empresa.pc > 4 ? " (não cumulativo)" : " (cumulativo)");
    $("rt-cbs").textContent = pct(aliqCbs()) + (g.reducao ? " (" + pct(pacote.cbs) + " com redução)" : "");
    var iss = $("rt-iss");
    if (empresa.iss) {
      iss.value = empresa.iss.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
      $("rt-iss-ajuda").textContent = "Alíquota que aparece nas suas notas fiscais de serviço. Ajuste se for diferente.";
    } else if (empresa.g === "LOCACAO") {
      iss.value = "0,00";
      $("rt-iss-ajuda").textContent = "O aluguel de imóveis não paga ISS. Ajuste se a sua empresa também emite nota de serviço com ISS.";
    } else {
      iss.value = "";
      $("rt-iss-ajuda").textContent = "Não encontramos notas recentes com ISS. Informe a alíquota do seu município (entre 2% e 5%).";
    }
    limparEscolhas();
  }
  function limparEscolhas() {
    raiz.querySelectorAll('input[name="rt-pergunta"], input[name="rt-periodo"]').forEach(function (r) { r.checked = false; });
    $("rt-valor").value = "";
    $("rt-fat").value = "";
    erro("rt-erro-2", ""); erro("rt-erro-3", "");
  }
  function marcado(nome) { var m = raiz.querySelector('input[name="' + nome + '"]:checked'); return m ? m.value : null; }

  var PERGUNTAS = {
    fica:   { titulo: "Vou cobrar um valor do meu cliente, já com os impostos embutidos. Quanto fica para mim?", periodo: true },
    cobrar: { titulo: "Quero receber um valor descontado dos impostos. Quanto preciso cobrar?", periodo: true },
    manter: { titulo: "Quanto cobrar em 2027 para continuar recebendo o mesmo de hoje?", periodo: false },
    preco:  { titulo: "Se eu não mudar meu preço em 2027, ganho ou perco?", periodo: false }
  };
  function quando(per) { return per === "2027" ? "a partir de 01/01/2027" : "até 31/12/2026"; }

  function atualizarCampoValor() {
    var p = marcado("rt-pergunta"), per = marcado("rt-periodo"), rot, ajuda;
    var q = per ? " " + quando(per) : "";
    var imp = per === "2027" ? "com CBS e ISS incluídos" : "com PIS, COFINS e ISS incluídos";
    if (p === "fica") {
      rot = "Valor total cobrado do cliente" + q + ", já com impostos (R$)";
      ajuda = "Valor total da nota fiscal, " + imp + ".";
    } else if (p === "cobrar") {
      rot = "Quanto você quer que fique para a empresa" + q + " (R$)";
      ajuda = "Valor já descontado dos impostos tratados na reforma: " + (per === "2027" ? "CBS e ISS." : per === "2026" ? "PIS, COFINS e ISS." : "PIS, COFINS e ISS até 2026; CBS e ISS a partir de 2027.");
    } else {
      rot = "Valor total cobrado do cliente hoje, já com impostos (R$)";
      ajuda = "Valor total da nota fiscal de hoje, com PIS, COFINS e ISS incluídos.";
    }
    $("rt-valor-rot").textContent = rot;
    $("rt-valor-ajuda").textContent = ajuda;
  }
  raiz.querySelectorAll('input[name="rt-pergunta"]').forEach(function (r) { r.addEventListener("change", function () { erro("rt-erro-2", ""); }); });
  raiz.querySelectorAll('input[name="rt-periodo"]').forEach(function (r) { r.addEventListener("change", function () { erro("rt-erro-3", ""); atualizarCampoValor(); }); });

  /* ---------- etapa 2: a dúvida do cliente ---------- */
  $("rt-2").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var p = marcado("rt-pergunta");
    if (!p) return erro("rt-erro-2", "Escolha o que você quer descobrir.");
    erro("rt-erro-2", "");
    $("rt-pergunta").textContent = PERGUNTAS[p].titulo;
    $("rt-periodos").hidden = !PERGUNTAS[p].periodo;
    raiz.querySelectorAll('input[name="rt-periodo"]').forEach(function (r) { r.checked = false; });
    $("rt-fat-campo").hidden = p !== "preco";
    erro("rt-erro-3", "");
    atualizarCampoValor();
    mostra(3);
  });

  /* ---------- contas ---------- */
  // Até 31/12/2026: PIS/COFINS e ISS dentro do total.  A partir de 2027: CBS sobre o valor sem impostos, ISS dentro do total.
  function c2026Total(T, iss) { var pc = T * empresa.pc / 100, i = T * iss; return { ano: 2026, total: T, pc: pc, cbs: 0, iss: i, liq: T - pc - i }; }
  function c2026Liq(L, iss) { return c2026Total(L / (1 - empresa.pc / 100 - iss), iss); }
  function c2027Total(T, iss) { var t = aliqCbs() / 100, i = T * iss, liq = (T - i) / (1 + t); return { ano: 2027, total: T, pc: 0, cbs: liq * t, iss: i, liq: liq }; }
  function c2027Liq(L, iss) { var t = aliqCbs() / 100; return c2027Total(L * (1 + t) / (1 - iss), iss); }

  /* ---------- etiqueta do preço ---------- */
  function el(tag, cls, texto) { var e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; }
  function etiqueta(c, issPct, destaque) {
    var caixa = el("div", "rt-etiqueta" + (destaque ? " rt-destaque" : ""));
    caixa.appendChild(el("span", "mini-rot", "Etiqueta do seu preço · " + quando(String(c.ano))));
    var lista = el("dl");
    function linha(rotulo, valor, cls, detalhe) {
      var d = el("div", cls || "");
      var dt = el("dt", null, rotulo);
      if (detalhe) dt.appendChild(el("small", null, detalhe));
      d.appendChild(dt); d.appendChild(el("dd", null, brl(valor)));
      lista.appendChild(d);
    }
    var impostos = c.pc + c.cbs + c.iss, texto;
    if (c.ano === 2026) {
      // Até 31/12/2026 não há separação: o preço é um valor único, com os impostos embutidos.
      var dentro = "Embutidos no valor: PIS + COFINS " + pct(empresa.pc) + ": " + brl(c.pc) + " · ISS " + pct(issPct) + ": " + brl(c.iss);
      linha("Valor do serviço (impostos embutidos)", c.total, "rt-etq-total", dentro);
      caixa.appendChild(lista);
      caixa.appendChild(el("p", "rt-etq-nota", "Até 31/12/2026 o preço é um valor único, com os impostos dentro, e a nota sai com " + brl(c.total) +
        ". Desse valor, " + brl(impostos) + " são impostos e " + brl(c.liq) + " ficam para a empresa."));
      texto = "Valor do serviço: " + brl(c.total) + " (impostos embutidos)";
    } else {
      var detalhe = "CBS " + pct(aliqCbs()) + ": " + brl(c.cbs) + " · ISS " + pct(issPct) + ": " + brl(c.iss);
      linha("Valor do serviço", c.liq);
      linha("+ Impostos", impostos, "", detalhe);
      linha("= Total a cobrar do cliente", c.total, "rt-etq-total");
      caixa.appendChild(lista);
      caixa.appendChild(el("p", "rt-etq-nota", "Na nota fiscal, o serviço sai com " + brl(c.total - c.cbs) + " (ISS incluído) e a CBS de " + brl(c.cbs) + " vem destacada, somando " + brl(c.total) + "."));
      texto = "Valor do serviço: " + brl(c.liq) + "\nImpostos: " + brl(impostos) + " (" + detalhe + ")\nTotal: " + brl(c.total);
    }
    var copiar = el("button", "link-seta rt-copiar", "Copiar etiqueta");
    copiar.type = "button";
    copiar.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(texto).then(function () { copiar.textContent = "Etiqueta copiada"; setTimeout(function () { copiar.textContent = "Copiar etiqueta"; }, 2500); });
    });
    caixa.appendChild(copiar);
    return caixa;
  }

  /* ---------- etapa 3: valores e cálculo ---------- */
  $("rt-3").addEventListener("submit", function (ev) {
    ev.preventDefault();
    var p = marcado("rt-pergunta");
    if (!p) return mostra(2);
    var per = marcado("rt-periodo");
    if (PERGUNTAS[p].periodo && !per) return erro("rt-erro-3", "Escolha o período: até 31/12/2026 ou a partir de 01/01/2027.");
    var valor = numero($("rt-valor").value), issPct = numero($("rt-iss").value), fat = numero($("rt-fat").value);
    if (!(valor > 0) || valor > 1e10) return erro("rt-erro-3", "Informe um valor válido, por exemplo 10.000,00.");
    if (issPct === null || !(issPct >= 0 && issPct <= 5)) return erro("rt-erro-3", "Informe a alíquota de ISS entre 0% e 5%, por exemplo 2,00.");
    if (fat !== null && !(fat >= 0)) return erro("rt-erro-3", "Informe o faturamento mensal em reais ou deixe em branco.");
    erro("rt-erro-3", "");
    // "Fica para a empresa" = total cobrado menos TODOS os impostos sobre o faturamento:
    // até 2026 PIS + COFINS + ISS; a partir de 2027 CBS + ISS.
    var iss = issPct / 100, a, b, principal, outro, rot, valorTxt, sub, ano = "", msg, cmpRot, cmpTexto;
    var outroPer = per === "2026" ? "2027" : "2026";
    var seFosse = outroPer === "2027" ? "Se fosse a partir de 01/01/2027" : "Se fosse até 31/12/2026";

    if (p === "fica") {
      // mesma condição = o mesmo valor cobrado do cliente
      a = c2026Total(valor, iss); b = c2027Total(valor, iss);
      principal = per === "2026" ? a : b; outro = per === "2026" ? b : a;
      rot = "Fica para a sua empresa";
      valorTxt = brl(principal.liq);
      sub = "Cobrando " + brl(valor) + " do cliente " + quando(per) + ", " + brl(principal.total - principal.liq) +
        " vão para os impostos sobre o faturamento (" + (per === "2026" ? "PIS, COFINS e ISS" : "CBS e ISS") + ").";
      var dl = outro.liq - principal.liq;
      cmpRot = "Para comparar: " + seFosse.toLowerCase().replace("se fosse ", "");
      cmpTexto = seFosse + ", cobrando os mesmos " + brl(valor) + ", ficariam " + brl(outro.liq) + " para a empresa" +
        (Math.abs(dl) < 0.005 ? " (o mesmo valor)." : " (" + brl(Math.abs(dl)) + (dl > 0 ? " a mais" : " a menos") + ").");
      msg = "cobrando " + brl(valor) + " " + quando(per) + ", ficam " + brl(principal.liq) + " para a empresa";
    } else if (p === "cobrar") {
      // mesma condição = o mesmo valor que fica para a empresa
      a = c2026Liq(valor, iss); b = c2027Liq(valor, iss);
      principal = per === "2026" ? a : b; outro = per === "2026" ? b : a;
      rot = "Cobre do seu cliente " + quando(per);
      valorTxt = brl(principal.total);
      sub = "para ficar com " + brl(valor) + " depois de todos os impostos sobre o faturamento (" + (per === "2026" ? "PIS, COFINS e ISS" : "CBS e ISS") + ").";
      var dt = outro.total - principal.total;
      cmpRot = "Para comparar: " + seFosse.toLowerCase().replace("se fosse ", "");
      cmpTexto = seFosse + ", para ficar com os mesmos " + brl(valor) + ", você cobraria " + brl(outro.total) +
        (Math.abs(dt) < 0.005 ? " (o mesmo valor)." : " (" + brl(Math.abs(dt)) + (dt > 0 ? " a mais" : " a menos") + ").");
      msg = "para ficar com " + brl(valor) + ", cobrar " + brl(principal.total) + " " + quando(per);
    } else if (p === "manter") {
      a = c2026Total(valor, iss); b = c2027Liq(a.liq, iss); principal = b; outro = a;
      var dif = b.total - a.total;
      rot = "A partir de 01/01/2027, cobre";
      valorTxt = brl(b.total);
      sub = "para continuar ficando com " + brl(a.liq) + ", como hoje ao cobrar " + brl(valor) + ". " +
        (Math.abs(dif) < 0.005 ? "O valor cobrado não muda." : (dif > 0 ? "São " : "São ") + brl(Math.abs(dif)) + " (" + pct(Math.abs(dif) / a.total * 100) + ") " + (dif > 0 ? "a mais" : "a menos") + " que hoje.");
      msg = "hoje cobro " + brl(valor) + "; a partir de 2027 devo cobrar " + brl(b.total);
    } else {
      a = c2026Total(valor, iss); b = c2027Total(valor, iss); principal = b; outro = a;
      var d = b.liq - a.liq;
      if (Math.abs(d) < 0.005) { rot = "Mantendo o preço, nada muda"; valorTxt = brl(0); }
      else { rot = d < 0 ? "Mantendo o preço, você recebe a menos por nota" : "Mantendo o preço, você recebe a mais por nota"; valorTxt = (d < 0 ? "− " : "+ ") + brl(Math.abs(d)); }
      sub = "Cobrando os mesmos " + brl(valor) + ", hoje ficam " + brl(a.liq) + " para a empresa; a partir de 01/01/2027 ficam " + brl(b.liq) +
        " (" + pct(Math.abs(d) / a.liq * 100) + " " + (d < 0 ? "a menos" : "a mais") + ").";
      if (fat > 0 && Math.abs(d) >= 0.005) {
        var anual = fat * 12 * d / valor;
        ano = "Faturando " + brl(fat) + " por mês, são cerca de " + brl(Math.abs(anual)) + (d < 0 ? " a menos" : " a mais") + " por ano para a empresa.";
      }
      msg = "mantendo " + brl(valor) + " em 2027, a empresa recebe " + brl(Math.abs(d)) + (d < 0 ? " a menos" : " a mais") + " por nota";
    }

    $("rt-r-pergunta").textContent = PERGUNTAS[p].titulo;
    var informado = (p === "cobrar" ? "Quer que fique para a empresa: " : "Valor cobrado do cliente, com impostos: ") + brl(valor);
    if (per) informado = (per === "2026" ? "Até 31/12/2026" : "A partir de 01/01/2027") + " · " + informado;
    else informado = "Hoje · " + informado;
    if (p === "preco" && fat > 0) informado += " · Faturamento mensal: " + brl(fat);
    $("rt-r-informado").textContent = informado;
    $("rt-r-rot").textContent = rot;
    $("rt-r-valor").textContent = valorTxt;
    $("rt-r-sub").textContent = sub;
    $("rt-r-ano").textContent = ano;
    $("rt-r-ano").hidden = !ano;

    if (p === "manter" || p === "preco") {
      cmpRot = "Para comparar: como é hoje, até 31/12/2026";
      cmpTexto = "Hoje você cobra " + brl(a.total) + " e ficam " + brl(a.liq) + " para a empresa, depois do PIS, da COFINS e do ISS.";
    }
    // Em cima, só a etiqueta do período da pergunta; no final, o comentário com o outro período.
    var caixa = $("rt-etiquetas");
    caixa.textContent = "";
    caixa.appendChild(etiqueta(principal, issPct, true));
    $("rt-cmp-rot").textContent = cmpRot;
    $("rt-cmp-texto").textContent = cmpTexto;
    var cmp = $("rt-cmp-etq");
    cmp.textContent = "";
    cmp.appendChild(etiqueta(outro, issPct, false));

    $("rt-t-2026").textContent = brl(a.total);
    $("rt-t-2027").textContent = brl(b.total);
    $("rt-pc-2026").textContent = brl(a.pc);
    $("rt-cbs-2027").textContent = brl(b.cbs);
    $("rt-iss-2026").textContent = brl(a.iss);
    $("rt-iss-2027").textContent = brl(b.iss);
    $("rt-liq-2026").textContent = brl(a.liq);
    $("rt-liq-2027").textContent = brl(b.liq);
    $("rt-l-pc").textContent = "(" + pct(empresa.pc) + ")";
    $("rt-l-cbs").textContent = "(" + pct(aliqCbs()) + ")";
    $("rt-l-iss").textContent = "(" + pct(issPct) + ")";

    var nota = "A simulação compara somente os impostos sobre o consumo: PIS, COFINS e ISS até 31/12/2026 com CBS e ISS a partir de 01/01/2027. " +
      "\"Fica para a empresa\" é o valor depois desses impostos. Ramo de atividade considerado: " + grupo().nome + ".";
    if (empresa.t === "LR" && empresa.pc > 4) nota += " No Lucro Real não cumulativo, os créditos de PIS e COFINS de hoje (e os créditos de CBS a partir de 2027) não entram nesta simulação.";
    nota += " Simulação informativa; os valores finais dependem da regulamentação e do seu enquadramento.";
    $("rt-r-nota").textContent = nota;
    $("rt-r-wa").href = waLink("Olá! Sou da empresa " + empresa.r + " e fiz a simulação da Reforma Tributária: " + msg + ". Quero conversar sobre o resultado.");
    mostra(4);
  });

  raiz.querySelectorAll("[data-voltar]").forEach(function (b) {
    b.addEventListener("click", function () {
      var n = +b.getAttribute("data-voltar");
      if (n === 1) { $("rt-aviso").hidden = true; campoCnpj.focus(); }
      mostra(n);
    });
  });

  carregar().catch(function () { /* tenta de novo ao consultar */ });
})();
