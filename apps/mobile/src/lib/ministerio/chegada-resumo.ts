import type { ItemEscala } from '@mgb/contratos';

/**
 * Na hora do encontro, para a liderança: quem já marcou "Cheguei", quem ainda não, e quem marcou mas ainda está sem chamada
 * (dá para passar para "Veio" de uma vez). Conta pessoas, não funções; fica fora quem recusou, rascunho e convidado de fora.
 */
export function resumoDaChegada(escala: ItemEscala[]) {
  const vao = escala.filter((e) => !e.rascunho && !e.convidado && e.confirmacao !== 'recusado' && e.usuarioId);
  const porPessoa = new Map<string, ItemEscala[]>();
  for (const e of vao) porPessoa.set(e.usuarioId!, [...(porPessoa.get(e.usuarioId!) ?? []), e]);
  const chegaram: string[] = [];
  const faltam: string[] = [];
  for (const linhas of porPessoa.values()) (linhas.some((e) => e.chegouEm) ? chegaram : faltam).push(linhas[0]!.nome.split(' ')[0]!);
  const paraVeio = vao.filter((e) => e.chegouEm && e.presente == null).map((e) => e.id);
  return { total: porPessoa.size, chegaram, faltam, paraVeio };
}
