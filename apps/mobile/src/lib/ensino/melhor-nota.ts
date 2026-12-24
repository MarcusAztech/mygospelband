import { tr } from '@/lib/idioma';
import { NOTA_PARA_CONCLUIR, type ProgressoAula } from '@mgb/contratos';

/** Antes de começar: o que a pessoa já fez nesta aula. Nulo na primeira vez. */
export function jaFezEstaAula(p: ProgressoAula | undefined): string | null {
  if (!p) return null;
  const vezes = p.tentativas === 1 ? tr('uma vez, com nota {0}.', p.melhorNota) : tr('{0} vezes. A melhor nota foi {1}.', p.tentativas, p.melhorNota);
  return tr('Você já fez esta aula {0}{1}', vezes, p.concluida ? '' : tr(' Falta chegar a {0}.', NOTA_PARA_CONCLUIR));
}

/** No resultado: a nota de agora diante da melhor de antes. Nulo na primeira vez. */
export function comparaComMelhor(antes: number | undefined, agora: number): string | null {
  if (antes === undefined) return null;
  if (agora > antes) return tr('Sua melhor nota aqui era {0}. Subiu {1}.', antes, agora - antes);
  return agora === antes ? tr('Igual à sua melhor nota aqui.') : tr('Sua melhor nota aqui continua {0}.', antes);
}
