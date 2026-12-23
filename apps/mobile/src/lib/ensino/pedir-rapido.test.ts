import type { TreinosRapidos } from '@mgb/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { guardavel } from '../rede-ou-copia';
import { PEDIDO_DO_RAPIDO, rapidosParaAdiantar } from './pedir-rapido';
import { RAPIDOS } from './treinos-rapidos';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

const item = (tipo: string, paraMim: boolean) => ({ tipo, paraMim }) as TreinosRapidos['itens'][number];

describe('treinos rápidos para ter no aparelho', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('só os que servem para o instrumento da pessoa', () => {
    expect(rapidosParaAdiantar([item('pulso', true), item('dedilhado', false), item('ouvido', true)])).toEqual([PEDIDO_DO_RAPIDO.pulso, PEDIDO_DO_RAPIDO.ouvido]);
  });

  it('cada treino pede um endereço diferente, e todos podem ficar guardados', async () => {
    const pedidos: string[] = [];
    vi.stubGlobal('fetch', async (url: string) => { pedidos.push(url.slice(url.indexOf('/v1/'))); throw new TypeError('sem rede'); });
    for (const pedir of Object.values(PEDIDO_DO_RAPIDO)) await pedir('t').catch(() => undefined);
    expect(new Set(pedidos).size).toBe(Object.keys(RAPIDOS).length);
    expect(pedidos.filter((c) => !guardavel(c))).toEqual([]);
  });
});
