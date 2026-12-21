/* ===================== Calculadora Reforma Tributária (clientes Hiper) ===================== */
(function () {
  "use strict";
  var raiz = document.getElementById("rt");
  if (!raiz) return;

  var WA = "552732235977";
  var API = "/api/calculadora";
  var TRIB = { LP: "Lucro Presumido", LR: "Lucro Real" };
  var pacote = null, empresa = null, cnpjAtual = "", modo = "cliente";
  // Simulação sem identificação: o próprio usuário escolhe a atividade. Reduções da LC 214/2025
  // sobre as alíquotas da CBS e do IBS: art. 127 (30%), arts. 128 a 130 (60%), art. 261 (locação, 70%); hotelaria, regime específico (40%).
  var ATIVIDADES = {
    GERAL:     { nome: "Serviços em geral", reducao: 0 },
    SAUDE:     { nome: "Saúde", reducao: 60 },
    EDUCACAO:  { nome: "Educação", reducao: 60 },
    PROFISSAO: { nome: "Profissão regulamentada, com direito à redução", reducao: 30 },
    PROFISSAO_SEM: { nome: "Profissão regulamentada, sem direito à redução", reducao: 0 },
    LOCACAO:   { nome: "Locação de imóveis", reducao: 70 },
    HOTELARIA: { nome: "Hotelaria", reducao: 40 }
  };
  var PC = { LP: 3.65, LR: 9.25, LRC: 3.65 }; // LRC = Lucro Real no regime cumulativo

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
    var num = parseInt(n, 10);
    raiz.querySelectorAll(".sim-passo").forEach(function (el) { el.hidden = el.getAttribute("data-passo") !== String(n); });
    raiz.querySelectorAll(".sim-etapas li").forEach(function (li) { var e = +li.getAttribute("data-e"); li.className = e === num ? "ativa" : (e < num ? "feita" : ""); });
    // Barra com "Sair" a partir da etapa 2, como cliente identificado ou na simulação livre.
    var barra = $("rt-barra");
    if (barra) {
      barra.hidden = !(num >= 2 && empresa);
      if (empresa) $("rt-barra-quem").textContent = empresa.anon ? "Simulação sem identificação" : "Cliente Hiper: " + empresa.r;
    }
    var alvo = $("calculadora"); if (alvo && alvo.getBoundingClientRect().top < 0) alvo.scrollIntoView({ behavior: "smooth" });
  }
  function erro(id, msg) { var e = $(id); e.textContent = msg || ""; e.hidden = !msg; }
  function aviso(titulo, texto, msgWa, base) {
    base = base || "rt-aviso";
    $(base + "-titulo").textContent = titulo;
    $(base + "-texto").textContent = texto;
    $(base + "-wa").href = waLink(msgWa);
    $(base).hidden = false;
  }

  /* ---------- consulta no servidor ----------
     Daqui só sai um identificador calculado com o CNPJ e o código. O servidor devolve o
     registro dessa empresa, cifrado, e ele é aberto aqui mesmo. A lista nunca é baixada. */
  function carregar() {
    if (pacote && !pacote.semServidor) return Promise.resolve(pacote);
    return fetch(API).then(function (r) {
      if (!r.ok) throw new Error("dados");
      return r.json();
    }).then(function (j) {
      pacote = normalizar(j);
      mostrarAliquotas();
      return pacote;
    });
  }
  // Os 10,5% de 2027 são CBS 10,4% + IBS 0,1%. Um pacote antigo do servidor, sem "ibs",
  // trazia em "cbs" o total (10,5): nesse caso separamos 0,1 ponto para o IBS.
  function normalizar(j) {
    if (typeof j.ibs !== "number") { j.ibs = 0.1; j.cbs = Math.max(0, (+j.cbs || 10.5) - j.ibs); }
    if (!j.grupos) j.grupos = {};
    return j;
  }
  function mostrarAliquotas() {
    var v = { cbs: pacote.cbs, ibs: pacote.ibs, cbsibs: pacote.cbs + pacote.ibs };
    document.querySelectorAll("[data-rt]").forEach(function (el) {
      var k = el.getAttribute("data-rt");
      if (k in v) el.textContent = pct(v[k]);
    });
  }
  function buscar(id, prova) {
    var corpo = { id: id }; if (prova) corpo.prova = prova;
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo) }).then(function (r) {
      if (r.status === 404) return null;
      if (r.ok) return r.json();
      if (r.status !== 429) throw new Error("consulta");
      return r.json().then(function (j) { var e = new Error("limite"); e.aviso = j.erro; throw e; });
    });
  }
  // A empresa só abre com o CNPJ e o código do cliente na Hiper (com ou sem zeros à esquerda).
  function abrir(cnpj, codigo) {
    if (pacote.versao >= 3) return abrirV3(cnpj, codigo);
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

  // Versão 3 do cadastro: o servidor acha a empresa só pelo CNPJ (id) e confere o código pela
  // "prova". Assim ele conta os erros por empresa e trava quem tenta adivinhar o código.
  //   A = PBKDF2(CNPJ)            -> id = 16 primeiros bytes de SHA-256("id" + A)
  //   B = PBKDF2(A + "|" + código) -> prova = bytes 0..15, chave AES = bytes 16..47
  function pbkdf2(material, bits) {
    return crypto.subtle.importKey("raw", material, "PBKDF2", false, ["deriveBits"]).then(function (base) {
      return crypto.subtle.deriveBits({ name: "PBKDF2", salt: b64(pacote.sal), iterations: pacote.iteracoes, hash: "SHA-256" }, base, bits);
    }).then(function (b) { return new Uint8Array(b); });
  }
  function abrirV3(cnpj, codigo) {
    var enc = new TextEncoder(), A, B;
    return pbkdf2(enc.encode("cnpj|" + cnpj), 256).then(function (a) {
      A = a;
      return crypto.subtle.digest("SHA-256", juntar(enc.encode("id"), A));
    }).then(function (h) {
      return pbkdf2(juntar(A, enc.encode("|" + String(parseInt(codigo, 10)))), 384).then(function (b) {
        B = b;
        return buscar(hex(new Uint8Array(h).slice(0, 16)), hex(B.slice(0, 16)));
      });
    }).then(function (caixa) {
      if (!caixa) return null;
      return crypto.subtle.importKey("raw", B.slice(16, 48), "AES-GCM", false, ["decrypt"]).then(function (chave) {
        return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(caixa.i) }, chave, b64(caixa.c));
      }).then(function (claro) { return JSON.parse(new TextDecoder().decode(claro)); });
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

  /* ---------- campo da alíquota de ISS ----------
     Digitação livre: números e uma vírgula (o ponto vira vírgula), até 2 casas, máximo 5.
     Ao clicar no campo, um 0,00 já preenchido some, e o primeiro número digitado aparece como
     foi digitado (2 fica 2; depois a pessoa completa com vírgula, se quiser: 2,5).
     Outro valor já preenchido fica todo selecionado, e o que se digita o substitui.
     Ao sair do campo, completa as casas: 2 vira 2,00 e 2,5 vira 2,50. */
  function mascaraIss(campo) {
    var eraZero = false;
    campo.addEventListener("focus", function () {
      eraZero = campo.value !== "" && numero(campo.value) === 0;
      if (eraZero) campo.value = "";
      else setTimeout(function () { try { campo.select(); } catch (e) { /* sem seleção */ } }, 0);
    });
    campo.addEventListener("input", function () {
      var v = campo.value.replace(/\./g, ",").replace(/[^\d,]/g, "");
      var k = v.indexOf(",");
      if (k >= 0) v = v.slice(0, k + 1) + v.slice(k + 1).replace(/,/g, "").slice(0, 2);
      if (k === 0) v = "0" + v;
      if (v !== campo.value) campo.value = v;
    });
    campo.addEventListener("blur", function () {
      if (campo.value === "" && eraZero) campo.value = "0,00";
      else completarCentavos(campo);
      eraZero = false;
    });
  }
  mascaraIss($("rt-iss"));
  mascaraIss($("rt-livre-iss"));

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
      modo = "cliente";
      preencherEmpresa();
      mostra(2);
    }).catch(function (e) {
      botao.disabled = false;
      erro("rt-erro-1", (e && e.aviso) || "Não foi possível consultar agora. Tente de novo em instantes.");
    });
  });

  /* ---------- etapa 1: escolher como entrar ---------- */
  $("rt-e-cliente").addEventListener("click", function () { modo = "cliente"; mostra("1c"); campoCnpj.focus(); });
  $("rt-e-livre").addEventListener("click", function () { modo = "livre"; mostra("1l"); });

  /* ---------- etapa 1: simulação sem identificação ---------- */
  var campoIssLivre = $("rt-livre-iss");
  campoIssLivre.addEventListener("input", function () { erro("rt-erro-1l", ""); });
  raiz.querySelectorAll('input[name="rt-trib"], input[name="rt-ativ"]').forEach(function (r) {
    r.addEventListener("change", function () {
      erro("rt-erro-1l", ""); $("rt-aviso-l").hidden = true;
      if (r.name === "rt-ativ") {
        var loc = r.value === "LOCACAO";
        if (loc && !campoIssLivre.value) campoIssLivre.value = "0,00";
        $("rt-livre-iss-ajuda").textContent = loc
          ? "O aluguel de imóveis não paga ISS: deixe 0,00. Se a empresa também emite nota de serviço com ISS, clique no campo e digite a alíquota."
          : "A alíquota que aparece nas suas notas fiscais de serviço, entre 0% e 5%. Exemplo: 2 ou 2,5.";
      }
    });
  });
  $("rt-1l").addEventListener("submit", function (ev) {
    ev.preventDefault();
    $("rt-aviso-l").hidden = true;
    var t = marcado("rt-trib"), a = marcado("rt-ativ"), issTxt = campoIssLivre.value, iss = numero(issTxt);
    if (!t) return erro("rt-erro-1l", "Escolha a forma de tributação da empresa.");
    if (t === "SN") {
      erro("rt-erro-1l", "");
      return aviso("O Simples Nacional tem regras próprias",
        "Empresas do Simples Nacional têm regras próprias na Reforma Tributária e não usam esta calculadora, feita para o Lucro Presumido e o Lucro Real. Fale com a Hiper para uma análise do seu caso.",
        "Olá! Minha empresa é do Simples Nacional e quero entender como a Reforma Tributária afeta o meu preço.", "rt-aviso-l");
    }
    if (!a) return erro("rt-erro-1l", "Escolha a atividade principal da empresa.");
    if (a === "VENDA") {
      erro("rt-erro-1l", "");
      return aviso("A venda de imóveis precisa de uma análise própria",
        "Na venda de imóveis, a CBS e o IBS têm redução de 50% e redutores na base de cálculo (redutor de ajuste e redutor social), que dependem do valor de aquisição e de cada imóvel. Fale com a Hiper para uma análise do seu caso.",
        "Olá! Minha empresa vende imóveis e quero entender como a Reforma Tributária afeta as minhas operações.", "rt-aviso-l");
    }
    if (!issTxt.trim() || iss === null || !(iss >= 0 && iss <= 5)) return erro("rt-erro-1l", "Informe a alíquota de ISS entre 0% e 5%, por exemplo 2,00. Se a empresa não paga ISS, informe 0.");
    erro("rt-erro-1l", "");
    // A simulação sem identificação não depende do servidor: sem ele, usa as alíquotas padrão.
    carregar().catch(function () {
      if (!pacote) pacote = normalizar({ cbs: 10.4, ibs: 0.1, grupos: {}, semServidor: true });
    }).then(function () {
      empresa = { anon: true, r: "Simulação sem identificação", t: t === "LRC" ? "LR" : t, pc: PC[t], iss: iss, g: a, grupoLocal: ATIVIDADES[a] };
      modo = "livre";
      preencherEmpresa();
      mostra(2);
    }).catch(function () { erro("rt-erro-1l", "Não foi possível carregar a calculadora agora. Tente de novo em instantes."); });
  });

  /* ---------- etapa 2: cenário ---------- */
  function grupo() {
    if (empresa && empresa.grupoLocal) return empresa.grupoLocal;
    return pacote.grupos[empresa.g] || { nome: "Padrão (sem redução)", reducao: 0 };
  }
  function aliqCbs() { return pacote.cbs * (1 - grupo().reducao / 100); }
  function aliqIbs() { return pacote.ibs * (1 - grupo().reducao / 100); }

  function preencherEmpresa() {
    var g = grupo();
    $("rt-emp-rot").textContent = empresa.anon ? "Dados informados por você" : "Empresa";
    $("rt-razao").textContent = empresa.r;
    $("rt-r-outro").textContent = empresa.anon ? "Mudar os dados da simulação" : "Consultar outro CNPJ";
    $("rt-trib").textContent = TRIB[empresa.t];
    $("rt-ramo").textContent = g.nome + (g.reducao ? " (redução de " + g.reducao + "%)" : "");
    $("rt-pc").textContent = pct(empresa.pc) + (empresa.pc > 4 ? " (não cumulativo)" : " (cumulativo)");
    $("rt-cbs").textContent = pct(aliqCbs()) + (g.reducao ? " (" + pct(pacote.cbs) + " com redução)" : "");
    $("rt-ibs").textContent = pct(aliqIbs()) + (g.reducao ? " (" + pct(pacote.ibs) + " com redução)" : "");
    var iss = $("rt-iss");
    if (empresa.anon) {
      iss.value = empresa.iss.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $("rt-iss-ajuda").textContent = "Alíquota que você informou. Para mudar, clique no campo e digite a nova.";
    } else if (empresa.iss) {
      iss.value = empresa.iss.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      $("rt-iss-ajuda").textContent = "Alíquota que aparece nas suas notas fiscais de serviço. Para mudar, clique no campo e digite a nova.";
    } else if (empresa.g === "LOCACAO") {
      iss.value = "0,00";
      $("rt-iss-ajuda").textContent = "O aluguel de imóveis não paga ISS: deixe 0,00. Se a empresa também emite nota com ISS, clique no campo e digite a alíquota.";
    } else {
      iss.value = "";
      $("rt-iss-ajuda").textContent = "Não encontramos notas recentes com ISS. Informe a alíquota do seu município, por exemplo 2 ou 2,5.";
    }
    limparEscolhas();
  }
  function limparEscolhas() {
    raiz.querySelectorAll('input[name="rt-pergunta"], input[name="rt-periodo"]').forEach(function (r) { r.checked = false; });
    $("rt-valor").value = "";
    $("rt-fat").value = "";
    $("rt-reaj").value = "";
    erro("rt-erro-2", ""); erro("rt-erro-3", "");
  }
  function marcado(nome) { var m = raiz.querySelector('input[name="' + nome + '"]:checked'); return m ? m.value : null; }

  var PERGUNTAS = {
    ajuste: { titulo: "Tenho contratos em andamento. Como devo ajustar o valor, substituindo os impostos que saem pelos que entram em 2027?", periodo: false },
    fica:   { titulo: "Quanto sobra para mim de cada nota que eu emito, depois de pagar os impostos?", periodo: true },
    cobrar: { titulo: "Quero receber um valor certo, já livre de impostos. Quanto preciso cobrar do meu cliente?", periodo: true },
    manter: { titulo: "Em 2027 os impostos mudam. Quanto eu preciso cobrar pelo meu serviço para continuar ganhando o mesmo que ganho hoje, depois de pagar os impostos?", periodo: false },
    preco:  { titulo: "Se eu mantiver o mesmo preço de hoje em 2027, vou ganhar ou perder dinheiro? Quanto?", periodo: false },
    impostos: { titulo: "Quanto eu pago de impostos hoje e quanto vou pagar a partir de 2027?", periodo: false },
    reajuste: { titulo: "De quanto precisa ser o reajuste do meu preço, em porcentagem, para eu não perder dinheiro em 2027?", periodo: false },
    repasse: { titulo: "Se eu não quiser repassar todo o aumento para o meu cliente, quanto eu deixo de ganhar?", periodo: false },
    contrato: { titulo: "Tenho um contrato com valor fixo que vai continuar em 2027. Quanto vou perder se o valor não mudar?", periodo: false },
    nota: { titulo: "Como vai ficar a minha nota fiscal a partir de 2027?", periodo: false }
  };
  function quando(per) { return per === "2027" ? "a partir de 01/01/2027" : "até 31/12/2026"; }

  function atualizarCampoValor() {
    var p = marcado("rt-pergunta"), per = marcado("rt-periodo"), rot, ajuda;
    var q = per ? " " + quando(per) : "";
    var imp = per === "2027" ? "com CBS, IBS e ISS incluídos" : "com PIS, COFINS e ISS incluídos";
    if (p === "fica") {
      rot = "Valor total cobrado do cliente" + q + ", já com impostos (R$)";
      ajuda = "Valor total da nota fiscal, " + imp + ".";
    } else if (p === "cobrar") {
      rot = "Quanto você quer que fique para a empresa" + q + " (R$)";
      ajuda = "Valor já descontado dos impostos tratados na reforma: " + (per === "2027" ? "CBS, IBS e ISS." : per === "2026" ? "PIS, COFINS e ISS." : "PIS, COFINS e ISS até 2026; CBS, IBS e ISS a partir de 2027.");
    } else if (p === "ajuste") {
      rot = "Valor atual do contrato, já com impostos (R$)";
      ajuda = "O valor que vai hoje na nota fiscal, com PIS, COFINS e ISS incluídos.";
    } else if (p === "impostos") {
      rot = "Quanto você fatura por mês hoje, já com impostos (R$)";
      ajuda = "A soma das suas notas fiscais de um mês. Para 2027, consideramos o mesmo faturamento.";
    } else if (p === "contrato") {
      rot = "Valor mensal do contrato hoje, já com impostos (R$)";
      ajuda = "O valor que vai na nota fiscal todo mês, com PIS, COFINS e ISS incluídos.";
    } else if (p === "nota") {
      rot = "Valor do serviço na nota fiscal, com o ISS incluído (R$)";
      ajuda = "O valor que hoje você coloca na nota. A partir de 2027, a CBS e o IBS são somados por fora, em destaque.";
    } else if (p === "reajuste") {
      rot = "Um preço que você cobra hoje, já com impostos (R$)";
      ajuda = "Serve de exemplo. O percentual de reajuste vale para todos os seus preços.";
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
    $("rt-fat-campo").hidden = p !== "preco" && p !== "repasse";
    $("rt-reaj-campo").hidden = p !== "repasse";
    erro("rt-erro-3", "");
    atualizarCampoValor();
    mostra(3);
  });

  /* ---------- contas ---------- */
  // Até 31/12/2026: PIS/COFINS e ISS dentro do total.
  // A partir de 2027 (L = líquido, i = ISS, t = CBS + IBS já com a redução do ramo):
  //   preço do serviço S = L / (1 - i), com o ISS por dentro (ISS = S x i);
  //   CBS e IBS = L x alíquota: o ISS fica fora da base delas (LC 214/2025, art. 12, § 2º, V)
  //   e elas não entram na base do ISS;
  //   total da nota T = S + CBS + IBS.  Partindo do total: L = T / (1 / (1 - i) + t).
  function c2026Total(T, iss) { var pc = T * empresa.pc / 100, i = T * iss; return { ano: 2026, total: T, pc: pc, cbs: 0, ibs: 0, iss: i, liq: T - pc - i }; }
  function c2026Liq(L, iss) { return c2026Total(L / (1 - empresa.pc / 100 - iss), iss); }
  function c2027Total(T, iss) {
    var tc = aliqCbs() / 100, ti = aliqIbs() / 100, liq = T / (1 / (1 - iss) + tc + ti), servico = liq / (1 - iss);
    return { ano: 2027, total: T, pc: 0, cbs: liq * tc, ibs: liq * ti, iss: servico * iss, liq: liq };
  }
  function c2027Liq(L, iss) { var t = (aliqCbs() + aliqIbs()) / 100; return c2027Total(L / (1 - iss) + L * t, iss); }

  /* ---------- etiqueta do preço ---------- */
  function el(tag, cls, texto) { var e = document.createElement(tag); if (cls) e.className = cls; if (texto != null) e.textContent = texto; return e; }
  function etiqueta(c, issPct, destaque) {
    var caixa = el("div", "rt-etiqueta" + (destaque ? " rt-destaque" : ""));
    caixa.appendChild(el("span", "mini-rot", (c.ano === 2026 ? "Etiqueta do seu preço · " : "📝 Como preencher a sua nota fiscal · ") + quando(String(c.ano))));
    var lista = el("dl");
    function linha(rotulo, valor, cls, detalhe) {
      var d = el("div", cls || "");
      var dt = el("dt", null, rotulo);
      if (detalhe) dt.appendChild(el("small", null, detalhe));
      d.appendChild(dt); d.appendChild(el("dd", null, brl(valor)));
      lista.appendChild(d);
    }
    var impostos = c.pc + c.cbs + c.ibs + c.iss, texto;
    if (c.ano === 2026) {
      // Até 31/12/2026 não há separação: o preço é um valor único, com os impostos embutidos.
      var dentro = "Embutidos no valor: PIS + COFINS " + pct(empresa.pc) + ": " + brl(c.pc) + " · ISS " + pct(issPct) + ": " + brl(c.iss);
      linha("Valor do serviço (impostos embutidos)", c.total, "rt-etq-total", dentro);
      caixa.appendChild(lista);
      caixa.appendChild(el("p", "rt-etq-nota", "Até 31/12/2026 o preço é um valor único, com os impostos dentro, e a nota sai com " + brl(c.total) +
        ". Desse valor, " + brl(impostos) + " são impostos e " + brl(c.liq) + " ficam para a empresa."));
      texto = "Valor do serviço: " + brl(c.total) + " (impostos embutidos)";
    } else {
      // Na ordem em que a pessoa preenche a nota; o que fica para a empresa vai num bloco separado.
      // Valores em centavos, para a soma das linhas da nota bater exatamente com o total.
      var r2 = function (v) { return Math.round(v * 100 + 1e-7) / 100; };
      var servico = r2(c.total) - r2(c.cbs) - r2(c.ibs);
      linha("Valor do serviço (digite este valor no campo \"Valor do serviço\" da nota)", servico, "rt-etq-servico", "O ISS de " + brl(c.iss) + " já está dentro desse valor.");
      linha("CBS " + pct(aliqCbs()) + " (destacar na nota)", c.cbs);
      linha("IBS " + pct(aliqIbs()) + " (destacar na nota)", c.ibs);
      linha("Total que o seu cliente vai pagar", c.total, "rt-etq-total");
      caixa.appendChild(lista);
      var fica = el("div", "rt-etq-fica");
      var ficaTxt = el("span", null, "💰 O que fica para a sua empresa");
      ficaTxt.appendChild(el("small", null, "É o que sobra depois de pagar o ISS, a CBS e o IBS."));
      fica.appendChild(ficaTxt); fica.appendChild(el("strong", null, brl(c.liq)));
      caixa.appendChild(fica);
      texto = "Como preencher a nota fiscal (" + quando("2027") + ")\nValor do serviço: " + brl(servico) + " (ISS de " + brl(c.iss) + " incluído)\nCBS (destacar): " + brl(c.cbs) +
        "\nIBS (destacar): " + brl(c.ibs) + "\nTotal que o cliente paga: " + brl(c.total) + "\nFica para a empresa: " + brl(c.liq);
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
    var reaj = numero($("rt-reaj").value);
    if (p === "repasse" && (reaj === null || !(reaj >= 0 && reaj <= 100))) return erro("rt-erro-3", "Informe o reajuste que pretende dar, entre 0% e 100%, por exemplo 3 ou 2,5.");
    erro("rt-erro-3", "");
    // "Fica para a empresa" = total cobrado menos TODOS os impostos sobre o faturamento:
    // até 2026 PIS + COFINS + ISS; a partir de 2027 CBS + IBS + ISS.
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
        " vão para os impostos sobre o faturamento (" + (per === "2026" ? "PIS, COFINS e ISS" : "CBS, IBS e ISS") + ").";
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
      sub = "para ficar com " + brl(valor) + " depois de todos os impostos sobre o faturamento (" + (per === "2026" ? "PIS, COFINS e ISS" : "CBS, IBS e ISS") + ").";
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
    } else if (p === "ajuste") {
      // Contrato em andamento: tira PIS, COFINS e ISS do valor de hoje, chega ao que fica para a
      // empresa e, a partir dele, monta o valor de 2027 com ISS, CBS e IBS (mesma conta da pergunta "manter").
      a = c2026Total(valor, iss); b = c2027Liq(a.liq, iss); principal = b; outro = a;
      var ra = (b.total / a.total - 1) * 100;
      rot = "Novo valor do contrato a partir de 01/01/2027";
      valorTxt = brl(b.total);
      sub = "Do contrato de " + brl(valor) + " saem o PIS e a COFINS (" + brl(a.pc) + ") e entram a CBS (" + brl(b.cbs) + ") e o IBS (" + brl(b.ibs) + "). O ISS continua. " +
        (Math.abs(ra) < 0.005 ? "O valor do contrato não muda" : "O contrato passa para " + brl(b.total) + " (" + (ra > 0 ? "+" : "−") + pct(Math.abs(ra)) + ")") +
        ", e continuam ficando " + brl(a.liq) + " para a empresa.";
      msg = "meu contrato de " + brl(valor) + " deve passar para " + brl(b.total) + " a partir de 2027, trocando PIS e COFINS por CBS e IBS";
    } else if (p === "impostos") {
      // mesmo faturamento nos dois períodos
      a = c2026Total(valor, iss); b = c2027Total(valor, iss); principal = b; outro = a;
      var ia = a.total - a.liq, ib = b.total - b.liq, di = ib - ia;
      rot = "Impostos por mês a partir de 01/01/2027";
      valorTxt = brl(ib);
      sub = "Faturando " + brl(valor) + " por mês, hoje você paga " + brl(ia) + " de PIS, COFINS e ISS. A partir de 01/01/2027, com o mesmo faturamento, passa a pagar " +
        brl(ib) + " de CBS, IBS e ISS" + (Math.abs(di) < 0.005 ? ", o mesmo valor." : ": " + brl(Math.abs(di)) + (di > 0 ? " a mais" : " a menos") + " por mês.");
      ano = "Em um ano: " + brl(ia * 12) + " hoje e " + brl(ib * 12) + " a partir de 2027" +
        (Math.abs(di) < 0.005 ? "." : " (" + brl(Math.abs(di * 12)) + (di > 0 ? " a mais" : " a menos") + " em impostos).");
      msg = "faturando " + brl(valor) + " por mês, pago " + brl(ia) + " de impostos hoje e vou pagar " + brl(ib) + " a partir de 2027";
    } else if (p === "reajuste") {
      a = c2026Total(valor, iss); b = c2027Liq(a.liq, iss); principal = b; outro = a;
      var rj = (b.total / a.total - 1) * 100;
      if (Math.abs(rj) < 0.005) { rot = "Você não precisa reajustar o preço"; valorTxt = pct(0); }
      else { rot = rj > 0 ? "Reajuste necessário a partir de 01/01/2027" : "Em 2027 você pode até reduzir o preço"; valorTxt = (rj > 0 ? "+ " : "− ") + pct(Math.abs(rj)); }
      sub = "Aplicando esse percentual a toda a sua tabela de preços e aos seus contratos, o que fica para a empresa depois dos impostos continua igual ao de hoje. Exemplo: um serviço de " +
        brl(a.total) + " hoje passa a " + brl(b.total) + " a partir de 01/01/2027, e continuam ficando " + brl(a.liq) + " para a empresa.";
      msg = "para não perder dinheiro em 2027, meu reajuste precisa ser de " + pct(rj);
    } else if (p === "repasse") {
      a = c2026Total(valor, iss);
      var novo = valor * (1 + reaj / 100), nec = c2027Liq(a.liq, iss), rjNec = (nec.total / a.total - 1) * 100;
      b = c2027Total(novo, iss); principal = b; outro = a;
      var dr = b.liq - a.liq;
      if (Math.abs(dr) < 0.005) { rot = "Com esse reajuste, você ganha o mesmo que hoje"; valorTxt = brl(0); }
      else { rot = dr < 0 ? "Com esse reajuste, você deixa de ganhar por nota" : "Com esse reajuste, você ganha a mais por nota"; valorTxt = (dr < 0 ? "− " : "+ ") + brl(Math.abs(dr)); }
      sub = "Reajustando " + pct(reaj) + ", o preço passa de " + brl(valor) + " para " + brl(novo) + " e ficam " + brl(b.liq) + " para a empresa, contra " + brl(a.liq) +
        " hoje. Para ganhar o mesmo que hoje, o reajuste precisaria ser de " + pct(rjNec) + " (preço de " + brl(nec.total) + ").";
      if (fat > 0 && Math.abs(dr) >= 0.005) {
        var anualR = fat * 12 * dr / valor;
        ano = "Faturando " + brl(fat) + " por mês, são cerca de " + brl(Math.abs(anualR / 12)) + (dr < 0 ? " a menos" : " a mais") + " por mês e " + brl(Math.abs(anualR)) + " por ano para a empresa.";
      }
      msg = "reajustando " + pct(reaj) + " em 2027, a empresa recebe " + brl(Math.abs(dr)) + (dr < 0 ? " a menos" : " a mais") + " por nota";
    } else if (p === "contrato") {
      a = c2026Total(valor, iss); b = c2027Total(valor, iss); principal = b; outro = a;
      var dc = b.liq - a.liq, nc = c2027Liq(a.liq, iss);
      if (Math.abs(dc) < 0.005) { rot = "Sem mudar o valor, você recebe o mesmo que hoje"; valorTxt = brl(0); }
      else { rot = dc < 0 ? "Sem mudar o valor, você perde por mês" : "Sem mudar o valor, você ganha a mais por mês"; valorTxt = (dc < 0 ? "− " : "+ ") + brl(Math.abs(dc)); }
      sub = "Com o contrato em " + brl(valor) + " por mês, hoje ficam " + brl(a.liq) + " para a empresa; a partir de 01/01/2027 ficam " + brl(b.liq) +
        ". Para receber exatamente o mesmo que hoje, o contrato precisaria ser de " + brl(nc.total) + " por mês" +
        (Math.abs(nc.total - valor) < 0.005 ? "." : " (reajuste de " + pct((nc.total / valor - 1) * 100) + ").");
      if (Math.abs(dc) >= 0.005) ano = "Em 12 meses: " + brl(Math.abs(dc * 12)) + (dc < 0 ? " a menos" : " a mais") + " para a empresa.";
      msg = "meu contrato de " + brl(valor) + " por mês, sem reajuste em 2027, rende " + brl(Math.abs(dc)) + (dc < 0 ? " a menos" : " a mais") + " por mês; o valor certo seria " + brl(nc.total);
    } else if (p === "nota") {
      // O valor informado é o serviço na nota, com o ISS dentro; CBS e IBS vão por fora.
      var tt = (aliqCbs() + aliqIbs()) / 100;
      b = c2027Total(valor + valor * (1 - iss) * tt, iss); a = c2026Total(valor, iss); principal = b; outro = a;
      rot = "Total da sua nota fiscal a partir de 01/01/2027";
      valorTxt = brl(b.total);
      sub = "Valor do serviço: " + brl(b.total - b.cbs - b.ibs) + ", com o ISS de " + brl(b.iss) + " incluído. Em destaque: CBS de " + brl(b.cbs) + " e IBS de " + brl(b.ibs) +
        ". O cliente paga " + brl(b.total) + " e ficam " + brl(b.liq) + " para a empresa.";
      msg = "um serviço de " + brl(valor) + " vai sair na nota com total de " + brl(b.total) + " a partir de 2027";
    } else {
      a = c2026Total(valor, iss); b = c2027Total(valor, iss); principal = b; outro = a;
      var d = b.liq - a.liq;
      if (Math.abs(d) < 0.005) { rot = "Mantendo o preço, nada muda"; valorTxt = brl(0); }
      else { rot = d < 0 ? "Mantendo o preço, você recebe a menos por nota" : "Mantendo o preço, você recebe a mais por nota"; valorTxt = (d < 0 ? "− " : "+ ") + brl(Math.abs(d)); }
      sub = "Cobrando os mesmos " + brl(valor) + ", hoje ficam " + brl(a.liq) + " para a empresa; a partir de 01/01/2027 ficam " + brl(b.liq) +
        " (" + pct(Math.abs(d) / a.liq * 100) + " " + (d < 0 ? "a menos" : "a mais") + ").";
      if (fat > 0 && Math.abs(d) >= 0.005) {
        var mensal = fat * d / valor;
        ano = "Faturando " + brl(fat) + " por mês, são cerca de " + brl(Math.abs(mensal)) + (d < 0 ? " a menos" : " a mais") + " por mês e " +
          brl(Math.abs(mensal * 12)) + " por ano para a empresa.";
      }
      msg = "mantendo " + brl(valor) + " em 2027, a empresa recebe " + brl(Math.abs(d)) + (d < 0 ? " a menos" : " a mais") + " por nota";
    }

    $("rt-r-pergunta").textContent = PERGUNTAS[p].titulo;
    var INFORMADO = { ajuste: "Contrato atual, com impostos: ", cobrar: "Quer que fique para a empresa: ", impostos: "Faturamento mensal, com impostos: ", contrato: "Contrato mensal, com impostos: ", nota: "Valor do serviço na nota, com ISS: " };
    var informado = (INFORMADO[p] || "Valor cobrado do cliente, com impostos: ") + brl(valor);
    if (per) informado = (per === "2026" ? "Até 31/12/2026" : "A partir de 01/01/2027") + " · " + informado;
    else if (p !== "nota") informado = "Hoje · " + informado;
    if (p === "repasse") informado += " · Reajuste pretendido: " + pct(reaj);
    if ((p === "preco" || p === "repasse") && fat > 0) informado += " · Faturamento mensal: " + brl(fat);
    $("rt-r-informado").textContent = informado;
    $("rt-r-rot").textContent = rot;
    $("rt-r-valor").textContent = valorTxt;
    $("rt-r-sub").textContent = sub;
    $("rt-r-ano").textContent = ano;
    $("rt-r-ano").hidden = !ano;

    if (!PERGUNTAS[p].periodo) {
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
    $("rt-ibs-2027").textContent = brl(b.ibs);
    $("rt-iss-2026").textContent = brl(a.iss);
    $("rt-iss-2027").textContent = brl(b.iss);
    $("rt-liq-2026").textContent = brl(a.liq);
    $("rt-liq-2027").textContent = brl(b.liq);
    $("rt-l-pc").textContent = "(" + pct(empresa.pc) + ")";
    $("rt-l-cbs").textContent = "(" + pct(aliqCbs()) + ")";
    $("rt-l-ibs").textContent = "(" + pct(aliqIbs()) + ")";
    $("rt-l-iss").textContent = "(" + pct(issPct) + ")";

    var nota = "A simulação compara somente os impostos sobre o consumo: PIS, COFINS e ISS até 31/12/2026 com CBS, IBS e ISS a partir de 01/01/2027. " +
      "\"Fica para a empresa\" é o valor depois desses impostos. Ramo de atividade considerado: " + grupo().nome + ".";
    if (empresa.t === "LR" && empresa.pc > 4) nota += " No Lucro Real não cumulativo, os créditos de PIS e COFINS de hoje (e os créditos de CBS e IBS a partir de 2027) não entram nesta simulação.";
    if (empresa.anon) {
      nota += " Tributação, atividade e ISS foram informados por você.";
      var gl = grupo();
      if (empresa.g === "LOCACAO") nota += " Na locação residencial, o redutor social de R$ 600,00 por imóvel (art. 260 da LC 214/2025) não entra nesta simulação.";
      else if (gl.reducao) nota += " A redução de " + gl.reducao + "% só vale se a atividade cumprir as condições da LC 214/2025.";
    }
    nota += " Simulação informativa; os valores finais dependem da regulamentação e do seu enquadramento.";
    $("rt-r-nota").textContent = nota;
    $("rt-r-wa").href = waLink(empresa.anon
      ? "Olá! Fiz a simulação da Reforma Tributária sem me identificar (" + TRIB[empresa.t] + ", " + grupo().nome + "): " + msg + ". Quero conversar sobre o resultado."
      : "Olá! Sou da empresa " + empresa.r + " e fiz a simulação da Reforma Tributária: " + msg + ". Quero conversar sobre o resultado.");
    mostra(4);
  });

  /* ---------- imprimir ou salvar em PDF ----------
     Usa a impressão do navegador ("Salvar como PDF" gera o arquivo). O layout de impressão
     esconde menus e botões e mostra um cabeçalho com data e dados da simulação. Nunca
     imprime o CNPJ nem o código do cliente. */
  function prepararImpressao() {
    var logo = document.querySelector(".marca img");
    if (logo) $("rt-print-logo").src = logo.currentSrc || logo.src;
    var agora = new Date(), g = grupo();
    var dados = [
      ["Gerado em", agora.toLocaleDateString("pt-BR") + " às " + agora.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })],
      [empresa.anon ? "Simulação" : "Empresa", empresa.anon ? "Sem identificação" : empresa.r],
      ["Tributação", TRIB[empresa.t] + (empresa.pc > 4 ? " (não cumulativo)" : " (cumulativo)")],
      ["Ramo de atividade", g.nome + (g.reducao ? " (redução de " + g.reducao + "%)" : "")],
      ["PIS + COFINS até 2026", pct(empresa.pc)],
      ["ISS", $("rt-iss").value ? $("rt-iss").value + "%" : "—"],
      ["CBS a partir de 2027", pct(aliqCbs())],
      ["IBS a partir de 2027", pct(aliqIbs())]
    ];
    var dl = $("rt-print-dados"); dl.textContent = "";
    dados.forEach(function (x) { var d = el("div"); d.appendChild(el("dt", null, x[0] + ":")); d.appendChild(el("dd", null, x[1])); dl.appendChild(d); });
    var det = raiz.querySelector(".rt-detalhe");
    if (det) { det.dataset.estavaAberto = det.open ? "1" : ""; det.open = true; }
  }
  function depoisImpressao() {
    var det = raiz.querySelector(".rt-detalhe");
    if (det && det.dataset.estavaAberto !== undefined) { det.open = det.dataset.estavaAberto === "1"; delete det.dataset.estavaAberto; }
  }
  $("rt-imprimir").addEventListener("click", function () { prepararImpressao(); window.print(); });
  // Também quando a pessoa usa Ctrl+P ou o menu do navegador na tela de resultado
  window.addEventListener("beforeprint", function () { if (empresa && !$("rt-4").hidden) prepararImpressao(); });
  window.addEventListener("afterprint", depoisImpressao);

  // Sair: esquece a empresa e os valores e volta à escolha entre cliente e não cliente.
  $("rt-sair").addEventListener("click", function () {
    empresa = null; cnpjAtual = ""; modo = "cliente";
    campoCnpj.value = ""; campoCodigo.value = ""; $("rt-livre-iss").value = ""; $("rt-iss").value = "";
    raiz.querySelectorAll('input[name="rt-trib"], input[name="rt-ativ"]').forEach(function (x) { x.checked = false; });
    $("rt-livre-iss-ajuda").textContent = "A alíquota que aparece nas suas notas fiscais de serviço, entre 0% e 5%. Exemplo: 2 ou 2,5.";
    limparEscolhas();
    $("rt-aviso").hidden = true; $("rt-aviso-l").hidden = true; erro("rt-erro-1", ""); erro("rt-erro-1l", "");
    mostra(1);
  });

  raiz.querySelectorAll("[data-voltar]").forEach(function (b) {
    b.addEventListener("click", function () {
      var n = +b.getAttribute("data-voltar");
      $("rt-aviso").hidden = true; $("rt-aviso-l").hidden = true;
      // Dentro da etapa 1, "Voltar" leva à escolha; das etapas seguintes, ao formulário do modo em uso.
      if (n === 1 && !b.closest('[data-passo^="1"]') && empresa) {
        if (modo === "livre") return mostra("1l");
        mostra("1c"); return campoCnpj.focus();
      }
      mostra(n);
    });
  });

  carregar().catch(function () { /* tenta de novo ao consultar */ });
})();
