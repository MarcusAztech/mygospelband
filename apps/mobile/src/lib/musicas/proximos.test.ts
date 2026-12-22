import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { encontrosSemAMusica, MAXIMO, proximosEncontros } from './proximos';

const agora = new Date('2026-12-22T12:00:00Z');
const culto = (id: string, dias: number, musicas: string[], tipo: Culto['tipo'] = 'culto') => ({
  id, tipo, data: new Date(agora.getTime() + dias * 864e5).toISOString(),
  repertorio: musicas.map((m, n) => ({ musicaId: m, titulo: m, tom: null, ordem: n + 1, versao: null })),
}) as unknown as Culto;

describe('próximos encontros', () => {
  it('traz só os que vêm, em ordem, com os que ainda não têm música', () => {
    expect(proximosEncontros([culto('c', 9, []), culto('a', -1, ['X']), culto('b', 2, ['X'])], agora).map((p) => [p.culto.id, p.musicas.length])).toEqual([['b', 1], ['c', 0]]);
  });
  it('avisa a música repetida em cultos próximos, sem contar ensaio nem os distantes', () => {
    const lista = [culto('a', 1, ['X', 'Y']), culto('ensaio', 0, ['X', 'Y'], 'ensaio'), culto('b', 8, ['X']), culto('c', 30, ['Y'])];
    const p = proximosEncontros(lista, agora);
    const repetidas = (id: string) => p.find((e) => e.culto.id === id)!.musicas.map((m) => m.tambem);
    expect(repetidas('a')).toEqual([[lista[2]!.data], []]);
    expect(repetidas('b')).toEqual([[lista[0]!.data]]);
    expect(repetidas('ensaio')).toEqual([[], []]);
    expect(repetidas('c')).toEqual([[]]);
  });
  it('acha os encontros em que a música ainda pode entrar', () => {
    const cheio = Array.from({ length: MAXIMO }, (_, n) => `M${n}`);
    const lista = [culto('d', 9, []), culto('passado', -1, []), culto('tem', 2, ['X']), culto('cheio', 3, cheio), culto('b', 4, ['Y'])];
    expect(encontrosSemAMusica(lista, 'X', agora).map((c) => c.id)).toEqual(['b', 'd']);
  });
});
