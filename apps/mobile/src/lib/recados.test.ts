import type { Recado } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { quandoFoi, recadosDoHoje } from './recados';

const agora = new Date(2026, 11, 22, 20, 0);
const r = (id: string, criadoEm: Date, fixado = false): Recado =>
  ({ id, texto: id, fixado, criadoEm: criadoEm.toISOString(), autor: null });

describe('recados', () => {
  it('no Hoje: fixados e os da semana, até dois', () => {
    const itens = [r('fixo', new Date(2026, 9, 1), true), r('novo', new Date(2026, 11, 21)), r('outro', new Date(2026, 11, 20))];
    expect(recadosDoHoje(itens, agora).map((x) => x.id)).toEqual(['fixo', 'novo']);
    expect(recadosDoHoje([r('velho', new Date(2026, 11, 1))], agora)).toEqual([]);
  });

  it('quando foi', () => {
    expect(quandoFoi(new Date(2026, 11, 22, 19, 30).toISOString(), agora)).toBe('agora há pouco');
    expect(quandoFoi(new Date(2026, 11, 22, 9, 0).toISOString(), agora)).toBe('há 11 h');
    expect(quandoFoi(new Date(2026, 11, 21, 23, 0).toISOString(), agora)).toBe('ontem');
    expect(quandoFoi(new Date(2026, 11, 18, 10, 0).toISOString(), agora)).toBe('há 4 dias');
    expect(quandoFoi(new Date(2026, 11, 2, 10, 0).toISOString(), agora)).toBe('02/12');
  });
});
