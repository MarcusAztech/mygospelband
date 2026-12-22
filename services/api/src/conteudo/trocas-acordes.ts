import type { ParDeAcordes } from '@mgb/contratos';
import { formaDe } from './cordas.js';
import { type Acorde, simplificar } from './treino.js';

/** Que pares de acordes treinar: primeiro as trocas das músicas dos cultos, depois as que todo mundo precisa. */

export interface MusicaComAcordes { titulo: string; acordes: string[]; /** A pessoa pediu para começar por ela. */ pedida?: boolean }
type Par = Pick<ParDeAcordes, 'de' | 'para' | 'musica'>;

const DAS_MUSICAS = 4;
const TOTAL = 6;
/** Do mais fácil ao que assusta: a mesma mão, a mão que anda e o Fá. */
const COMUNS = [['Em', 'Am'], ['C', 'Am'], ['A', 'D'], ['D', 'G'], ['G', 'C'], ['C', 'F'], ['E', 'A'], ['Am', 'F'], ['G', 'Em'], ['D', 'Bm']] as const;

/** O mesmo nome para G e C, venha qual vier antes. */
export const chaveDoPar = (a: string, b: string): [string, string] => (a < b ? [a, b] : [b, a]);

const lado = ({ nome, raiz, menor }: Acorde) => ({ nome, casas: formaDe(nome, raiz, menor) });
const parDe = (de: Acorde, para: Acorde, musica: string | null): Par => ({ de: lado(de), para: lado(para), musica });

/** As trocas de uma música, a mais repetida primeiro. */
function daMusica({ titulo, acordes }: MusicaComAcordes): Par[] {
  const vistas = new Map<string, { par: Par; vezes: number }>();
  const simples = acordes.map((a) => simplificar(a, 'violao'));
  simples.forEach((para, i) => {
    const de = simples[i - 1];
    if (!de || !para || de.nome === para.nome) return;
    const chave = chaveDoPar(de.nome, para.nome).join();
    const vista = vistas.get(chave);
    if (vista) vista.vezes++;
    else vistas.set(chave, { par: parDe(de, para, titulo), vezes: 1 });
  });
  return [...vistas.values()].sort((a, b) => b.vezes - a.vezes).map((v) => v.par);
}

export function paresDeAcordes(musicas: MusicaComAcordes[]): Par[] {
  // A pedida ocupa as vagas que quiser: a pessoa veio treinar as trocas dela.
  const pedidas = musicas.filter((m) => m.pedida).flatMap(daMusica);
  const filas = musicas.filter((m) => !m.pedida).map(daMusica);
  // Uma de cada música por vez, para a primeira não ocupar todas as vagas.
  const alternadas = Array.from({ length: Math.max(0, ...filas.map((f) => f.length)) }, (_, i) => filas.flatMap((f) => f[i] ?? [])).flat();
  const comuns = COMUNS.map(([de, para]) => parDe(simplificar(de, 'violao')!, simplificar(para, 'violao')!, null));
  const usados = new Set<string>();
  const novos = (pares: Par[]) => pares.filter((p) => {
    const chave = chaveDoPar(p.de.nome, p.para.nome).join();
    return !usados.has(chave) && !!usados.add(chave);
  });
  const dasMusicas = novos([...pedidas, ...alternadas]).slice(0, DAS_MUSICAS);
  usados.clear();
  novos(dasMusicas);
  return [...dasMusicas, ...novos(comuns)].slice(0, TOTAL);
}
