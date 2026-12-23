import { describe, expect, it } from 'vitest';
import type { Avaliado } from './confianca';
import { nomeDoTreino, ondeParou, paraGuardar } from './onde-parou';

const AGORA = Date.parse('2026-12-23T12:00:00Z');
const nota = (tipo: Avaliado['tipo'], n: number): Avaliado => ({ tipo, nota: n, entrada: 'tela', confianca: 'alta', contestada: null });
const exercicios = [{ tipo: 'cordas' }, { tipo: 'batida' }, { tipo: 'cifras' }] as const;
const feito = { de: 'baixo-1-2', etapa: 2, notas: [nota('cordas', 90), nota('batida', 40)], aparelho: 'tela' };
const guardado = paraGuardar(feito, AGORA);

describe('onde parou', () => {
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

  it('o treino da música só continua no mesmo culto, instrumento, tom, andamento e batida', () => {
    const treino = { instrumento: 'baixo', tom: 'G', bpm: 72, compasso: '4/4', batida: null } as const;
    const nome = nomeDoTreino('c1', 'm1', treino);
    expect(nomeDoTreino('c1', 'm1', { ...treino })).toBe(nome);
    for (const outro of [nomeDoTreino('c2', 'm1', treino), nomeDoTreino('c1', 'm2', treino), nomeDoTreino('c1', 'm1', { ...treino, tom: 'A' }), nomeDoTreino('c1', 'm1', { ...treino, bpm: 80 }), nomeDoTreino('c1', 'm1', { ...treino, instrumento: 'violao' }), nomeDoTreino('c1', 'm1', { ...treino, batida: { id: 'balada', nome: 'Balada' } })]) {
      expect(outro).not.toBe(nome);
    }
  });

  it('sem nada guardado, ou com algo estragado, começa do início', () => {
    for (const ruim of [null, '', '{', 'null', '{"de":"baixo-1-2"}', JSON.stringify({ ...JSON.parse(guardado), notas: [null, 3] }), JSON.stringify({ ...JSON.parse(guardado), etapa: 1 })]) {
      expect(ondeParou(ruim, 'baixo-1-2', exercicios, AGORA)).toBeNull();
    }
  });
});
