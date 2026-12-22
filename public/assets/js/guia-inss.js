/* Simulador do salário base (/emissao-guia-INSS) */
(function () {
  // Atualize os valores e o ano quando sair a tabela nova do INSS
  var ANO = 2026, MIN = 1621.00, TETO = 8475.55;
  var $ = function (i) { return document.getElementById('ginss-' + i); };
  if (!$('f')) return;

  // Máscara: 3000 vira 3.000 ao digitar e 3.000,00 ao sair do campo. A vírgula separa os centavos.
  function mascara(s, fim) {
    s = s.replace(/[^\d,]/g, '');
    var v = s.indexOf(','), int = (v < 0 ? s : s.slice(0, v)).replace(/^0+(?=\d)/, '').slice(0, 9);
    var dec = v < 0 ? '' : s.slice(v + 1).replace(/,/g, '').slice(0, 2);
    if (!int && v < 0) return '';
    int = (int || '0').replace(/\B(?=(\d{3})+$)/g, '.');
    if (fim) return int + ',' + (dec + '00').slice(0, 2);
    return v < 0 ? int : int + ',' + dec;
  }
  function aoDigitar(e) {
    var c = e.target, s = c.value, pos = c.selectionStart;
    // Ponto usado como separador de centavos: valor colado (3000.50) ou teclado sem vírgula (3.000.)
    if (/^\D*\d+\.\d{1,2}\s*$/.test(s) && e.inputType === 'insertFromPaste') s = s.replace('.', ',');
    else if (e.data === '.' && pos === s.length && s.indexOf(',') < 0 && s.replace(/\D/g, '').length > 3) s = s.slice(0, -1) + ',';
    var antes = s.slice(0, pos).replace(/[^\d,]/g, '').length, novo = mascara(s, false), i = 0;
    c.value = novo;
    // Mantém o cursor no mesmo lugar depois de recolocar os pontos
    while (i < novo.length && antes > 0) { if (novo[i] !== '.') antes--; i++; }
    if (pos === s.length) i = novo.length;
    c.setSelectionRange(i, i);
  }
  ['a', 'p', 'o'].forEach(function (i) {
    $(i).addEventListener('input', aoDigitar);
    $(i).addEventListener('blur', function () { this.value = mascara(this.value, true); });
    $(i).addEventListener('focus', function () { this.value = this.value.replace(/,00$/, ''); this.select(); });
  });
  function ler(i) {
    $(i).value = mascara($(i).value, true);
    return parseFloat($(i).value.replace(/\./g, '').replace(',', '.')) || 0;
  }
  function br(n) { return 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/g, '.'); }
  function cent(n) { return Math.round(n * 100) / 100; }

  function erro(msg, campo) {
    $('res').hidden = true;
    $('erro').textContent = msg;
    $('erro').hidden = false;
    $(campo).focus();
  }
  function linhas(l) {
    $('t').textContent = '';
    l.forEach(function (x) {
      var tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td');
      if (x[2]) tr.className = 't';
      a.textContent = x[0]; b.textContent = x[1]; b.className = 'n';
      tr.append(a, b); $('t').append(tr);
    });
  }

  $('f').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = ['a', 'p', 'o'].map(ler);
    var meu = cent(v[0] + v[1]), desc = v[2];
    if (!meu) return erro('Digite quanto você recebeu no mês sem desconto de INSS, de particulares ou de planos de saúde.', 'a');

    var cabe = Math.max(0, cent(TETO - desc)), base = Math.min(meu, cabe);
    var tit = 'Digite este valor no campo “Salário Base”:', msg = '', mostra = true;
    if (!cabe) {
      mostra = false;
      tit = 'Não há guia para emitir neste mês';
      msg = 'A remuneração que já teve INSS descontado atingiu o teto.';
    } else if (cent(meu + desc) < MIN) {
      if (desc) {
        mostra = false;
        tit = 'Consulte o contador antes de emitir';
        msg = 'A soma do mês ficou abaixo do salário mínimo de ' + br(MIN) + '.';
      } else {
        base = MIN;
        msg = 'Você recebeu menos que o salário mínimo. Por isso, informe o mínimo.';
      }
    } else if (meu > cabe) {
      msg = desc ? 'Você recebeu mais do que ainda cabe no teto. Informe só esse valor, e não o total recebido.'
                 : 'Você recebeu mais que o teto. Informe o teto, e não o total recebido.';
    } else {
      msg = 'O que você recebeu cabe no teto. Informe o valor inteiro.';
    }

    var l = [['Você recebeu sem desconto de INSS', br(meu)], ['Teto do INSS em ' + ANO, br(TETO)]];
    if (desc) l.push(['Remuneração que já teve INSS descontado', '− ' + br(desc)], ['Quanto ainda cabe no teto', br(cabe)]);
    if (mostra) l.push(['Salário base a informar', br(base), true], ['Valor da guia: 20% do salário base', br(Math.floor(Math.round(base * 100) * 20 / 100) / 100), true]);
    $('erro').hidden = true;
    $('tit').textContent = tit;
    $('b').textContent = br(base);
    $('b').hidden = !mostra;
    $('m').textContent = msg;
    linhas(l);
    $('res').hidden = false;
    $('res').scrollIntoView({ block: 'nearest' });
  });
  // Mudou um valor: o resultado antigo some, para ninguém copiar número velho
  $('f').addEventListener('input', function () { $('res').hidden = true; $('erro').hidden = true; });
})();
