// Máscara de valor em reais: 3000 vira 3.000 ao digitar e 3.000,00 ao sair do campo. A vírgula separa os centavos.
export function mascararValor(texto: string, completo = false): string {
  const limpo = texto.replace(/[^\d,]/g, ''), virgula = limpo.indexOf(',');
  let inteiro = (virgula < 0 ? limpo : limpo.slice(0, virgula)).replace(/^0+(?=\d)/, '').slice(0, 9);
  const casas = virgula < 0 ? '' : limpo.slice(virgula + 1).replace(/,/g, '').slice(0, 2);
  if (!inteiro && virgula < 0) return '';
  inteiro = (inteiro || '0').replace(/\B(?=(\d{3})+$)/g, '.');
  if (completo) return `${inteiro},${casas.padEnd(2, '0')}`;
  return virgula < 0 ? inteiro : `${inteiro},${casas}`;
}

/** Aplica a máscara a cada tecla, sem tirar o cursor do lugar. */
export function aoDigitarValor(evento: React.InputEvent<HTMLInputElement>) {
  const campo = evento.currentTarget, { inputType, data } = evento.nativeEvent;
  const posicao = campo.selectionStart ?? campo.value.length, noFim = posicao === campo.value.length;
  let texto = campo.value;
  // ponto usado como separador de centavos: valor colado (3000.50) ou teclado sem vírgula (3.000.)
  if (inputType === 'insertFromPaste' && /^\D*\d+\.\d{1,2}\s*$/.test(texto)) texto = texto.replace('.', ',');
  else if (data === '.' && noFim && !texto.includes(',') && texto.replace(/\D/g, '').length > 3) texto = `${texto.slice(0, -1)},`;
  const novo = mascararValor(texto);
  let faltam = texto.slice(0, posicao).replace(/[^\d,]/g, '').length, cursor = 0;
  for (; cursor < novo.length && faltam > 0; cursor++) if (novo[cursor] !== '.') faltam--;
  if (noFim) cursor = novo.length;
  campo.value = novo;
  campo.setSelectionRange(cursor, cursor);
}

/** Lê o que a máscara escreveu: "3.000,50" em 3000.5. Vazio vale zero. */
export const lerMascarado = (texto: string) => Number(mascararValor(texto, true).replace(/\./g, '').replace(',', '.')) || 0;
