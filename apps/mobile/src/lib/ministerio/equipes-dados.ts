import { tr } from '@/lib/idioma';
import type { EquipeEscalada } from '@mgb/contratos';

const MOTIVO = { ja_escalado: tr('já estava'), indisponivel: tr('marcou que não pode'), no_limite: tr('chegou no limite do mês'), em_outro_encontro: tr('está em outro encontro no mesmo horário') } as const;

/** Frase do resultado: "3 entraram. Ficaram de fora: Bia (Teclado, marcou que não pode)." */
export function fraseDaEquipe(r: Pick<EquipeEscalada, 'escalados' | 'pulados'>): string {
  const entraram = r.escalados === 0 ? tr('Ninguém novo entrou.') : r.escalados === 1 ? tr('1 entrou na escala.') : tr('{0} entraram na escala.', r.escalados);
  const fora = r.pulados.filter((p) => p.motivo !== 'ja_escalado');
  return fora.length ? tr('{0} Ficou de fora: {1}.', entraram, fora.map((p) => `${p.nome.split(' ')[0]} (${tr(p.funcao)}, ${MOTIVO[p.motivo]})`).join(', ')) : entraram;
}

/** Encontros anteriores de onde dá para copiar a escala: do mesmo ministério, com gente da igreja escalada, os 3 mais recentes. */
export function encontrosParaCopiar<C extends { id: string; data: string; ministerioId: string | null; escala: { membroId: string | null; confirmacao: string }[] }>(
  lista: C[], atual: { id: string; data: string; ministerioId: string | null },
): C[] {
  return lista
    .filter((c) => c.id !== atual.id && c.data < atual.data)
    .filter((c) => !atual.ministerioId || c.ministerioId === atual.ministerioId)
    .filter((c) => c.escala.some((e) => e.membroId && e.confirmacao !== 'recusado'))
    .sort((a, b) => b.data.localeCompare(a.data))
    .slice(0, 3);
}
