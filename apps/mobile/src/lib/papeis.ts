import type { PapelMembro } from '@mgb/contratos';

export const NOME_PAPEL: Record<PapelMembro, string> = {
  lider: 'Líder', musico: 'Músico', aluno: 'Aluno', professor: 'Professor', admin: 'Administrador',
};

export const ehGestao = (p: PapelMembro) => p === 'lider' || p === 'admin';

/** Papéis que a liderança pode dar (administrador só quem já é). */
export function papeisQuePodeDar(meu: PapelMembro): PapelMembro[] {
  return meu === 'admin' ? ['lider', 'musico', 'professor', 'aluno', 'admin'] : ['lider', 'musico', 'professor', 'aluno'];
}

/** Ordem da lista: liderança primeiro, depois por nome. */
export function ordenarMembros<T extends { nome: string; papel: PapelMembro }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => Number(ehGestao(b.papel)) - Number(ehGestao(a.papel)) || a.nome.localeCompare(b.nome, 'pt-BR'));
}
