import { tr } from '@/lib/idioma';
import type { CenaLuz, CorLuz, DesenhoLuz, MovimentoLuz } from '@mgb/contratos';

export { cenaDaParte, cenaSugerida, LUZ_GERAL, msDoPulso } from '@mgb/contratos';

/** Nomes da luz do palco, sem React, para poder testar. */

export const NOME_COR_LUZ: Record<CorLuz, string> = {
  branco_quente: tr('Branco quente'), branco: tr('Branco'), ambar: tr('Âmbar'), laranja: tr('Laranja'), vermelho: tr('Vermelho'),
  rosa: tr('Rosa'), roxo: tr('Roxo'), azul: tr('Azul'), ciano: tr('Ciano'), verde: tr('Verde'),
};
export const NOME_MOVIMENTO: Record<MovimentoLuz, string> = { parado: tr('Parado'), respirar: tr('Respirar'), pulsar: tr('Pulsar no tempo') };

export const NOME_DESENHO: Record<DesenhoLuz, string> = {
  alternado: tr('Alternadas'), centro: tr('Lados e centro'), degrade: tr('De um lado ao outro'), altura: tr('Em cima e embaixo'),
};

/** "Âmbar e branco · 90% · Pulsar no tempo · troca na hora" */
export function resumoCena(c: CenaLuz): string {
  const cor = c.cores.map((x, i) => (i ? NOME_COR_LUZ[x].toLowerCase() : NOME_COR_LUZ[x])).join(tr(' e '));
  const troca = c.transicaoSegundos === 0 ? tr('troca na hora') : tr('troca em {0} s', c.transicaoSegundos);
  const desenho = c.desenho && c.cores.length > 1 ? [NOME_DESENHO[c.desenho].toLowerCase()] : [];
  return [cor, ...desenho, `${c.intensidade}%`, NOME_MOVIMENTO[c.movimento], troca].join(' · ');
}
