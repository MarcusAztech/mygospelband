import type { ParteMapa, Repertorio, VersaoMusica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { arranjoOuNulo, arranjosUsados, mudarItem, mudarTomNaParte, porNoFim, versaoComOArranjo } from './arranjo';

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

it('mostra os arranjos já usados com a versão, o mais novo primeiro e sem repetir', () => {
  const a = (vezes: number): ParteMapa[] => [{ parte: 'Refrão', vezes }];
  const rep = (nome: string, data: string | null, arranjo: ParteMapa[] | undefined, versao = 'v') =>
    ({ id: nome, nome, cultoId: data && nome, cultoData: data, itens: [{ musicaId: 'm', titulo: 'M', tom: null, ordem: 1, versao: { id: versao }, ...(arranjo ? { arranjo } : {}) }] }) as unknown as Repertorio;
  const lista = [rep('Ceia', null, a(5)), rep('c1', '2026-12-01', a(2)), rep('c2', '2026-12-20', a(3)), rep('c3', '2026-12-10', a(2)), rep('c4', '2026-12-22', undefined), rep('c5', '2026-12-21', a(9), 'outra')];
  expect(arranjosUsados(lista, 'v', VERSAO).map((u) => [u.arranjo[0]!.vezes, u.data ?? u.nome])).toEqual([[3, '2026-12-20'], [2, '2026-12-10'], [5, 'Ceia']]);
  expect(arranjosUsados(lista, 'v', a(3), 1).map((u) => u.data)).toEqual(['2026-12-10']);
});

it('guarda a ordem na versão sem mudar o resto do cadastro', () => {
  const v = { id: 'v', nome: 'Ao vivo', interprete: 'Banda', tom: 'G', bpm: 72, compasso: '4/4', duracaoSegundos: 300, links: [{ servico: 'youtube', url: 'https://youtu.be/abc' }], mapa: VERSAO, observacoes: 'Leve', principal: true, daIgreja: true } as VersaoMusica;
  const nova: ParteMapa[] = [{ parte: 'Refrão', vezes: 3 }, VERSAO[0]!];
  expect(versaoComOArranjo(v, nova)).toMatchObject({ nome: 'Ao vivo', interprete: 'Banda', tom: 'G', bpm: 72, compasso: '4/4', duracaoSegundos: 300, links: ['https://youtu.be/abc'], observacoes: 'Leve', principal: true, mapa: nova });
});

it('a mudança de tom é do culto: conta como arranjo e não vai para a versão', () => {
  const sobe = mudarTomNaParte(VERSAO, 1, 2);
  expect(sobe[1]).toMatchObject({ parte: 'Refrão', mudaTom: 2 });
  expect(arranjoOuNulo(sobe, VERSAO)).toBe(sobe);
  expect(arranjoOuNulo(mudarTomNaParte(sobe, 1, 0), VERSAO)).toBeNull();
  const v = { nome: 'Ao vivo', bpm: null, links: [], mapa: VERSAO, principal: true } as unknown as VersaoMusica;
  expect(versaoComOArranjo(v, sobe).mapa!.some((p) => 'mudaTom' in p)).toBe(false);
});
