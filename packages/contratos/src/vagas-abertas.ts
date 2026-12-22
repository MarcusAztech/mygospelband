import { z } from 'zod';
import type { Culto } from './index.js';
import { faltamNasVagas, FUNCAO_DA_VAGA, type Ministerio, type Vaga } from './ministerios.js';

/** Uma função que ainda falta num encontro; `possoPegar` diz se a conta toca esse instrumento. */
export const FaltaNaVaga = z.object({ funcao: z.string(), faltam: z.number().int(), possoPegar: z.boolean() });

/** Encontro do meu ministério que ainda tem vaga sem ninguém. */
export const VagaAberta = z.object({
  cultoId: z.uuid(),
  data: z.string(),
  tipo: z.string(),
  titulo: z.string().nullable(),
  local: z.string().nullable(),
  ministerioId: z.uuid(),
  ministerio: z.string(),
  faltam: z.array(FaltaNaVaga),
});
export type VagaAberta = z.infer<typeof VagaAberta>;

export const ListaVagasAbertas = z.object({ itens: z.array(VagaAberta) });
export type ListaVagasAbertas = z.infer<typeof ListaVagasAbertas>;

export const PegarVaga = z.object({ funcao: z.string().trim().min(1).max(40) });
export type PegarVaga = z.infer<typeof PegarVaga>;

const INSTRUMENTO_DA_FUNCAO = Object.fromEntries(Object.entries(FUNCAO_DA_VAGA).map(([i, f]) => [f, i])) as Record<string, Vaga['instrumento']>;

/**
 * Vagas que a pessoa pode pegar: encontros dos próximos `dias` dos ministérios de que ela participa,
 * com vaga cadastrada ainda sem ninguém, em que ela não está escalada nem marcou que não pode.
 * Quem não cadastrou instrumento no ministério pode pegar qualquer vaga.
 */
export function vagasAbertasPara(entrada: {
  cultos: Culto[]; ministerios: Ministerio[]; usuarioId: string; agora: Date; dias?: number;
  /** Encontros em que a pessoa marcou que não pode. */
  indisponivelEm?: Set<string>;
}): VagaAberta[] {
  const ate = entrada.agora.getTime() + (entrada.dias ?? 30) * 86_400_000;
  const porId = new Map(entrada.ministerios.map((m) => [m.id, m]));
  return entrada.cultos.flatMap((c) => {
    const t = new Date(c.data).getTime();
    if (t <= entrada.agora.getTime() || t > ate || !c.ministerioId) return [];
    const m = porId.get(c.ministerioId);
    const eu = m?.membros.find((p) => p.usuarioId === entrada.usuarioId);
    if (!m?.vagas?.length || !eu) return [];
    if (entrada.indisponivelEm?.has(c.id)) return [];
    if (c.escala.some((e) => e.usuarioId === entrada.usuarioId && e.confirmacao !== 'recusado')) return [];
    const toco = (funcao: string) => eu.instrumentos.length === 0 || eu.instrumentos.includes(INSTRUMENTO_DA_FUNCAO[funcao]!);
    const faltam = faltamNasVagas(m.vagas, c.escala).map((f) => ({ ...f, possoPegar: toco(f.funcao) }));
    if (!faltam.some((f) => f.possoPegar)) return [];
    return [{ cultoId: c.id, data: c.data, tipo: c.tipo, titulo: c.titulo, local: c.local, ministerioId: m.id, ministerio: m.nome, faltam }];
  });
}

/** Para a liderança: o que falta no encontro e quem do ministério pode pegar. */
export const QuemPodePegar = z.object({
  culto: z.object({ id: z.uuid(), data: z.string(), local: z.string().nullable(), tipo: z.enum(['culto', 'ensaio', 'evento']), titulo: z.string().nullable() }),
  faltam: z.array(z.object({ funcao: z.string(), faltam: z.number().int() })),
  pessoas: z.array(z.object({ usuarioId: z.uuid(), nome: z.string(), funcoes: z.array(z.string()) })),
});
export type QuemPodePegar = z.infer<typeof QuemPodePegar>;

export const ChamadaDeVagas = z.object({ avisados: z.number().int(), pessoas: z.array(z.string()) });
export type ChamadaDeVagas = z.infer<typeof ChamadaDeVagas>;
