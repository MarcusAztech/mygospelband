/** A regra mora em @mgb/contratos (a API usa no resumo semanal por e-mail). */
import { pendenciasDaEscala as emPortugues, type Pendencia } from '@mgb/contratos';
import { trPronta } from '@/lib/idioma/prontas';

export type { Pendencia };

/** As pendências da escala no idioma do app (os contratos escrevem em português). */
export const pendenciasDaEscala = (...args: Parameters<typeof emPortugues>): Pendencia[] =>
  emPortugues(...args).map((p) => ({ ...p, texto: trPronta(p.texto) }));
