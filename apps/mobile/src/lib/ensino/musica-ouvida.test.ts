import { describe, expect, it } from 'vitest';
import { lerPartes } from './bateria-na-musica';
import { acordesOuvidos, enderecoDaOuvida, type MusicaOuvida, partesOuvidas } from './musica-ouvida';

/** Uma linha por parte: "Verso: G | D Em | %". */
const ouvida = (linhas: string[], outros: Partial<MusicaOuvida> = {}): MusicaOuvida => {
  const compassos: MusicaOuvida['compassos'][number][] = [];
  const partes = linhas.map((linha) => {
    const [nome, corpo] = linha.split(': ');
    const daParte = corpo!.split(' | ').map((c) => ({ acordes: c === '%' ? [] : c.split(' ').map((n) => ({ nome: n })) }));
    const compasso = compassos.length;
    compassos.push(...daParte);
    return { nome: nome!, compasso, compassos: daParte.length };
  });
  return { bpm: 71.6, tempos: 4, compassos, partes, ...outros };
};
const seguidos = (n: number) => Array.from({ length: n }, (_, i) => (i % 5 ? 'C' : 'G')).join(' | ');

describe('a música inteira para tocar com a banda', () => {
  it('cada parte na ordem em que foi ouvida, com o acorde de cada compasso', () => {
    expect(partesOuvidas(ouvida(['Introdução: G | D', 'Refrão: C | G D', 'Introdução: G | D'])).map((p) => [p.nome, p.compassos, p.acordes]))
      .toEqual([['Introdução', 2, ['G', 'D']], ['Refrão', 2, ['C', 'G_D']], ['Introdução', 2, ['G', 'D']]]);
  });
  it('compasso sem acorde segue com o de antes, e no começo com o primeiro que vier', () => {
    expect(partesOuvidas(ouvida(['Verso: % | G | % | D']))[0]!.acordes).toEqual(['G', 'G', 'G', 'D']);
  });
  it('acorde que o app não sabe tocar fica de fora, e parte sem nenhum também', () => {
    expect(partesOuvidas(ouvida(['Verso: G xx | D', 'Solo: xx | %'])).map((p) => p.acordes)).toEqual([['G', 'D']]);
  });
  it('parte maior do que a tela aceita vira duas, sem perder compasso', () => {
    expect(partesOuvidas(ouvida([`Verso: ${seguidos(40)}`])).map((p) => p.compassos)).toEqual([32, 8]);
  });
  it('o endereço volta igual, com o andamento inteiro', () => {
    const m = ouvida(['Verso: G | D Em', 'Refrão: C | C']);
    const { partes, bpm, compasso } = enderecoDaOuvida(m)!;
    expect(lerPartes(partes)).toEqual(partesOuvidas(m));
    expect([bpm, compasso]).toEqual(['72', '4/4']);
  });
  it('em compasso que a banda não toca, nada', () => {
    expect(enderecoDaOuvida(ouvida(['Verso: G'], { tempos: 5 }))).toBeNull();
    expect(enderecoDaOuvida(ouvida(['Verso: G'], { tempos: 3 }))!.compasso).toBe('3/4');
    expect(enderecoDaOuvida(ouvida([]))).toBeNull();
  });
});

describe('os acordes de cada parte para a ferramenta do instrumento', () => {
  it('a volta que se repete aparece uma vez só', () => {
    expect(acordesOuvidos(ouvida(['Verso: G | D | Em | C | G | D | Em | C']))).toEqual([{ partes: ['Verso'], acordes: ['G', 'D', 'Em', 'C'] }]);
  });
  it('partes com os mesmos acordes ficam juntas, sem repetir o nome', () => {
    expect(acordesOuvidos(ouvida(['Verso: G | D', 'Refrão: C | D', 'Verso: G | D', 'Final: G | D']))).toEqual([{ partes: ['Verso', 'Final'], acordes: ['G', 'D'] }, { partes: ['Refrão'], acordes: ['C', 'D'] }]);
  });
  it('o mesmo nome com outros acordes ganha número', () => {
    expect(acordesOuvidos(ouvida(['Verso: G | D', 'Verso: G | Em', 'Verso: G | D'])).map((p) => p.partes)).toEqual([['Verso'], ['Verso 2']]);
  });
  it('a que passa do que a ferramenta aceita vai em pedaços', () => {
    expect(acordesOuvidos(ouvida([`Ponte: ${seguidos(24)}`])).map((p) => [p.partes[0], p.acordes.length])).toEqual([['Ponte, compassos 1 a 16', 16], ['Ponte, compassos 17 a 24', 8]]);
  });
});

it('a levada que o app ouviu em cada parte vai junto, menos a dividida em três', () => {
  const musica = ouvida(['Verso: G | D', 'Refrão: C | D']);
  const l = { batida: { compasso: '4/4' as const, golpes: [{ tempo: 0, peca: 'bumbo' as const }, { tempo: 2.25, peca: 'caixa' as const }] } };
  const partes = lerPartes(enderecoDaOuvida(musica, [l, { batida: { ...l.batida, compasso: '6/8' as const } }])!.partes);
  expect(partes.map((p) => p.levada)).toEqual(['1000000002000000', undefined]);
});
