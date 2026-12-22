import { z } from 'zod';
import { Tom } from './musicas.js';

/** Extensão da voz, extremos da melodia e o tom que junta os dois. As notas são números MIDI (60 = Dó central). */

const NotaCantada = z.number().int().min(33).max(88);
/** Menos do que isto (uma quinta) é erro de medida, tanto na voz quanto na melodia. */
export const EXTENSAO_MINIMA = 7;
const extremos = { grave: NotaCantada, aguda: NotaCantada };
const emOrdem = [(v: { grave: number; aguda: number }) => v.aguda - v.grave >= EXTENSAO_MINIMA,
  'A nota mais aguda precisa ficar pelo menos uma quinta acima da mais grave.'] as const;

export const ExtensaoVoz = z.object(extremos).refine(...emOrdem);
export type ExtensaoVoz = z.infer<typeof ExtensaoVoz>;
/** Só a própria pessoa vê. Nulo = não mediu ou apagou. */
export const MinhaVoz = z.object({ voz: ExtensaoVoz.nullable() });
export type MinhaVoz = z.infer<typeof MinhaVoz>;

/** A melodia pode ter intervalo curto; aqui só importa a ordem. `tom` é o tom em que as notas foram dadas. */
export const ExtremosMelodia = z.object({ ...extremos, tom: Tom }).refine((m) => m.aguda > m.grave, 'A nota mais aguda precisa ficar acima da mais grave.');
export type ExtremosMelodia = z.infer<typeof ExtremosMelodia>;
export const DefinirMelodia = z.object({ melodia: ExtremosMelodia.nullable() });
export type DefinirMelodia = z.infer<typeof DefinirMelodia>;

export const TomSugerido = z.object({
  tom: z.string(),
  /** folgado: sobra voz dos dois lados. justo: encosta no limite. nao_cabe: em nenhum tom a melodia inteira cabe; este é o menos ruim. */
  cabe: z.enum(['folgado', 'justo', 'nao_cabe']),
});
export type TomSugerido = z.infer<typeof TomSugerido>;

export const TonsPorVoz = z.object({
  /** Nulo: falta dizer a nota mais grave e a mais aguda da melodia, e não há sugestão. */
  melodia: ExtremosMelodia.nullable(),
  /** Quem da igreja mediu a voz. Vem o tom, nunca as notas da pessoa. */
  itens: z.array(TomSugerido.extend({ membroId: z.uuid(), nome: z.string() })),
});
export type TonsPorVoz = z.infer<typeof TonsPorVoz>;

/** Os nomes que o app usa nos tons. */
export const NOTAS_TOM = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;
const CLASSE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Ninguém canta um culto inteiro no próprio limite. O agudo cansa mais do que o grave. */
const FOLGA_GRAVE = 2, FOLGA_AGUDO = 3;

function transpor(tom: string, semitons: number): string {
  if (semitons === 0) return tom;
  const m = /^([A-G])([#b]?)(m?)$/.exec(tom)!;
  const classe = CLASSE[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return NOTAS_TOM[(((classe + semitons) % 12) + 12) % 12]! + m[3];
}

/** O tom mais perto do original em que a melodia cabe com folga, na oitava que servir. Sem nenhum, o que menos aperta. */
export function sugerirTom(melodia: ExtremosMelodia, voz: ExtensaoVoz): TomSugerido {
  const opcoes = Array.from({ length: 12 }, (_, i) => i - 5).map((semitons) => {
    // Na melhor oitava: quanto sobra (negativo = falta) do lado mais apertado, com e sem a folga.
    const oitavas = [-24, -12, 0, 12, 24].map((o) => {
      const embaixo = melodia.grave + semitons + o - voz.grave;
      const emCima = voz.aguda - (melodia.aguda + semitons + o);
      return { folga: Math.min(embaixo - FOLGA_GRAVE, emCima - FOLGA_AGUDO), sobra: Math.min(embaixo, emCima) };
    });
    return { semitons, folga: Math.max(...oitavas.map((o) => o.folga)), sobra: Math.max(...oitavas.map((o) => o.sobra)) };
  });
  const perto = (a: { semitons: number }, b: { semitons: number }) => Math.abs(a.semitons) - Math.abs(b.semitons);
  const folgado = opcoes.filter((o) => o.folga >= 0).sort(perto)[0];
  if (folgado) return { tom: transpor(melodia.tom, folgado.semitons), cabe: 'folgado' };
  const menosApertado = opcoes.sort((a, b) => b.sobra - a.sobra || b.folga - a.folga || perto(a, b))[0]!;
  return { tom: transpor(melodia.tom, menosApertado.semitons), cabe: menosApertado.sobra >= 0 ? 'justo' : 'nao_cabe' };
}
