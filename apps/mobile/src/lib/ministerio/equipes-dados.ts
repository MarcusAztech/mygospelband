import type { EquipeEscalada } from '@mgb/contratos';

const MOTIVO = { ja_escalado: 'já estava', indisponivel: 'marcou que não pode', no_limite: 'chegou no limite do mês' } as const;

/** Frase do resultado: "3 entraram. Ficaram de fora: Bia (Teclado, marcou que não pode)." */
export function fraseDaEquipe(r: Pick<EquipeEscalada, 'escalados' | 'pulados'>): string {
  const entraram = r.escalados === 0 ? 'Ninguém novo entrou.' : r.escalados === 1 ? '1 entrou na escala.' : `${r.escalados} entraram na escala.`;
  const fora = r.pulados.filter((p) => p.motivo !== 'ja_escalado');
  return fora.length ? `${entraram} Ficou de fora: ${fora.map((p) => `${p.nome.split(' ')[0]} (${p.funcao}, ${MOTIVO[p.motivo]})`).join(', ')}.` : entraram;
}
