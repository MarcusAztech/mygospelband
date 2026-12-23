import type { CenaLuz, CorLuz, DesenhoLuz, MovimentoLuz } from '@mgb/contratos';

export { cenaDaParte, cenaSugerida, LUZ_GERAL, msDoPulso } from '@mgb/contratos';

/** Nomes da luz do palco, sem React, para poder testar. */

export const NOME_COR_LUZ: Record<CorLuz, string> = {
  branco_quente: 'Branco quente', branco: 'Branco', ambar: 'Âmbar', laranja: 'Laranja', vermelho: 'Vermelho',
  rosa: 'Rosa', roxo: 'Roxo', azul: 'Azul', ciano: 'Ciano', verde: 'Verde',
};
export const NOME_MOVIMENTO: Record<MovimentoLuz, string> = { parado: 'Parado', respirar: 'Respirar', pulsar: 'Pulsar no tempo' };

export const NOME_DESENHO: Record<DesenhoLuz, string> = {
  alternado: 'Alternadas', centro: 'Lados e centro', degrade: 'De um lado ao outro', altura: 'Em cima e embaixo',
};

/** "Âmbar e branco · 90% · Pulsar no tempo · troca na hora" */
export function resumoCena(c: CenaLuz): string {
  const cor = c.cores.map((x, i) => (i ? NOME_COR_LUZ[x].toLowerCase() : NOME_COR_LUZ[x])).join(' e ');
  const troca = c.transicaoSegundos === 0 ? 'troca na hora' : `troca em ${c.transicaoSegundos} s`;
  const desenho = c.desenho && c.cores.length > 1 ? [NOME_DESENHO[c.desenho].toLowerCase()] : [];
  return [cor, ...desenho, `${c.intensidade}%`, NOME_MOVIMENTO[c.movimento], troca].join(' · ');
}
