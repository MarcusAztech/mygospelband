import type { Musica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { cifrasParaAdiantar } from './adiantar-cifras';

const m = (id: string, vezesRecentes: number, mais: object = {}) =>
  ({ id, camada: 'igreja', versoes: [{ id: `v${id}`, principal: true, daIgreja: true }], uso: { ultimaVez: null, vezesRecentes }, ...mais }) as unknown as Musica;

it('leva as mais tocadas da igreja primeiro, até o limite', () => {
  expect(cifrasParaAdiantar([m('a', 1), m('b', 5), m('c', 3)], 2)).toEqual([{ musicaId: 'b', versaoId: 'vb' }, { musicaId: 'c', versaoId: 'vc' }]);
});

it('deixa de fora a guardada, a sem versão e a que só está no catálogo público', () => {
  expect(cifrasParaAdiantar([
    m('a', 9, { situacao: 'guardada' }), m('b', 8, { versoes: [] }),
    m('c', 7, { camada: 'nossa', versoes: [{ id: 'vc', principal: true, daIgreja: false }] }), m('d', 1, { situacao: 'aprendendo' }),
  ])).toEqual([{ musicaId: 'd', versaoId: 'vd' }]);
});
