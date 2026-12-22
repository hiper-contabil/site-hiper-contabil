// Dados da ficha em edição, com salvamento automático.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Mensagem } from '../Aviso';
import type { Registro } from './tipos';
import { type Api, ErroApi, mensagemDe } from '@/lib/api';
import { editavel as podeEditar, type Erros, type Ficha } from '@/lib/ficha/esquema';
import { useGuardaDeSaida } from '@/lib/useGuardaDeSaida';

const ESPERA = 1300; // ms parado antes de salvar

/** Estado lido pelos salvamentos, que terminam depois da tela já ter mudado. */
interface Interno { registro: Registro; dados: Ficha; sujo: boolean; ocupado: boolean; pausado: boolean; geracao: number; fim: boolean; relogio?: ReturnType<typeof setTimeout> }

export function useRascunho(inicial: Registro, api?: Api) {
  const [, redesenhar] = useState(0);
  const [mensagem, setMensagem] = useState<Required<Mensagem>>({ texto: '', tipo: 'info' });
  const interno = useRef<Interno>(null);
  const x = (interno.current ??= { registro: inicial, dados: inicial.data, sujo: false, ocupado: false, pausado: false, geracao: 0, fim: false });

  const acoes = useMemo(() => {
    const pintar = () => { if (!x.fim) redesenhar(n => n + 1); };
    const dizer = (texto: string, tipo: Required<Mensagem>['tipo'] = 'info') => { if (!x.fim) setMensagem({ texto, tipo }); };
    const editavel = () => !!api && podeEditar(x.registro.status);
    const agendar = () => { clearTimeout(x.relogio); if (editavel() && !x.pausado && !x.fim) x.relogio = setTimeout(salvar, ESPERA); };

    async function salvar() {
      if (x.fim || x.ocupado || !api || !editavel()) return;
      clearTimeout(x.relogio); x.ocupado = true; pintar();
      const geracao = x.geracao;
      try {
        x.registro = await api<Registro>(`fichas/${x.registro.id}`, { metodo: 'PUT', dados: { revision: x.registro.revision, data: x.dados } });
        if (geracao === x.geracao) x.sujo = false; // nada foi digitado enquanto salvava
        dizer(`Rascunho salvo às ${new Date().toLocaleTimeString('pt-BR', { timeStyle: 'short' })}.`);
      } catch (e) {
        x.pausado = true;
        dizer(`${mensagemDe(e)} O que você digitou continua nesta tela.`, 'erro');
      } finally { x.ocupado = false; pintar(); if (x.sujo && !x.pausado) agendar(); }
    }
    return {
      dizer,
      salvarAgora() { x.pausado = false; return salvar(); },
      mudar(partes: Partial<Ficha>) {
        x.dados = { ...x.dados, ...partes };
        x.geracao++; x.sujo = true; x.pausado = false;
        setMensagem(m => (m.tipo === 'info' ? { texto: '', tipo: 'info' } : m));
        agendar(); pintar();
      },
      /** Envia para análise. Devolve os erros por campo se o servidor recusar, ou null se deu certo. */
      async enviar(): Promise<Erros | null> {
        clearTimeout(x.relogio); x.ocupado = true; pintar();
        try {
          x.registro = await api!<Registro>(`fichas/${x.registro.id}/enviar`, { metodo: 'POST', dados: { revision: x.registro.revision, data: x.dados } });
          x.dados = x.registro.data; x.sujo = false;
          dizer('Ficha enviada. Acompanhe a situação por aqui.', 'ok');
          return null;
        } catch (e) {
          x.pausado = true;
          dizer(mensagemDe(e), 'erro');
          return (e instanceof ErroApi && e.campos) || {};
        } finally { x.ocupado = false; pintar(); }
      },
      /** Antes de sair da ficha: salva o que falta e, se não conseguir, pergunta. */
      async encerrar() {
        if (x.sujo && editavel()) await salvar();
        if (x.sujo && !window.confirm('Há alterações não salvas. Sair mesmo assim?')) return false;
        x.sujo = false; x.fim = true; clearTimeout(x.relogio);
        return true;
      },
    };
  }, []);

  useGuardaDeSaida(useCallback(() => x.sujo, []));
  useEffect(() => { x.fim = false; return () => { x.fim = true; clearTimeout(x.relogio); }; }, []);

  return { ...acoes, registro: x.registro, dados: x.dados, sujo: x.sujo, ocupado: x.ocupado, editavel: !!api && podeEditar(x.registro.status), mensagem };
}
