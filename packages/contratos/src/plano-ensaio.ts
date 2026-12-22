import { z } from 'zod';

/** Plano de ensaio: quanto tempo dar a cada música, conforme a equipe já conhece ou não. */
export const MotivoEnsaio = z.enum(['nova', 'pouco_tocada', 'faz_tempo', 'conhecida']);
export type MotivoEnsaio = z.infer<typeof MotivoEnsaio>;

export const NOMES_MOTIVO: Record<MotivoEnsaio, string> = {
  nova: 'Nova para a equipe', pouco_tocada: 'Tocada poucas vezes', faz_tempo: 'Faz tempo que não toca', conhecida: 'A equipe já conhece',
};

export const ItemPlanoEnsaio = z.object({
  ordem: z.number().int(), musicaId: z.uuid(), titulo: z.string(), tom: z.string().nullable(), minutos: z.number().int(),
  motivo: MotivoEnsaio, vezes: z.number().int(), ultimaVez: z.iso.datetime().nullable(),
});
export type ItemPlanoEnsaio = z.infer<typeof ItemPlanoEnsaio>;

export const PlanoEnsaio = z.object({
  /** O encontro cujo repertório vai ser ensaiado (o próprio, ou o próximo culto do ministério). */
  alvo: z.object({ cultoId: z.uuid(), data: z.iso.datetime(), tipo: z.enum(['culto', 'ensaio', 'evento']), titulo: z.string().nullable() }).nullable(),
  minutos: z.number().int(),
  itens: z.array(ItemPlanoEnsaio),
  /** Tempo no fim para passar tudo na ordem do culto (zero se não couber). */
  passagemFinalMin: z.number().int(),
});
export type PlanoEnsaio = z.infer<typeof PlanoEnsaio>;

export interface MusicaParaEnsaiar { musicaId: string; titulo: string; tom: string | null; vezes: number; ultimaVez: Date | null }

const DIA = 86_400_000;
const PESO: Record<MotivoEnsaio, number> = { nova: 3, pouco_tocada: 2, faz_tempo: 2, conhecida: 1 };

export function motivoDaMusica(m: MusicaParaEnsaiar, agora: Date): MotivoEnsaio {
  if (m.vezes === 0) return 'nova';
  if (m.vezes <= 2) return 'pouco_tocada';
  if (!m.ultimaVez || agora.getTime() - m.ultimaVez.getTime() > 90 * DIA) return 'faz_tempo';
  return 'conhecida';
}

/**
 * Divide o tempo do ensaio entre as músicas pelo peso (nova 3, pouco tocada ou faz tempo 2, conhecida 1),
 * em blocos de 5 minutos e pelo menos 5 por música. Começa aquecendo com a mais conhecida, depois as que
 * mais precisam. Sobrando 10 minutos ou mais, guarda até 15 para passar tudo na ordem no fim.
 */
export function planoDeEnsaio(musicas: MusicaParaEnsaiar[], minutos: number, agora = new Date()): Pick<PlanoEnsaio, 'itens' | 'passagemFinalMin'> {
  if (!musicas.length) return { itens: [], passagemFinalMin: 0 };
  const comMotivo = musicas.map((m) => ({ m, motivo: motivoDaMusica(m, agora) }));
  const passagem = minutos - musicas.length * 5 >= 25 ? Math.min(15, Math.floor((minutos * 0.15) / 5) * 5) : 0;
  const livre = minutos - passagem;
  const pesoTotal = comMotivo.reduce((s, x) => s + PESO[x.motivo], 0);
  const tempos = comMotivo.map((x) => Math.max(5, Math.floor((livre * PESO[x.motivo]) / pesoTotal / 5) * 5));
  // O que sobrou do arredondamento vai, de 5 em 5, para as que mais precisam.
  let sobra = livre - tempos.reduce((s, t) => s + t, 0);
  const porPeso = comMotivo.map((x, i) => i).sort((a, b) => PESO[comMotivo[b]!.motivo] - PESO[comMotivo[a]!.motivo]);
  for (let k = 0; sobra >= 5 && porPeso.length; k = (k + 1) % porPeso.length) { tempos[porPeso[k]!]! += 5; sobra -= 5; }
  const indices = comMotivo.map((_, i) => i);
  const aquecer = indices.reduce((melhor, i) => (comMotivo[i]!.m.vezes > comMotivo[melhor]!.m.vezes ? i : melhor), 0);
  const resto = indices.filter((i) => i !== aquecer)
    .sort((a, b) => PESO[comMotivo[b]!.motivo] - PESO[comMotivo[a]!.motivo] || a - b);
  const ordem = comMotivo[aquecer]!.motivo === 'conhecida' ? [aquecer, ...resto] : [...indices].sort((a, b) => PESO[comMotivo[b]!.motivo] - PESO[comMotivo[a]!.motivo] || a - b);
  return {
    itens: ordem.map((i, n) => {
      const { m, motivo } = comMotivo[i]!;
      return { ordem: n + 1, musicaId: m.musicaId, titulo: m.titulo, tom: m.tom, minutos: tempos[i]!, motivo, vezes: m.vezes, ultimaVez: m.ultimaVez?.toISOString() ?? null };
    }),
    passagemFinalMin: passagem,
  };
}
