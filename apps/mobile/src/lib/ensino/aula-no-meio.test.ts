import { describe, expect, it } from 'vitest';
import type { Avaliado } from './confianca';
import { ondeParou, paraGuardar } from './aula-no-meio';

const AGORA = Date.parse('2026-12-23T12:00:00Z');
const nota = (tipo: Avaliado['tipo'], n: number): Avaliado => ({ tipo, nota: n, entrada: 'tela', confianca: 'alta', contestada: null });
const exercicios = [{ tipo: 'cordas' }, { tipo: 'batida' }, { tipo: 'cifras' }] as const;
const feito = { aulaId: 'baixo-1-2', etapa: 2, notas: [nota('cordas', 90), nota('batida', 40)], aparelho: 'tela' };
const guardado = paraGuardar(feito, AGORA);

describe('aula no meio', () => {
  it('volta para o exercício em que a pessoa parou, com as notas de antes', () => {
    expect(ondeParou(guardado, 'baixo-1-2', exercicios, AGORA + 3_600_000)).toEqual({ etapa: 2, notas: feito.notas, aparelho: 'tela' });
  });

  it('não vale para outra aula, nem depois de um dia', () => {
    expect(ondeParou(guardado, 'baixo-1-3', exercicios, AGORA)).toBeNull();
    expect(ondeParou(guardado, 'baixo-1-2', exercicios, AGORA + 24 * 3_600_000)).toBeNull();
  });

  it('se a aula mudou, começa do início', () => {
    expect(ondeParou(guardado, 'baixo-1-2', [{ tipo: 'cordas' }, { tipo: 'cifras' }, { tipo: 'cifras' }], AGORA)).toBeNull();
    expect(ondeParou(guardado, 'baixo-1-2', exercicios.slice(0, 2), AGORA)).toBeNull();
  });

  it('sem nada guardado, ou com algo estragado, começa do início', () => {
    for (const ruim of [null, '', '{', 'null', '{"aulaId":"baixo-1-2"}', JSON.stringify({ ...JSON.parse(guardado), notas: [null, 3] }), JSON.stringify({ ...JSON.parse(guardado), etapa: 1 })]) {
      expect(ondeParou(ruim, 'baixo-1-2', exercicios, AGORA)).toBeNull();
    }
  });
});
