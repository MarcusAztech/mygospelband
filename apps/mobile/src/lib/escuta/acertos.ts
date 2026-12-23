import type { Analise } from '@mgb/escuta';
import { lerAcorde } from '../musicas/acorde';

/**
 * Os acordes que a pessoa corrigiu de ouvido. Ficam à parte do que o app ouviu e presos ao tempo da gravação: assim dá
 * para desfazer, e eles continuam valendo quando a mesma gravação é ouvida de novo ou contada com outro andamento.
 */
export interface Acerto { em: number; ate: number; nome: string }
type Compasso = Analise['compassos'][number];
interface Pedaco { em: number; ate: number }

const dentro = (a: Pedaco, c: Pedaco) => { const meio = (a.em + a.ate) / 2; return meio >= c.em && meio < c.ate; };
export const temAcerto = (acertos: readonly Acerto[], c: Pedaco): boolean => acertos.some((x) => dentro(x, c));
export const desfazer = (acertos: readonly Acerto[], c: Pedaco): Acerto[] => acertos.filter((x) => !dentro(x, c));

const escrito = (c: Compasso) => c.acordes.map((x) => x.nome).join(' ');
/** Os compassos da música com os mesmos acordes deste, ele incluído. */
export const iguaisA = (compassos: readonly Compasso[], qual: number): number[] =>
  compassos.flatMap((c, i) => (escrito(c) === escrito(compassos[qual]!) ? [i] : []));

/** Os acordes novos dividem o compasso por igual, cada um entrando num tempo inteiro. */
export function acertar(acertos: readonly Acerto[], compassos: readonly Compasso[], tempos: number, quais: readonly number[], nomes: readonly string[]): Acerto[] {
  return quais.reduce<Acerto[]>((antes, n) => {
    const c = compassos[n]!;
    const hora = (k: number) => c.em + (Math.floor((k * tempos) / nomes.length) * (c.ate - c.em)) / tempos;
    return [...desfazer(antes, c), ...nomes.map((nome, k) => ({ em: hora(k), ate: hora(k + 1), nome }))];
  }, [...acertos]);
}

function comoTrecho({ em, ate, nome }: Acerto): Analise['acordes'][number] {
  const lido = lerAcorde(nome);
  return { em, ate, nome, raiz: lido?.raiz ?? 0, menor: !!lido?.intervalos.includes(3) };
}

/** O que o app ouviu, com os acordes da pessoa no lugar dos dele. */
export function comAcertos(a: Analise, acertos: readonly Acerto[]): Analise {
  if (!acertos.length) return a;
  const livres = acertos.reduce((l, x) => l.flatMap((t) => (t.ate <= x.em || t.em >= x.ate ? [t]
    : [{ ...t, ate: x.em }, { ...t, em: x.ate }].filter((r) => r.ate - r.em > 0.01))), a.acordes);
  const acordes = [...livres, ...acertos.map(comoTrecho)].sort((x, y) => x.em - y.em).reduce<Analise['acordes']>((l, t) => {
    const antes = l.at(-1);
    if (antes && antes.nome === t.nome && t.em - antes.ate < 0.01) l[l.length - 1] = { ...antes, ate: t.ate };
    else l.push(t);
    return l;
  }, []);
  const compassos = a.compassos.map((c) => {
    if (!acertos.some((x) => Math.min(x.ate, c.ate) - Math.max(x.em, c.em) > 0.05)) return c;
    const um = (c.ate - c.em) / a.tempos;
    const novos: Compasso['acordes'] = [];
    for (let tempo = 0; tempo < a.tempos; tempo += 1) {
      const meio = c.em + (tempo + 0.5) * um;
      const nome = acordes.find((t) => t.em <= meio && meio < t.ate)?.nome;
      if (nome && nome !== novos.at(-1)?.nome) novos.push({ nome, tempo });
    }
    return { ...c, acordes: novos };
  });
  return { ...a, acordes, compassos };
}
