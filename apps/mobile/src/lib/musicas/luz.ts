import type { CenaLuz, CorLuz, MovimentoLuz, ParteMapa } from '@mgb/contratos';
import { simples } from './dados';

/** Contas da luz do palco, sem React, para poder testar. */

export const NOME_COR_LUZ: Record<CorLuz, string> = {
  branco_quente: 'Branco quente', branco: 'Branco', ambar: 'Âmbar', laranja: 'Laranja', vermelho: 'Vermelho',
  rosa: 'Rosa', roxo: 'Roxo', azul: 'Azul', ciano: 'Ciano', verde: 'Verde',
};
export const NOME_MOVIMENTO: Record<MovimentoLuz, string> = { parado: 'Parado', respirar: 'Respirar', pulsar: 'Pulsar no tempo' };

/** Luz geral: a que ilumina todo mundo, para avisos e imprevistos. */
export const LUZ_GERAL: CenaLuz = { cores: ['branco_quente'], intensidade: 100, movimento: 'parado', transicaoSegundos: 1 };

/** A partir daqui a música é tratada como rápida. */
const RAPIDA = 100;

/** Ponto de partida pela parte e pelo andamento. A pessoa ajusta como quiser. */
export function cenaSugerida(parte: string, bpm: number | null): CenaLuz {
  const p = simples(parte);
  const rapida = (bpm ?? 0) >= RAPIDA;
  // "Pré-refrão" vem antes de "Refrão" porque um contém o outro.
  if (p.includes('pre-refrao') || p.includes('pre refrao')) return { cores: rapida ? ['rosa', 'roxo'] : ['roxo'], intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('refrao')) return { cores: rapida ? ['laranja', 'rosa'] : ['ambar', 'branco'], intensidade: 90, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: rapida ? 0 : 1 };
  if (p.includes('intro')) return { cores: rapida ? ['ciano', 'azul'] : ['azul'], intensidade: rapida ? 50 : 30, movimento: 'parado', transicaoSegundos: 4 };
  if (p.includes('ponte')) return { cores: rapida ? ['ciano', 'verde'] : ['roxo', 'azul'], intensidade: 70, movimento: 'respirar', transicaoSegundos: 2 };
  if (p.includes('instrumental')) return { cores: ['ciano', 'roxo'], intensidade: 70, movimento: rapida ? 'pulsar' : 'respirar', transicaoSegundos: 1 };
  if (p.includes('ministracao')) return { cores: ['azul'], intensidade: 30, movimento: 'respirar', transicaoSegundos: 6 };
  if (p.includes('final')) return { cores: ['branco_quente'], intensidade: 30, movimento: 'parado', transicaoSegundos: 6 };
  return { cores: rapida ? ['azul', 'ciano'] : ['azul', 'ambar'], intensidade: 50, movimento: 'parado', transicaoSegundos: 2 };
}

export const cenaDaParte = (p: ParteMapa, bpm: number | null): CenaLuz => p.cena ?? cenaSugerida(p.parte, bpm);

/** Duração de uma piscada, em ms. Dobra o tempo da música até ficar em no máximo 2 piscadas por segundo (segurança para fotossensíveis). */
export function msDoPulso(bpm: number | null): number {
  let ms = 60_000 / (bpm ?? 72);
  while (ms < 500) ms *= 2;
  return ms;
}

/** "Âmbar e branco · 90% · Pulsar no tempo · troca na hora" */
export function resumoCena(c: CenaLuz): string {
  const cor = c.cores.map((x, i) => (i ? NOME_COR_LUZ[x].toLowerCase() : NOME_COR_LUZ[x])).join(' e ');
  const troca = c.transicaoSegundos === 0 ? 'troca na hora' : `troca em ${c.transicaoSegundos} s`;
  return [cor, `${c.intensidade}%`, NOME_MOVIMENTO[c.movimento], troca].join(' · ');
}
