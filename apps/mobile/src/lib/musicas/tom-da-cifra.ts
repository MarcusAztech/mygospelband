import { acordesPorParte } from '@mgb/contratos';
import { NOTAS, passagem } from '../tom';
import { lerAcorde } from './acorde';

type Tipo = 'maior' | 'menor' | 'dim' | 'aberto';

/** Quanto cada acorde combina com o tom, pela distância em semitons até a tônica. O que não está aqui é estranho ao tom. */
const NO_MAIOR: Record<number, Partial<Record<Tipo, number>>> = {
  0: { maior: 1.4 }, 2: { menor: 1, maior: 0 }, 4: { menor: 1, maior: 0 }, 5: { maior: 1.2, menor: 0 }, 7: { maior: 1.3 }, 9: { menor: 1.1, maior: 0 }, 10: { maior: 0 }, 11: { dim: 1 },
};
const NO_MENOR: Record<number, Partial<Record<Tipo, number>>> = {
  0: { menor: 1.4 }, 2: { dim: 1 }, 3: { maior: 1 }, 5: { menor: 1.1, maior: 0 }, 7: { maior: 1.4, menor: 1 }, 8: { maior: 1 }, 10: { maior: 1 }, 11: { dim: 1 },
};
const ESTRANHO = -1;

function ler(acorde: string): { nota: number; tipo: Tipo } | null {
  const a = lerAcorde(acorde);
  if (!a) return null;
  const tem = (n: number) => a.intervalos.includes(n);
  return { nota: a.raiz, tipo: tem(4) ? 'maior' : tem(3) ? (tem(7) ? 'menor' : 'dim') : 'aberto' };
}

/** O palpite que vale mostrar: nulo quando o tom escolhido já é ele ou o relativo, que tem as mesmas notas. */
export function outroTom(escolhido: string, provavel: string | null): string | null {
  const p = passagem(escolhido, provavel);
  return p === 'mesmo tom' || p === 'tom relativo, as mesmas notas' ? null : provavel;
}

/**
 * Tom mais provável de uma cifra, pelos acordes. É um palpite para a pessoa confirmar.
 * Nulo com poucos acordes ou quando dois tons servem quase igual.
 */
export function tomDaCifra(conteudo: string): string | null {
  const acordes = acordesPorParte(conteudo).flatMap((p) => p.acordes).flatMap((a) => ler(a) ?? []);
  if (new Set(acordes.map((a) => `${a.nota}${a.tipo}`)).size < 3) return null;
  const primeiro = acordes[0]!;
  const ultimo = acordes.at(-1)!;
  const notas = NOTAS.flatMap((nome, tonica) => ([[NO_MAIOR, 'maior', ''], [NO_MENOR, 'menor', 'm']] as const).map(([tabela, modo, sufixo]) => {
    const soma = acordes.reduce((s, a) => {
      const pesos = tabela[(a.nota - tonica + 12) % 12];
      return s + (a.tipo === 'aberto' ? (pesos ? 0.8 : ESTRANHO) : pesos?.[a.tipo] ?? ESTRANHO);
    }, 0) / acordes.length;
    // Música costuma começar ou terminar no acorde do tom.
    const casa = (a: typeof primeiro) => a.nota === tonica && (a.tipo === modo || a.tipo === 'aberto');
    return { tom: `${nome}${sufixo}`, nota: soma + (casa(primeiro) ? 0.2 : 0) + (casa(ultimo) ? 0.2 : 0) };
  })).sort((a, b) => b.nota - a.nota);
  const [melhor, segundo] = notas;
  return melhor!.nota >= 0.7 && melhor!.nota - segundo!.nota >= 0.08 ? melhor!.tom : null;
}
