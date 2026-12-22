import type { Culto } from '@mgb/contratos';

/* Rascunho da escala: a liderança monta com calma e a banda só vê, e é avisada, ao publicar. Sem React Native, para testar. */

export interface ResumoDoRascunho { cultoIds: string[]; pessoas: number }

/** Os encontros com rascunho e quantas pessoas entram ao publicar (uma vez por encontro, mesmo em duas funções). */
export function resumoDoRascunho(cultos: Culto[]): ResumoDoRascunho {
  const com = cultos.filter((c) => c.escala.some((e) => e.rascunho));
  const pessoas = com.reduce((n, c) => n + new Set(c.escala.filter((e) => e.rascunho).map((e) => e.membroId ?? `convidado:${e.nome}`)).size, 0);
  return { cultoIds: com.map((c) => c.id), pessoas };
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/** "3 pessoas em rascunho, em 2 encontros." */
export function fraseDoRascunho({ cultoIds, pessoas }: ResumoDoRascunho): string {
  return `${plural(pessoas, 'pessoa', 'pessoas')} em rascunho${cultoIds.length > 1 ? `, em ${cultoIds.length} encontros` : ''}.`;
}

/** O que dizer no lugar da escala vazia. */
export function fraseSemEscala(culto: Pick<Culto, 'escalaEmRascunho'>): string {
  return culto.escalaEmRascunho ? 'A liderança ainda está montando esta escala.' : 'Ninguém escalado ainda.';
}
