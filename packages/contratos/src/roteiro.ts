import { z } from 'zod';

/*
 * Roteiro do culto: os momentos que não são música (abertura, oração, palavra, avisos, ofertório),
 * intercalados com as músicas do repertório. Cada momento diz quantas músicas vêm antes dele
 * (posicao), assim o repertório pode mudar sem desmontar o roteiro.
 */

export const MomentoRoteiro = z.object({
  /** Quantas músicas do repertório vêm antes deste momento (0 = antes da primeira). */
  posicao: z.number().int().min(0).max(30),
  titulo: z.string().trim().min(2).max(80),
  duracaoMin: z.number().int().min(1).max(180).nullable().optional(),
  responsavel: z.string().trim().max(80).nullable().optional(),
  notas: z.string().trim().max(500).nullable().optional(),
  /** O que o telão mostra neste momento: um versículo, um aviso. Vazio = o telão não mostra nada. */
  telao: z.string().trim().max(1000).nullable().optional(),
});
export type MomentoRoteiro = z.infer<typeof MomentoRoteiro>;

export const Roteiro = z.object({ momentos: z.array(MomentoRoteiro.extend({ id: z.uuid() })) });
export type Roteiro = z.infer<typeof Roteiro>;

export const DefinirRoteiro = z.object({ momentos: z.array(MomentoRoteiro).max(40) });
export type DefinirRoteiro = z.infer<typeof DefinirRoteiro>;

/** Momentos de sempre, para começar o roteiro com um toque. */
export const MOMENTOS_COMUNS = ['Abertura', 'Oração', 'Leitura bíblica', 'Avisos', 'Ofertório', 'Palavra', 'Santa ceia', 'Encerramento'] as const;

/** Música sem duração cadastrada conta como 5 minutos. */
export const MINUTOS_POR_MUSICA = 5;

export interface MusicaDoRoteiro { titulo: string; tom: string | null; duracaoSegundos: number | null }

export type ItemDoRoteiro =
  | { tipo: 'momento'; indice: number; titulo: string; minutos: number | null; responsavel: string | null; notas: string | null; inicioMin: number }
  | { tipo: 'musica'; numero: number; titulo: string; tom: string | null; minutos: number; estimado: boolean; inicioMin: number };

/**
 * Junta momentos e músicas na ordem do culto e calcula quando cada item começa (minutos desde o início).
 * Momento com posição maior que o número de músicas vai para o fim. Empate de posição: a ordem da lista.
 */
export function montarRoteiro(momentos: MomentoRoteiro[], musicas: MusicaDoRoteiro[]): { itens: ItemDoRoteiro[]; totalMin: number } {
  const itens: ItemDoRoteiro[] = [];
  let t = 0;
  const porPosicao = (p: number) => momentos
    .map((m, indice) => ({ m, indice }))
    .filter(({ m }) => Math.min(m.posicao, musicas.length) === p);
  for (let p = 0; p <= musicas.length; p++) {
    for (const { m, indice } of porPosicao(p)) {
      itens.push({ tipo: 'momento', indice, titulo: m.titulo, minutos: m.duracaoMin ?? null, responsavel: m.responsavel ?? null, notas: m.notas ?? null, inicioMin: t });
      t += m.duracaoMin ?? 0;
    }
    const musica = musicas[p];
    if (musica) {
      const minutos = musica.duracaoSegundos ? Math.max(1, Math.round(musica.duracaoSegundos / 60)) : MINUTOS_POR_MUSICA;
      itens.push({ tipo: 'musica', numero: p + 1, titulo: musica.titulo, tom: musica.tom, minutos, estimado: !musica.duracaoSegundos, inicioMin: t });
      t += minutos;
    }
  }
  return { itens, totalMin: t };
}

/** "1h15", "45 min". */
export function duracaoLegivel(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const r = min % 60;
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`;
}
