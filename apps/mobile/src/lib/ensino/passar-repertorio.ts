/** Contas de passar o repertório do culto em sequência, sem React, para poder testar. */

/** `nota` nula é música pulada. `parou`: não foi até o fim, então a nota não se compara com a das outras. */
export type MusicaPassada = { musicaId: string; titulo: string; nota: number | null; parou: boolean };

/** Abaixo disto a música ainda pede treino. É a mesma régua de "pode ir para o culto" da música inteira. */
const FIRME = 90;

export function resumoDaPassada(musicas: MusicaPassada[]): { media: number | null; treinar: MusicaPassada | null; frase: string } {
  const passadas = musicas.flatMap((m) => (m.nota !== null && !m.parou ? [{ ...m, nota: m.nota }] : []));
  const media = passadas.length ? Math.round(passadas.reduce((s, m) => s + m.nota, 0) / passadas.length) : null;
  const parada = musicas.find((m) => m.parou);
  if (parada) return { media, treinar: parada, frase: `Você parou no meio de “${parada.titulo}”. Comece por ela.` };
  const puladas = musicas.filter((m) => m.nota === null);
  if (puladas[0] && media === null) return { media, treinar: puladas[0], frase: `Você pulou todas. Comece por “${puladas[0].titulo}”.` };
  const [fraca] = [...passadas].sort((a, b) => a.nota - b.nota);
  if (fraca && fraca.nota < FIRME) return { media, treinar: fraca, frase: `A que mais precisa de você é “${fraca.titulo}”. Treine essa e passe tudo de novo.` };
  if (puladas[0]) return { media, treinar: puladas[0], frase: `O que você passou está firme. ${puladas.length === 1 ? `Falta “${puladas[0].titulo}”` : `Faltam ${puladas.length} músicas`}.` };
  return { media, treinar: null, frase: 'Repertório na mão, do começo ao fim. Pode ir para o culto.' };
}
