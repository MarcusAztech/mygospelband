import { InstrumentoEnsino, type ItemEscala } from '@mgb/contratos';
import { INSTRUMENTO_DA_FUNCAO } from '../ministerio/cores';

/** O primeiro instrumento com trilha que a pessoa toca neste culto. Nulo se não está na escala. */
export function instrumentoNaEscala(escala: Pick<ItemEscala, 'usuarioId' | 'funcao' | 'confirmacao'>[], usuarioId: string): InstrumentoEnsino | null {
  for (const e of escala) {
    if (e.usuarioId !== usuarioId || e.confirmacao === 'recusado') continue;
    const lido = InstrumentoEnsino.safeParse(INSTRUMENTO_DA_FUNCAO[e.funcao]);
    if (lido.success) return lido.data;
  }
  return null;
}
