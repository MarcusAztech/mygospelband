import type { ParteMapa } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { arranjoOuNulo, mudarItem, porNoFim } from './arranjo';

const VERSAO: ParteMapa[] = [{ parte: 'Verso', vezes: 1, compassos: 8, noVideo: 12 }, { parte: 'Refrão', vezes: 2, compassos: 8, tocam: ['voz'], noVideo: 40 }];

it('a parte repetida leva os compassos e quem toca, mas não o momento do vídeo', () => {
  expect(porNoFim(VERSAO, 'Refrão', VERSAO).at(-1)).toEqual({ parte: 'Refrão', vezes: 1, compassos: 8, tocam: ['voz'] });
  expect(porNoFim([], 'Ponte', VERSAO)).toEqual([{ parte: 'Ponte', vezes: 1 }]);
  const cheio = Array.from({ length: 40 }, () => VERSAO[0]!);
  expect(porNoFim(cheio, 'Verso', VERSAO)).toBe(cheio);
});

it('igual ao da versão ou vazio não conta como arranjo próprio', () => {
  expect(arranjoOuNulo([], VERSAO)).toBeNull();
  expect(arranjoOuNulo([{ compassos: 8, vezes: 1, parte: 'Verso' }, VERSAO[1]!], VERSAO)).toBeNull();
  expect(arranjoOuNulo([VERSAO[0]!, { ...VERSAO[1]!, vezes: 3 }], VERSAO)).toHaveLength(2);
});

it('trocar a versão tira o arranjo; mudar o tom não', () => {
  const item = { versaoId: 'a' as string | null, arranjo: VERSAO as ParteMapa[] | null, tom: 'G' };
  expect(mudarItem(item, { tom: 'A' })).toEqual({ ...item, tom: 'A' });
  expect(mudarItem(item, { versaoId: 'b', tom: 'A' })).toEqual({ versaoId: 'b', arranjo: null, tom: 'A' });
  expect(mudarItem(item, { versaoId: 'a', tom: 'D' }).arranjo).toBe(VERSAO);
});
