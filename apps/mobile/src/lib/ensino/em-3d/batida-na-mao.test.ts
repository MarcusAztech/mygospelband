import { expect, it } from 'vitest';
import { batidaDaVez, dizerBatida } from './batida-na-mao';

const G = [3, 2, 0, 0, 0, 3];
const notas = [43, 47, 50, 55, 59, 67];
const baixo = { notas, sentido: 'baixo' as const }, cima = { notas: [67, 59, 55], sentido: 'cima' as const };

it('diz o golpe de agora e já aponta o próximo, dando a volta no compasso', () => {
  expect(batidaDaVez(G, notas, [baixo, cima], 0)).toEqual({ jeito: 'batida', vez: { sentido: 'baixo', cordas: [6, 1] }, proxima: { sentido: 'cima', cordas: [3, 1] } });
  expect(batidaDaVez(G, notas, [baixo, cima], 1)).toMatchObject({ vez: { sentido: 'cima' }, proxima: { sentido: 'baixo' } });
});

it('parada, a mão espera o primeiro golpe', () => {
  expect(batidaDaVez(G, notas, [baixo, cima], null)).toMatchObject({ vez: null, proxima: { sentido: 'baixo', cordas: [6, 1] } });
});

it('sem sentido marcado, a palheta desce; numa nota só, passa só por aquela corda', () => {
  // Power chord nas cordas grossas e uma nota dele.
  const forma = [3, 5, 5, null, null, null], dele = [43, 50, 55];
  expect(batidaDaVez(forma, dele, [{ notas: dele }, { notas: [50] }], 1)).toEqual({ jeito: 'batida', vez: { sentido: 'baixo', cordas: [5, 5] }, proxima: { sentido: 'baixo', cordas: [6, 4] } });
  expect(batidaDaVez(forma, dele, [], null)).toBeNull();
});

it('diz em voz alta para onde vai a palheta, sem mudar a cada golpe', () => {
  expect(dizerBatida([6, 1])).toBe('Na mão que toca: a palheta, da 6ª à 1ª corda.');
});
