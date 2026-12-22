// Cliente da API do portal e do painel. Guarda o CSRF da sessão e avisa quando ela expira.
export class ErroApi extends Error {
  readonly status: number;
  /** Erros por campo, quando o servidor recusa uma ficha. */
  readonly campos?: Record<string, string>;
  constructor(mensagem: string, status: number, campos?: Record<string, string>) { super(mensagem); this.status = status; this.campos = campos; }
}
interface Opcoes { metodo?: 'GET' | 'POST' | 'PUT' | 'DELETE'; dados?: object }
export type Api = <T = Record<string, never>>(rota: string, opcoes?: Opcoes) => Promise<T>;

export function criarApi(prefixo: string, aoExpirar: () => void): Api {
  let csrf = '';
  return async <T,>(rota: string, { metodo = 'GET', dados }: Opcoes = {}) => {
    let r: Response, d: any = {};
    try {
      r = await fetch(prefixo + rota, {
        method: metodo, credentials: 'same-origin',
        headers: metodo === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
        body: metodo === 'GET' ? undefined : JSON.stringify(dados || {}),
      });
    } catch { throw Error('Sem conexão com o servidor. Verifique a internet e tente de novo.'); }
    try { d = await r.json(); } catch { if (r.ok) throw Error('O servidor respondeu de forma inesperada. Tente de novo.'); }
    if (d.csrf) csrf = d.csrf;
    if (!r.ok) {
      if (r.status === 401 && csrf && !/(^|\/)entrar$/.test(rota)) { csrf = ''; aoExpirar(); }
      throw new ErroApi(d.erro || 'Não foi possível concluir. Tente novamente.', r.status, d.campos);
    }
    return d as T;
  };
}
export const mensagemDe = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** Campos de um formulário como texto. */
export const camposDe = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Record<string, string>;
