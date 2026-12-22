import type { InstrumentoEnsino, ProvaNivelamento } from '@mgb/contratos';
import { buscarAula } from './trilhas.js';

/** O exercício que mostra que a pessoa já domina o módulo: [aula, exercício] do nível 1 e do nível 2. */
const ESCOLHIDOS: Record<InstrumentoEnsino, [[string, string], [string, string]]> = {
  teclado: [['teclado-1-3', 'a'], ['teclado-2-6', 'b']],
  voz: [['voz-1-3', 'a'], ['voz-2-1', 'a']],
  violao: [['violao-1-3', 'c'], ['violao-2-4', 'c']],
  guitarra: [['guitarra-1-3', 'b'], ['guitarra-2-3', 'a']],
  baixo: [['baixo-1-3', 'b'], ['baixo-2-2', 'a']],
  bateria: [['bateria-1-3', 'a'], ['bateria-2-2', 'b']],
};

export function provasDe(instrumento: InstrumentoEnsino): ProvaNivelamento['provas'] {
  return ESCOLHIDOS[instrumento].map(([aulaId, id], i) => ({
    nivel: i === 0 ? 1 : 2, aulaId, exercicio: buscarAula(aulaId)!.exercicios.find((e) => e.id === id)!,
  }));
}
