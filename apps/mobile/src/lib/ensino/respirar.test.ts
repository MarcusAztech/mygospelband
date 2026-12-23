import { expect, it } from 'vitest';
import { faseEm, NIVEIS_DE_FOLEGO, roteiroDoFolego, sonsDoFolego } from './respirar';

const NIVEIS = Object.keys(NIVEIS_DE_FOLEGO) as (keyof typeof NIVEIS_DE_FOLEGO)[];

it('cada volta é puxar, soltar e descansar, e a última termina soltando', () => {
  const fases = roteiroDoFolego('curto');
  expect(fases.slice(0, 4).map((f) => [f.tipo, f.em, f.dura])).toEqual([['puxe', 0, 4], ['solte', 4, 6], ['descanse', 10, 5], ['puxe', 15, 4]]);
  expect(fases.at(-1)!.tipo).toBe('solte');
});

it('soltar nunca encurta, e o nível seguinte vai mais longe', () => {
  const maior = NIVEIS.map((n) => {
    const soltas = roteiroDoFolego(n).filter((f) => f.tipo === 'solte').map((f) => f.dura);
    expect([n, soltas]).toEqual([n, [...soltas].sort((a, b) => a - b)]);
    return soltas.at(-1)!;
  });
  expect(maior).toEqual([...new Set(maior)].sort((a, b) => a - b));
});

it('as fases emendam sem buraco', () => {
  for (const n of NIVEIS) for (const [i, f] of roteiroDoFolego(n).entries()) {
    if (i) { const antes = roteiroDoFolego(n)[i - 1]!; expect(f.em).toBe(antes.em + antes.dura); }
  }
});

it('conta de um até o fim da fase, e acaba depois da última', () => {
  const fases = roteiroDoFolego('curto');
  expect(faseEm(fases, 0)).toEqual({ fase: 0, conta: 1 });
  expect(faseEm(fases, 3.9)).toEqual({ fase: 0, conta: 4 });
  expect(faseEm(fases, 4)).toEqual({ fase: 1, conta: 1 });
  const fim = fases.at(-1)!;
  expect(faseEm(fases, fim.em + fim.dura - 0.1)).toEqual({ fase: fases.length - 1, conta: fim.dura });
  expect(faseEm(fases, fim.em + fim.dura)).toBeNull();
});

it('um som avisa cada mudança, para fazer de olho fechado', () => {
  const fases = roteiroDoFolego('medio');
  const sons = sonsDoFolego(fases);
  expect(sons.slice(0, fases.length).map((s) => s.em)).toEqual(fases.map((f) => f.em));
  // Puxar soa mais alto que soltar.
  expect(sons[0]!.nota).toBeGreaterThan(sons[1]!.nota);
  // E um aviso no fim.
  expect(sons.at(-1)!.em).toBe(fases.at(-1)!.em + fases.at(-1)!.dura);
});
