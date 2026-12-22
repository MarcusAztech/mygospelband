import type { AulaIndicada, InstrumentoEnsino, MinhasAulasIndicadas, Trilha } from '@mgb/contratos';

const diaMes = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
const primeiroNome = (nome: string | null) => nome?.split(' ')[0] ?? null;

/** O que a liderança vê de cada pedido: feita ou não. A nota não chega aqui. */
export function situacaoDaIndicada({ feitaEm, criadoEm, indicadaPor }: AulaIndicada): string {
  if (feitaEm) return `Feita em ${diaMes(feitaEm)}`;
  const quem = primeiroNome(indicadaPor);
  return `Ainda não fez · pedida em ${diaMes(criadoEm)}${quem ? ` por ${quem}` : ''}`;
}

/** Embaixo do título, para quem recebeu. */
export function subtituloDaMinha({ indicadaPor, recado, igreja }: MinhasAulasIndicadas['itens'][number], variasIgrejas: boolean): string {
  const quem = primeiroNome(indicadaPor) ?? 'Liderança';
  return `${recado ? `${quem}: "${recado}"` : `${quem} indicou`}${variasIgrejas ? ` · ${igreja}` : ''}`;
}

/** Aulas do módulo que ainda não estão pedidas em aberto. */
export function aulasParaIndicar(trilhas: Trilha[], instrumento: InstrumentoEnsino, moduloId: string, indicadas: AulaIndicada[]) {
  const abertas = new Set(indicadas.filter((i) => !i.feitaEm).map((i) => i.aulaId));
  const modulo = trilhas.find((t) => t.instrumento === instrumento)?.modulos.find((m) => m.id === moduloId);
  return modulo?.aulas.filter((a) => !abertas.has(a.id)) ?? [];
}
