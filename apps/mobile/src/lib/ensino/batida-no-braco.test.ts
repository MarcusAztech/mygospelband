import type { Batida } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { quadrosDaAula } from './aula-no-instrumento';
import { notasDasCasas, sonsDoExemplo } from './batidas';
import { formaNoViolao, lerAcorde } from '../musicas/acorde';
import { compassosDe, golpeDoPasso, notaDoBaixo, toquesDaBatida, acordeDepois } from './batida-no-braco';

const SOL = [43, 47, 50, 55, 59, 67];
const batida: Batida = { id: 'x', nome: 'X', quando: '', instrumentos: ['violao'], compasso: '4/4', bpmDe: 50, bpmAte: 100, tempos: 4,
  golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 1, sentido: 'baixo' }, { tempo: 1.5, sentido: 'cima' }] };

it('o acorde na tela é o mesmo que soa', () => {
  const { acorde, notas, sentido } = toquesDaBatida(batida)[0]!;
  expect(acorde.casas).toEqual(formaNoViolao(lerAcorde('G')!));
  expect(notasDasCasas(acorde)).toEqual(SOL);
  expect({ notas, sentido }).toEqual({ notas: SOL, sentido: 'baixo' });
});

it('subindo, só as três cordas finas, da mais fina para a mais grossa', () => {
  expect(toquesDaBatida(batida)[2]).toMatchObject({ notas: [67, 59, 55], sentido: 'cima' });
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

const soDescendo = { id: 'a', tipo: 'batida' as const, instrucao: '', bpm: 60, tempos: 4, golpes: [{ tempo: 0, sentido: 'baixo' as const }, { tempo: 2, sentido: 'baixo' as const }] };
const notasDe = (sons: ReturnType<typeof sonsDoExemplo>) => sons.flatMap((s) => ('nota' in s && s.em < 0.5 ? [s.nota] : []));

it('na aula de violão, a batida só para baixo soa como acorde; no baixo, como uma nota', () => {
  expect(notasDe(sonsDoExemplo(soDescendo, 'violao'))).toEqual(SOL);
  expect(notasDe(sonsDoExemplo(soDescendo, 'baixo'))).toEqual([43]);
  expect(notasDe(quadrosDaAula([soDescendo], 'violao')[0]!.sons)).toEqual(SOL);
});

it('serve também ao exercício da aula, que diz os compassos pelos tempos', () => {
  expect(compassosDe({ tempos: 8, golpes: [] })).toBe(2);
  expect(compassosDe({ tempos: 4, compasso: '6/8', golpes: [{ tempo: 0 }] })).toBe(2);
});

const E5 = { nome: 'E5', casas: [0, 2, 2, null, null, null] }, C = { nome: 'C', casas: [null, 3, 2, 0, 1, 0] };
const comTroca = { ...soDescendo, tempos: 8, golpes: [0, 2, 3.5, 6].map((tempo) => ({ tempo, sentido: tempo === 3.5 ? 'cima' as const : 'baixo' as const })), acordes: [{ tempo: 0, ...E5 }, { tempo: 3.5, ...C }] };

it('com o acorde da aula, é ele que aparece e que soa, e a troca cai no golpe certo', () => {
  const t = toquesDaBatida(comTroca);
  expect(t.map((x) => x.acorde.nome)).toEqual(['E5', 'E5', 'C', 'C']);
  expect(t[0]!.notas).toEqual([40, 47, 52]);
  // Subindo, as três finas do acorde novo.
  expect(t[2]!.notas).toEqual([64, 60, 55]);
  const sons = sonsDoExemplo(comTroca, 'violao');
  const em = (de: number, ate: number) => sons.flatMap((s) => ('nota' in s && s.em >= de && s.em < ate ? [s.nota] : []));
  expect(em(0, 1)).toEqual([40, 47, 52]);
  expect(em(3.4, 4)).toEqual([64, 60, 55]);
});

it('o segundo compasso, sozinho, continua com o acorde que já vinha', () => {
  const quadros = quadrosDaAula([comTroca], 'violao');
  expect(quadros).toHaveLength(2);
  expect(notasDe([{ ...quadros[1]!.sons.find((s) => 'nota' in s)!, em: 0 }])).toEqual([48]);
});

it('compassos de mesmo ritmo e acordes diferentes aparecem um por um, com o nome', () => {
  const quatro = { ...soDescendo, tempos: 8, golpes: [0, 2, 4, 6].map((tempo) => ({ tempo, sentido: 'baixo' as const })), acordes: [{ tempo: 0, ...E5 }, { tempo: 4, ...C }] };
  expect(quadrosDaAula([quatro], 'violao').map((q) => q.rotulo)).toEqual(['A batida em E5', 'A batida em C, compasso 2']);
});

it('no contrabaixo, a nota da aula no lugar dela', () => {
  const naCordaMi = { ...soDescendo, acordes: [{ tempo: 0, nome: 'Mi', casas: [0, null, null, null] }] };
  expect(notaDoBaixo(naCordaMi, 0)).toEqual({ nome: 'Mi', lugar: { corda: 4, casa: 0 } });
  // Uma oitava acima: o alto-falante do celular não toca o Mi grave.
  expect(notasDe(sonsDoExemplo(naCordaMi, 'baixo'))).toEqual([40]);
});

it('na guitarra soa o acorde da aula; sem ele, uma nota por golpe, e nunca o acorde aberto', () => {
  expect(notasDe(sonsDoExemplo({ ...soDescendo, acordes: [{ tempo: 0, ...E5 }] }, 'guitarra'))).toEqual([40, 47, 52]);
  expect(notasDe(sonsDoExemplo(soDescendo, 'guitarra'))).toEqual([43]);
});

it('avisa o próximo acorde, e o último prepara a volta; com um só, não há o que avisar', () => {
  const casas = [null, null, null, null, null, 0];
  const de = (...nomes: string[]) => nomes.map((nome, i) => ({ tempo: i * 4, nome, casas }));
  expect([0, 3.5, 4, 12].map((t) => acordeDepois(de('Em', 'C', 'C', 'D'), t))).toEqual(['C', 'C', 'D', 'Em']);
  expect(acordeDepois(de('Am', 'Am'), 0)).toBeNull();
  expect(acordeDepois(undefined, 0)).toBeNull();
});
