import type { Batida } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { formaNoViolao, lerAcorde } from '../musicas/acorde';
import { golpeDoPasso, SOL_NO_VIOLAO, toquesDaBatida } from './batida-no-braco';

const batida: Batida = { id: 'x', nome: 'X', quando: '', instrumentos: ['violao'], compasso: '4/4', bpmDe: 50, bpmAte: 100, tempos: 4,
  golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 1, sentido: 'baixo' }, { tempo: 1.5, sentido: 'cima' }] };

it('o acorde na tela é o mesmo que soa', () => {
  expect(formaNoViolao(lerAcorde('G')!)).toEqual(SOL_NO_VIOLAO.forma);
  expect(toquesDaBatida(batida)[0]).toEqual({ notas: SOL_NO_VIOLAO.notas, sentido: 'baixo' });
});

it('subindo, só as três cordas finas, da mais fina para a mais grossa', () => {
  expect(toquesDaBatida(batida)[2]).toEqual({ notas: [67, 59, 55], sentido: 'cima' });
});

it('acha o golpe que soa em cada passo, também no segundo compasso', () => {
  expect(golpeDoPasso(batida, 0, 0)).toBe(0);
  expect(golpeDoPasso(batida, 0, 1)).toBe(0);
  expect(golpeDoPasso(batida, 0, 3)).toBe(2);
  const longa = { ...batida, tempos: 8, golpes: [...batida.golpes, { tempo: 4, sentido: 'baixo' as const }] };
  expect(golpeDoPasso(longa, 1, 0)).toBe(3);
});

it('antes do primeiro golpe, nenhum', () => {
  expect(golpeDoPasso({ ...batida, golpes: [{ tempo: 1 }] }, 0, 0)).toBeNull();
});
