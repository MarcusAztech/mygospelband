import { describe, expect, it } from 'vitest';
import { conviteDaRevisao, resultadoDaRevisao } from './revisao-rapida';

const itens = [{ aulaId: 'baixo-1-1', titulo: 'Afinar o baixo' }, { aulaId: 'baixo-1-2', titulo: 'Dois dedos' }, { aulaId: 'baixo-1-3', titulo: 'No tempo' }];

describe('revisão rápida', () => {
  it('o convite diz quantas aulas e quanto tempo', () => {
    expect(conviteDaRevisao({ itens: itens as never, minutos: 7 })).toBe('3 aulas de baixo já passaram do dia de rever. Um exercício de cada, uns 7 min.');
    expect(conviteDaRevisao({ itens: [], minutos: 0 })).toBeNull();
  });

  it('no fim, separa o que ficou do que volta amanhã', () => {
    expect(resultadoDaRevisao(itens, [90, 70, 40])).toEqual({ frase: '2 de 3 continuam na mão. A outra volta amanhã.', voltam: [itens[2]] });
    expect(resultadoDaRevisao(itens, [90, 60, null])).toEqual({ frase: '1 de 3 continua na mão. As outras voltam amanhã.', voltam: [itens[1], itens[2]] });
    expect(resultadoDaRevisao(itens, [90, 80, 70])).toEqual({ frase: 'Todas continuam na mão. Cada uma volta daqui a alguns dias.', voltam: [] });
    expect(resultadoDaRevisao(itens, [0, 10, 20])).toEqual({ frase: 'Escaparam da mão, e é para isso que serve rever. Todas voltam amanhã.', voltam: itens });
  });
});
