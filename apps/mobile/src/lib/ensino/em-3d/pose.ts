import { tr } from '@/lib/idioma';
import type { Forma } from '../../musicas/acorde';

/** Que dedo aperta cada corda, para a mão em 3D. Sem desenho, para poder testar. */

/** `dedo`: 1 é o indicador, 4 é o mindinho. `ate`: na pestana, a corda mais fina que o dedo cobre. */
export interface DedoNoBraco { corda: number; casa: number; dedo: number; ate?: number }
/** Nota mostrada sem dedo: a corda solta ou os lugares de um exercício. */
export interface Marca { corda: number; casa: number; texto?: string }
export interface Pose {
  /** Nulo quando não há mão para mostrar, como nas notas soltas do contrabaixo. */
  dedos: DedoNoBraco[] | null;
  /** Casa do indicador. */
  posicao: number;
  marcas: Marca[];
  abafadas: number[];
  /** Primeira e última casa à vista, para a câmera não andar enquanto a pessoa marca. */
  enquadra?: [number, number];
}

const apertadas = (forma: Forma) => forma.flatMap((casa, i) => (casa ? [{ corda: forma.length - i, casa }] : []));

/** Formas em que o costume é outro: o dedo de cada corda apertada, da mais grossa para a mais fina. As aulas de violão ensinam assim. */
const COSTUME: Record<string, number[]> = {
  '0,2,2,0,0,0': [2, 3], '0,2,0,0,0,0': [2], ',,0,2,3,3': [1, 3, 4], ',3,2,0,0,0': [3, 2], ',2,0,0,0,3': [1, 4],
};

/** Os dedos de um acorde, ou nulo quando nem com pestana quatro dedos bastam. */
export function dedosDaForma(forma: Forma): DedoNoBraco[] | null {
  const notas = apertadas(forma).sort((a, b) => a.casa - b.casa || b.corda - a.corda);
  if (notas.length === 0) return [];
  const costume = COSTUME[forma.join()];
  if (costume) return apertadas(forma).map((n, i) => ({ ...n, dedo: costume[i]! }));
  const casa = notas[0]!.casa;
  const naPrimeira = notas.filter((n) => n.casa === casa);
  const grossa = naPrimeira[0]!.corda, fina = naPrimeira.at(-1)!.corda;
  // O dedo deitado calaria uma corda solta no meio dele.
  const soltaNoMeio = forma.some((c, i) => c === 0 && forma.length - i <= grossa && forma.length - i >= fina);
  // Só nas três cordas finas, um dedo deitado resolve as que ficam lado a lado.
  const nasFinas = forma.slice(0, -3).every((c) => c === null) && fina === 1 && grossa === naPrimeira.length;
  const pestana = naPrimeira.length > 1 && !soltaNoMeio && (notas.length > 4 || (notas.length === 4 && fina === 1) || nasFinas);
  const resto = pestana ? notas.slice(naPrimeira.length) : notas;
  const dedos: DedoNoBraco[] = pestana ? [{ corda: grossa, casa, dedo: 1, ate: fina }] : [];
  if (resto.length + dedos.length > 4) return null;
  resto.forEach((n, i) => {
    const depoisDoUltimo = (dedos.at(-1)?.dedo ?? 0) + 1;
    // Um dedo por casa, sem deixar os que faltam sem dedo.
    dedos.push({ ...n, dedo: Math.min(Math.max(depoisDoUltimo, n.casa - casa + 1), 4 - (resto.length - 1 - i)) });
  });
  return dedos;
}

/** Mais longe que isto, em casas, uma mão só não cobre. */
const ABERTURA = 4;
/** Se há dedos que bastem e se eles chegam. Corda solta não conta. */
export function alcanca(forma: Forma): boolean {
  const casas = apertadas(forma).map((n) => n.casa);
  return dedosDaForma(forma) !== null && (casas.length === 0 || Math.max(...casas) - Math.min(...casas) <= ABERTURA);
}

/** O dedo que aperta cada lugar do braço, para o desenho. A pestana vale para todas as cordas que cobre. */
export const dedoEm = (dedos: DedoNoBraco[] | null) => ({ corda, casa }: { corda: number; casa: number }) =>
  dedos?.find((d) => d.casa === casa && corda <= d.corda && corda >= (d.ate ?? d.corda))?.dedo ?? null;

export function poseDoAcorde(forma: Forma): Pose {
  const dedos = dedosDaForma(forma);
  const notas = apertadas(forma);
  const soltas = forma.flatMap((c, i) => (c === 0 ? [{ corda: forma.length - i, casa: 0 }] : []));
  return {
    dedos, posicao: Math.min(...notas.map((n) => n.casa), Infinity) === Infinity ? 1 : Math.min(...notas.map((n) => n.casa)),
    marcas: dedos ? soltas : [...soltas, ...notas],
    abafadas: forma.flatMap((c, i) => (c === null ? [forma.length - i] : [])),
  };
}

/** Onde a mão fica num trecho de notas, pelo dedo de cada uma; sem dedos, na nota mais perto da pestana. */
export function casaDoIndicador(notas: { casa: number }[], dedos: (number | null)[] | null): number {
  const i = dedos?.findIndex((d) => d !== null) ?? -1;
  if (i >= 0) return notas[i]!.casa - dedos![i]! + 1;
  return Math.min(...notas.map((n) => n.casa).filter((c) => c > 0), notas.some((n) => n.casa > 0) ? Infinity : 1);
}

/** Uma nota por vez, com a mão parada em `posicao`. Sem `comMao`, só a marca: no trecho em que a mão anda, ela não pode aparecer numa nota e sumir na outra. */
export function poseDasNotas(agora: (Marca & { dedo?: number | null })[], posicao: number, comMao = true): Pose {
  const semDedo = !comMao || agora.some((n) => n.casa > 0 && !n.dedo);
  return {
    dedos: semDedo ? null : agora.flatMap(({ corda, casa, dedo }) => (dedo ? [{ corda, casa, dedo }] : [])), posicao,
    marcas: agora.filter((n) => semDedo || !n.dedo).map(({ corda, casa, texto }) => (casa && texto ? { corda, casa, texto } : { corda, casa })), abafadas: [],
  };
}

const NOMES = ['indicador', tr('médio'), 'anelar', 'mindinho'];

/** A pose em palavras, para quem não vê o desenho e para quem quer conferir. */
export function dizerPose({ dedos, marcas, abafadas }: Pose): string {
  const cordas = (n: number[]) => `${n.length > 1 ? tr('cordas') : tr('corda')} ${[...n].sort((a, b) => b - a).join(', ').replace(/, (\d+)$/, `${tr(' e ')}$1`)}`;
  const soltas = marcas.filter((m) => m.casa === 0).map((m) => m.corda);
  return [
    ...(dedos ?? []).map((d) => tr('Dedo {0} ({1}): casa {2}, {3}.', d.dedo, NOMES[d.dedo - 1], d.casa, d.ate ? tr('pestana da corda {0} à {1}', d.corda, d.ate) : tr('corda {0}', d.corda))),
    ...marcas.filter((m) => m.casa > 0).map((m) => tr('Corda {0}, casa {1}{2}.', m.corda, m.casa, m.texto ? `, ${m.texto}` : '')),
    ...(soltas.length ? [tr('Soam soltas: {0}.', cordas(soltas))] : []),
    ...(abafadas.length ? [tr('Não se toca{0}: {1}.', abafadas.length > 1 ? 'm' : '', cordas(abafadas))] : []),
  ].join(' ');
}
