import { comecarAndamento, type ItemRepertorio, type TelaTelao } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { telaDaBanda } from './letra-no-telao';

const t = (musica: number, parte: string | null, linha: string, abertura = false): TelaTelao => ({ musica, titulo: 'X', parte, linhas: [linha], abertura });
const telas = [t(1, null, 'Outra', true), t(1, 'Verso', 'de outra'), t(0, null, 'Aviso'), t(2, null, 'X', true), t(2, 'Verso', 'a'), t(2, 'Verso', 'b'), t(2, 'Refrão', 'c')];
const musica = (ordem: number) => ({
  ordem, titulo: 'X', versao: { bpm: 120, compasso: '4/4', mapa: [{ parte: 'Introdução', vezes: 1, compassos: 2 }, { parte: 'Verso', vezes: 1, compassos: 4 }, { parte: 'Solo', vezes: 1, compassos: 2 }, { parte: 'Refrão', vezes: 1, compassos: 2 }] },
}) as unknown as ItemRepertorio;

describe('telão pela faixa guia', () => {
  it('passa as telas da música certa e volta ao título quando ninguém canta', () => {
    const a = comecarAndamento(musica(2), 0, 0)!;
    expect([-1, 1, 4, 8, 12, 16, 21].map((s) => telaDaBanda(telas, a, a.inicio + s * 1000))).toEqual([3, 3, 4, 5, 3, 6, null]);
  });
  it('música que não está nas telas não mexe em nada', () => {
    const a = comecarAndamento(musica(9), 0, 0)!;
    expect(telaDaBanda(telas, a, a.inicio)).toBeNull();
  });
});
