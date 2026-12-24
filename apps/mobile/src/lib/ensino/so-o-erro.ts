import { tr } from '@/lib/idioma';
import type { Exercicio } from '@mgb/contratos';
import { notaDaCorda } from './avaliacao';
import type { ParteParaTreinar } from './batidas';

const VEZES = 3;
const MAXIMO = 3;

/** Trechos [de, ate) com cada erro e as notas vizinhas, porque o que falha costuma ser a passagem. */
function trechos(erros: boolean[]): [number, number][] {
  const juntos: [number, number][] = [];
  erros.forEach((errou, i) => {
    if (!errou) return;
    const de = Math.max(0, i - 1);
    const ate = Math.min(erros.length, i + 2);
    const ultimo = juntos.at(-1);
    if (ultimo && de < ultimo[1]) ultimo[1] = ate;
    else juntos.push([de, ate]);
  });
  return juntos;
}

/** O exercício só nos pontos em que a pessoa errou. Vazio sem erro, quando sobraria tudo, e nos exercícios de tempo. */
export function soOErro(ex: Exercicio, erros: boolean[], nome: (nota: number) => string): ParteParaTreinar[] {
  const partes = trechos(erros);
  if (partes.some(([de, ate]) => ate - de >= erros.length)) return [];
  return partes.slice(0, MAXIMO).flatMap(([de, ate]) => {
    const repetido = <T>(itens: T[]) => Array.from({ length: VEZES }, () => itens.slice(de, ate)).flat();
    const instrucao = tr('Só esta passagem, três vezes seguidas. Vá devagar.');
    const parte = (nomes: string[], novo: Exercicio) => [{ rotulo: nomes.slice(de, ate).join(', '), ex: novo }];
    switch (ex.tipo) {
      case 'notas': return parte(ex.notas.map(nome), { ...ex, instrucao, notas: repetido(ex.notas) });
      case 'cordas': return parte(ex.notas.map((n) => nome(notaDaCorda(ex.afinacao, n.corda, n.casa))), { ...ex, instrucao, notas: repetido(ex.notas) });
      case 'progressao': return parte(ex.acordes.map((a) => a.nome), { ...ex, instrucao, acordes: repetido(ex.acordes) });
      case 'cifras': return parte(ex.acordes.map((a) => a.nome), { ...ex, instrucao, acordes: repetido(ex.acordes) });
      case 'cantar': return parte(ex.notas.map(nome), {
        ...ex, instrucao: tr('Só esta passagem. Escute bem antes de cantar.'), notas: ex.notas.slice(de, ate), ...(ex.melodia ? { melodia: ex.melodia.slice(de, ate) } : {}),
      });
      default: return [];
    }
  });
}
