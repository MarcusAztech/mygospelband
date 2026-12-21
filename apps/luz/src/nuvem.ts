import { Eu, ListaCultos, Sessao, type Culto } from '@mgb/contratos';
import type { z } from 'zod';

/** Conversa com a API do MyGospelBand. Só é usada para entrar e para baixar os cultos. */
export class Nuvem {
  constructor(private readonly servidor: string, private readonly token: string | null = null) {}

  async pedirCodigo(email: string) { await this.pedir('/auth/codigo', { email }); }
  entrar(email: string, codigo: string) { return this.pedir('/auth/entrar', { email, codigo, aparelho: 'Programa de luz' }, Sessao); }
  eu() { return this.pedir('/eu', undefined, Eu); }
  /** A escala não é usada pela luz e tem dados de pessoas: não fica guardada no computador da igreja. */
  async cultos(igrejaId: string): Promise<Culto[]> {
    return (await this.pedir(`/igrejas/${igrejaId}/cultos`, undefined, ListaCultos)).itens.map((c) => ({ ...c, escala: [] }));
  }

  private async pedir<T = unknown>(caminho: string, corpo?: object, tipo?: z.ZodType<T>): Promise<T> {
    let r: Response;
    try {
      r = await fetch(`${this.servidor}/v1${caminho}`, {
        method: corpo ? 'POST' : 'GET', signal: AbortSignal.timeout(10_000),
        headers: { ...(corpo && { 'content-type': 'application/json' }), ...(this.token && { authorization: `Bearer ${this.token}` }) },
        body: corpo && JSON.stringify(corpo),
      });
    } catch {
      throw new Error('Sem conexão com o MyGospelBand.');
    }
    const dados: unknown = await r.json().catch(() => null);
    if (!r.ok) throw new Error((dados as { mensagem?: string } | null)?.mensagem ?? `O servidor respondeu ${r.status}.`);
    if (!tipo) return dados as T;
    const lido = tipo.safeParse(dados);
    if (!lido.success) throw new Error('O MyGospelBand mudou. Baixe a versão nova do programa de luz.');
    return lido.data;
  }
}

const HORA = 3_600_000;

/** Cultos que ainda interessam: os que começaram há menos de 6 horas e os próximos, em ordem. */
export const cultosPorPerto = (cultos: Culto[], agora = Date.now()): Culto[] =>
  cultos.filter((c) => Date.parse(c.data) > agora - 6 * HORA).sort((a, b) => Date.parse(a.data) - Date.parse(b.data)).slice(0, 8);

/** O culto que o programa abre sozinho: o último que começou (ou começa em até uma hora) ou, sem ele, o próximo. */
export function cultoDaVez(cultos: Culto[], agora = Date.now()): Culto | null {
  const perto = cultosPorPerto(cultos, agora);
  return perto.filter((c) => Date.parse(c.data) <= agora + HORA).at(-1) ?? perto[0] ?? null;
}
