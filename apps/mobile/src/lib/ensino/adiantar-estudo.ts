import type { Culto, Eu, InstrumentoEnsino, Progresso, Trilha } from '@mgb/contratos';
import { instrumentoNaEscala } from './treino';

/** Quantas aulas de cada trilha ficam no aparelho, para estudar onde o sinal não chega. */
export const QUANTAS_AULAS = 3;

/** As aulas que faltam, na ordem de estudo: do módulo do nível em diante e, depois, o que ficou para trás. */
export function aulasQueFaltam(trilha: Trilha, concluidas: Set<string>, nivel = 1) {
  const faltam = (modulos: Trilha['modulos']) => modulos.flatMap((m) => m.aulas).filter((a) => !concluidas.has(a.id));
  return [...faltam(trilha.modulos.slice(nivel - 1)), ...faltam(trilha.modulos.slice(0, nivel - 1))];
}

/** Só das trilhas que a pessoa estuda: as que já começou ou em que se nivelou. */
export function aulasParaAdiantar(trilhas: Trilha[], { aulas, niveis }: Progresso, quantas = QUANTAS_AULAS): string[] {
  const tentadas = new Set(aulas.map((a) => a.aulaId));
  const concluidas = new Set(aulas.filter((a) => a.concluida).map((a) => a.aulaId));
  return trilhas.flatMap((t) => {
    const nivel = niveis.find((n) => n.instrumento === t.instrumento)?.nivel;
    const estuda = nivel !== undefined || t.modulos.some((m) => m.aulas.some((a) => tentadas.has(a.id)));
    return estuda ? aulasQueFaltam(t, concluidas, nivel).slice(0, quantas).map((a) => a.id) : [];
  });
}

/** O treino de cada música do culto em que a pessoa está escalada. */
export function treinosParaAdiantar({ escala, repertorio }: Pick<Culto, 'escala' | 'repertorio'>, eu: Eu): { musicaId: string; instrumento: InstrumentoEnsino }[] {
  const instrumento = instrumentoNaEscala(escala, eu.usuario.id);
  return instrumento ? [...new Set(repertorio.map((r) => r.musicaId))].map((musicaId) => ({ musicaId, instrumento })) : [];
}
