import { useEffect } from 'react';

/** O navegador pergunta antes de fechar a aba quando há alterações não salvas. */
export function useGuardaDeSaida(sujo: () => boolean) {
  useEffect(() => {
    const guarda = (e: BeforeUnloadEvent) => { if (sujo()) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', guarda);
    return () => window.removeEventListener('beforeunload', guarda);
  }, []);
}
