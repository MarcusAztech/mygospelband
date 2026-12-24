import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { notaDaCorda } from './avaliacao';

type EmPassos = Extract<Exercicio, { tipo: 'notas' | 'acorde' | 'progressao' | 'cordas' | 'cifras' }>;

function rotulos(ex: EmPassos, nome: (nota: number) => string): string[] {
  switch (ex.tipo) {
    case 'notas': return ex.notas.map(nome);
    case 'acorde': return [ex.nome];
    case 'cordas': return ex.notas.map(({ corda, casa }) => `${nome(notaDaCorda(ex.afinacao, corda, casa))}, ${tr('{0}ª corda', corda)}${casa ? tr(', casa {0}', casa) : tr(' solta')}`);
    case 'progressao': case 'cifras': return ex.acordes.map((a) => a.nome);
  }
}

/** Quem toca olha um passo à frente: a mão se prepara enquanto a nota de agora ainda soa. Nulo no último passo. */
export function oQueVem(ex: EmPassos, passo: number, nome: (nota: number) => string): string | null {
  const todos = rotulos(ex, nome);
  const depois = todos[passo + 1];
  if (depois === undefined) return null;
  // Duas oitavas da mesma nota têm o mesmo nome, mas não são a mesma tecla.
  const repete = ex.tipo === 'notas' ? ex.notas[passo] === ex.notas[passo + 1] : todos[passo] === depois;
  return tr('Depois: {0}', repete ? tr('de novo') : depois);
}
