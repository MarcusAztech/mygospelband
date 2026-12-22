import type { Culto, ItemEscala } from '@mgb/contratos';

export interface MinhaEscala {
  culto: Culto;
  /** As linhas da escala que são minhas (posso estar em mais de uma função). */
  minhas: ItemEscala[];
  /** Pendente se alguma função ainda não foi respondida; recusado se recusei todas. */
  situacao: 'pendente' | 'confirmado' | 'recusado';
}

/** Os cultos/ensaios que ainda vão acontecer em que estou escalado, do mais perto ao mais longe. */
export function minhasProximas(cultos: Culto[], usuarioId: string, agora: Date): MinhaEscala[] {
  return cultos
    .filter((c) => new Date(c.data).getTime() > agora.getTime() - 2 * 3600_000)
    .map((culto) => {
      const minhas = culto.escala.filter((e) => e.usuarioId === usuarioId && !e.rascunho);
      const situacao: MinhaEscala['situacao'] = minhas.some((e) => e.confirmacao === 'pendente') ? 'pendente'
        : minhas.every((e) => e.confirmacao === 'recusado') ? 'recusado' : 'confirmado';
      return { culto, minhas, situacao };
    })
    .filter((m) => m.minhas.length > 0)
    .sort((a, b) => a.culto.data.localeCompare(b.culto.data));
}
