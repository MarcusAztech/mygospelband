import { type MusicaParaPuxar, type NivelOuvido, pulsosDoCompasso, type RodadaPuxar } from '@mgb/contratos';
import { sorteio } from './ouvido.js';
import { type MusicaComBpm, paraBater } from './pulso.js';

const POR_RODADA = 4;
const COMUNS = [60, 72, 84, 96, 112, 126];
/** Mais perto do que isto, o andamento do meio ajudaria em vez de atrapalhar. */
const DISTANCIA_NO_MEIO = 12;

/** Quatro músicas dos cultos; o que faltar vem de andamentos comuns, sem repetir o número. */
export function montarRodadaDePuxar(musicas: MusicaComBpm[], semente: number, nivel: NivelOuvido): RodadaPuxar {
  const embaralhar = sorteio(semente);
  const porTitulo = new Map(musicas.flatMap(paraBater).map((m) => [m.titulo, m]));
  const delas = embaralhar([...porTitulo.values()]).slice(0, POR_RODADA);
  const comuns = embaralhar(COMUNS.filter((bpm) => delas.every((m) => m.bpm !== bpm)))
    .slice(0, POR_RODADA - delas.length).map((bpm) => ({ titulo: null, bpm, compasso: '4/4' as const }));
  return {
    nivel,
    itens: [...delas, ...comuns].map((m): MusicaParaPuxar => ({
      ...m, pulsos: pulsosDoCompasso(m.compasso), ouvir: nivel !== 3,
      noMeio: nivel === 2 ? embaralhar(COMUNS.filter((bpm) => Math.abs(bpm - m.bpm) >= DISTANCIA_NO_MEIO))[0]! : null,
    })),
  };
}
