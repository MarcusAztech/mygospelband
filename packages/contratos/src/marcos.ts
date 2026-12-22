/**
 * Tempo de ministério: a data em que a pessoa tocou pela primeira vez num ministério faz aniversário todo ano.
 * "Ana completa 2 anos de Banda da noite amanhã."
 */
import { z } from 'zod';
import { diasAteAniversario } from './aniversario.js';

const FUSO_MS = 3 * 60 * 60 * 1000;

export const MarcoMinisterio = z.object({
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  ministerioId: z.uuid(),
  ministerio: z.string(),
  /** Primeira vez que tocou de verdade no ministério (sem recusa, sem ser aprendiz). */
  desde: z.iso.datetime(),
  /** Quantos anos completa. */
  anos: z.number().int(),
  /** 0 = hoje. */
  emDias: z.number().int(),
});
export type MarcoMinisterio = z.infer<typeof MarcoMinisterio>;

export const ListaMarcosMinisterio = z.object({ dias: z.number().int(), itens: z.array(MarcoMinisterio) });
export type ListaMarcosMinisterio = z.infer<typeof ListaMarcosMinisterio>;

/** Quem completa 1 ano ou mais de ministério nos próximos `dias` (0 = só hoje), do mais perto ao mais longe. */
export function marcosDeMinisterio(
  primeiras: { usuarioId: string; nome: string; avatar: string | null; ministerioId: string; ministerio: string; desde: Date }[],
  agora: Date, dias: number,
): MarcoMinisterio[] {
  const anoLocal = (d: Date) => new Date(d.getTime() - FUSO_MS).getUTCFullYear();
  return primeiras.flatMap((p) => {
    const l = new Date(p.desde.getTime() - FUSO_MS);
    const mmdd = `${String(l.getUTCMonth() + 1).padStart(2, '0')}-${String(l.getUTCDate()).padStart(2, '0')}`;
    const emDias = diasAteAniversario(mmdd, agora);
    const anos = anoLocal(new Date(agora.getTime() + emDias * 86_400_000)) - l.getUTCFullYear();
    if (emDias > dias || anos < 1) return [];
    return [{ ...p, desde: p.desde.toISOString(), anos, emDias }];
  }).sort((a, b) => a.emDias - b.emDias || b.anos - a.anos || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** "Ana completa 2 anos de Banda da noite amanhã." */
export function fraseDoMarco(m: Pick<MarcoMinisterio, 'nome' | 'ministerio' | 'anos' | 'emDias'>): string {
  const quando = m.emDias === 0 ? 'hoje' : m.emDias === 1 ? 'amanhã' : `em ${m.emDias} dias`;
  return `${m.nome.trim().split(/\s+/)[0]} completa ${m.anos} ${m.anos === 1 ? 'ano' : 'anos'} de ${m.ministerio} ${quando}.`;
}
