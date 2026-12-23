import { acordesPorParte, transporAcorde, type Letra } from '@mgb/contratos';
import { lerTom, semitons } from '../tom';

export interface Volta { nome: string; acordes: string[] }

/** Voltas de sempre, escritas em C e em Am: daí vão para o tom da música. */
const DE_SEMPRE: Record<'maior' | 'menor', Volta[]> = {
  maior: [
    { nome: 'Dois acordes', acordes: ['C', 'F'] },
    { nome: 'Começa em casa', acordes: ['C', 'G', 'Am', 'F'] },
    { nome: 'Começa aberta', acordes: ['F', 'C', 'G', 'Am'] },
    { nome: 'Começa menor', acordes: ['Am', 'F', 'C', 'G'] },
    { nome: 'Vai subindo', acordes: ['F', 'G', 'Am', 'C/E'] },
  ],
  menor: [
    { nome: 'Dois acordes', acordes: ['Am', 'F'] },
    { nome: 'Começa em casa', acordes: ['Am', 'F', 'C', 'G'] },
    { nome: 'Começa aberta', acordes: ['F', 'G', 'Am'] },
    { nome: 'Calma', acordes: ['Am', 'Em', 'F', 'G'] },
  ],
};

const MAIOR_VOLTA = 6;

/** A menor sequência que, repetida, dá todos os acordes da parte. O fim pode ficar pela metade. Nulo se nada se repete. */
export function voltaQueRepete(acordes: string[]): string[] | null {
  const seguidos = acordes.filter((a, i) => a !== acordes[i - 1]);
  for (let n = 2; n <= Math.min(MAIOR_VOLTA, Math.floor(seguidos.length / 2)); n++) {
    if (seguidos.every((a, i) => a === seguidos[i % n])) return seguidos.slice(0, n);
  }
  return null;
}

/** Voltas para seguir tocando sem sair do tom: primeiro as que a própria música repete, depois as de sempre. */
export function voltasPara(tom: string | null, letra: Pick<Letra, 'conteudo' | 'tom'> | null): Volta[] {
  const t = lerTom(tom ?? '');
  if (!t) return [];
  const mover = letra && semitons(letra.tom, tom);
  const daMusica = letra?.conteudo && mover !== null ? acordesPorParte(letra.conteudo).flatMap(({ parte, acordes }) => {
    const volta = voltaQueRepete(acordes);
    return volta ? [{ nome: parte ?? 'Desta música', acordes: volta.map((a) => transporAcorde(a, mover, tom)) }] : [];
  }) : [];
  const deSempre = DE_SEMPRE[t.menor ? 'menor' : 'maior'].map((v) => ({ ...v, acordes: v.acordes.map((a) => transporAcorde(a, semitons(t.menor ? 'Am' : 'C', tom)!, tom)) }));
  const vistas = new Set<string>();
  return [...daMusica, ...deSempre].filter(({ acordes }) => {
    const chave = acordes.join(' ');
    return !vistas.has(chave) && vistas.add(chave);
  });
}
