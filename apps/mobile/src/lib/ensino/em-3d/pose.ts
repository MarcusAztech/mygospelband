import type { Forma } from '../../musicas/acorde';

/** Que dedo aperta cada corda, para a mão em 3D. Sem desenho, para poder testar. */

/** `dedo`: 1 é o indicador, 4 é o mínimo. `ate`: na pestana, a corda mais fina que o dedo cobre. */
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
}

const apertadas = (forma: Forma) => forma.flatMap((casa, i) => (casa ? [{ corda: forma.length - i, casa }] : []));

/** Os dedos de um acorde, ou nulo quando nem com pestana quatro dedos bastam. */
export function dedosDaForma(forma: Forma): DedoNoBraco[] | null {
  const notas = apertadas(forma).sort((a, b) => a.casa - b.casa || b.corda - a.corda);
  if (notas.length === 0) return [];
  const casa = notas[0]!.casa;
  const naPrimeira = notas.filter((n) => n.casa === casa);
  const grossa = naPrimeira[0]!.corda, fina = naPrimeira.at(-1)!.corda;
  // O dedo deitado calaria uma corda solta no meio dele.
  const soltaNoMeio = forma.some((c, i) => c === 0 && forma.length - i <= grossa && forma.length - i >= fina);
  const pestana = naPrimeira.length > 1 && !soltaNoMeio && (notas.length > 4 || (notas.length === 4 && fina === 1));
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

/** Uma nota por vez. `todas` são as do exercício e dizem onde a mão fica; sem o dedo, vale um dedo por casa. */
export function poseDasNotas(agora: { corda: number; casa: number; dedo?: number }[], todas: { casa: number }[]): Pose {
  const casas = todas.map((n) => n.casa).filter((c) => c > 0);
  const primeira = casas.length ? Math.min(...casas) : 1;
  const maisAlta = Math.max(0, ...agora.map((n) => n.casa));
  const posicao = Math.max(primeira, maisAlta - 3);
  return {
    dedos: agora.filter((n) => n.casa > 0).map((n) => ({ corda: n.corda, casa: n.casa, dedo: n.dedo ?? n.casa - posicao + 1 })),
    posicao, marcas: agora.filter((n) => n.casa === 0).map(({ corda, casa }) => ({ corda, casa })), abafadas: [],
  };
}

const NOMES = ['indicador', 'médio', 'anelar', 'mínimo'];

/** A pose em palavras, para quem não vê o desenho e para quem quer conferir. */
export function dizerPose({ dedos, marcas, abafadas }: Pose): string {
  const cordas = (n: number[]) => `corda${n.length > 1 ? 's' : ''} ${[...n].sort((a, b) => b - a).join(', ').replace(/, (\d+)$/, ' e $1')}`;
  const soltas = marcas.filter((m) => m.casa === 0).map((m) => m.corda);
  return [
    ...(dedos ?? []).map((d) => `Dedo ${d.dedo} (${NOMES[d.dedo - 1]}): casa ${d.casa}, ${d.ate ? `pestana da corda ${d.corda} à ${d.ate}` : `corda ${d.corda}`}.`),
    ...(soltas.length ? [`Soam soltas: ${cordas(soltas)}.`] : []),
    ...(abafadas.length ? [`Não se toca${abafadas.length > 1 ? 'm' : ''}: ${cordas(abafadas)}.`] : []),
  ].join(' ');
}
