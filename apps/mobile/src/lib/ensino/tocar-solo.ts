import { tr } from '@/lib/idioma';
import { andar, type Leitura } from './ler-notas';

/** Tocar uma frase do solo nota por nota, sem pressa. Sem som nem tela, para poder testar. */

/** A oitava não conta: a pessoa pode tocar em outra região do instrumento. */
const mesmaNota = (a: number, b: number) => (a - b) % 12 === 0;

export function responderSolo(e: Leitura, tocada: number, alvos: number[]): Leitura {
  const alvo = alvos[e.em], antes = alvos[e.em - 1];
  // A corda que acabou de valer ainda soa: não é erro.
  if (alvo !== undefined && antes !== undefined && mesmaNota(tocada, antes) && !mesmaNota(tocada, alvo)) return e;
  return andar(e, tocada, alvos, mesmaNota);
}

export function dicaDoSolo({ em, errada }: Leitura, alvos: number[], nome: (nota: number) => string): string {
  const alvo = alvos[em];
  if (alvo === undefined) return '';
  if (errada !== null) return tr('Ouvi {0}. Toque {1}.', nome(errada), nome(alvo));
  return em > 0 && mesmaNota(alvo, alvos[em - 1]!) ? tr('{0} de novo.', nome(alvo)) : tr('Toque {0}.', nome(alvo));
}

export function resultadoDoSolo({ deprimeira }: Leitura): string {
  const certas = deprimeira.filter(Boolean).length;
  return certas === deprimeira.length ? tr('A frase saiu inteira de primeira.') : tr('{0} de {1} notas de primeira.', certas, deprimeira.length);
}
