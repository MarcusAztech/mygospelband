import { describe, expect, it } from 'vitest';
import { compassoDoRoteiro, escreverPartes, jeitoDaParte, lerPartes, novaParte, PARTES_COMUNS, partesDaMusica, sonsDoRoteiro, totalDeCompassos, viradaEscolhida } from './bateria-na-musica';
import { VIRADAS } from './viradas';

const verso = novaParte('Verso', 2), refrao = novaParte('Refrão', 4);
const pecas = (g: { tempo: number; peca: string }[], tempo: number) => g.filter((x) => Math.abs(x.tempo - tempo) < 0.01).map((x) => x.peca).sort();

describe('a levada de cada parte', () => {
  it('o nome já diz o quanto encher: estrofe calma, refrão cheio', () => {
    expect(['Verso 1', 'Estrofe', 'Ponte', 'Refrão', 'Coro final', 'Pré-refrão', 'Introdução', 'Solo'].map(jeitoDaParte)).toEqual(['calma', 'calma', 'calma', 'cheia', 'cheia', 'comum', 'comum', 'comum']);
  });
});

describe('a virada que leva à próxima', () => {
  it('crescendo ela é média, e a maior fica para o último refrão; na última parte não há virada', () => {
    const musica = [verso, refrao, verso, refrao];
    expect(viradaEscolhida(musica, 0, '4/4', 70)?.tamanho).toBe('media');
    expect(viradaEscolhida([novaParte('Introdução', 4), novaParte('Introdução', 4)], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida(musica, 2, '4/4', 70)?.tamanho).toBe('inteira');
    expect(viradaEscolhida([refrao, verso], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida([verso, refrao], 1, '4/4', 70)).toBeNull();
  });
  it('a pessoa pode pedir outro tamanho ou nenhuma', () => {
    expect(viradaEscolhida([{ ...verso, virada: 'curta' }, refrao], 0, '4/4', 70)?.tamanho).toBe('curta');
    expect(viradaEscolhida([{ ...verso, virada: 'sem' }, refrao], 0, '4/4', 70)).toBeNull();
  });
  it('sempre serve no andamento e no compasso, e soa: parar não é a sugestão', () => {
    for (const c of ['4/4', '3/4', '6/8'] as const) for (const bpm of [40, 65, 100, 160]) for (const virada of ['curta', 'media', 'inteira'] as const) {
      const v = viradaEscolhida([{ ...verso, virada }, refrao], 0, c, bpm);
      if (!v) { expect(VIRADAS.some((x) => x.compasso === c && x.tamanho === virada && x.golpes.length && x.bpmDe <= bpm && x.bpmAte >= bpm)).toBe(false); continue; }
      expect(v.golpes.length).toBeGreaterThan(0);
      expect([v.compasso, v.bpmDe <= bpm, v.bpmAte >= bpm]).toEqual([c, true, true]);
    }
  });
});

describe('o roteiro, compasso a compasso', () => {
  const partes = [verso, refrao];
  it('diz a parte, quanto falta e volta ao começo no fim', () => {
    expect(totalDeCompassos(partes)).toBe(6);
    expect(compassoDoRoteiro(partes, 0, '4/4', 70)).toMatchObject({ parte: 0, noCompasso: 0, faltam: 2, naVirada: false });
    expect(compassoDoRoteiro(partes, 1, '4/4', 70)).toMatchObject({ parte: 0, faltam: 1, naVirada: true });
    expect(compassoDoRoteiro(partes, 2, '4/4', 70)).toMatchObject({ parte: 1, noCompasso: 0, faltam: 4 });
    expect(compassoDoRoteiro(partes, 6, '4/4', 70)).toMatchObject({ parte: 0, noCompasso: 0 });
  });
  it('parte nova começa com o prato; o compasso seguinte volta à levada', () => {
    expect(pecas(compassoDoRoteiro([verso, verso], 2, '4/4', 70).golpes, 0)).toEqual(['bumbo', 'prato']);
    expect(pecas(compassoDoRoteiro([novaParte('Verso', 4)], 1, '4/4', 70).golpes, 0)).toEqual(['bumbo', 'chimbal']);
  });
  it('a virada curta deixa a levada andar até ela', () => {
    const c = compassoDoRoteiro([{ ...verso, jeito: 'comum', virada: 'curta' }, refrao], 1, '4/4', 70).golpes;
    expect([pecas(c, 1), pecas(c, 3), pecas(c, 3.5)]).toEqual([['caixa', 'chimbal'], ['caixa'], ['caixa']]);
  });
});

describe('som', () => {
  it('a pessoa na bateria ouve o baixo, os acordes e a marca do tempo, sem bumbo nem caixa', () => {
    const quais = (app: boolean) => new Set(sonsDoRoteiro([verso, refrao], 2, '4/4', 70, app).map((s) => ('peca' in s ? s.peca : 'nota')));
    expect(quais(true)).toEqual(new Set(['nota', 'prato', 'bumbo', 'caixa']));
    expect(quais(false)).toEqual(new Set(['nota', 'chimbal']));
  });
});

describe('guardar e receber da música', () => {
  it('vai e volta pelo endereço, sem aceitar o que não entende', () => {
    expect(lerPartes(escreverPartes(PARTES_COMUNS))).toEqual(PARTES_COMUNS);
    expect(lerPartes('Verso~8~calma~auto~G D')).toEqual([{ nome: 'Verso', compassos: 8, jeito: 'calma', virada: 'auto', acordes: ['G', 'D'] }]);
    expect(lerPartes('Verso~999~nada~x~zz|~~~~|Refrão~4')).toEqual([{ ...novaParte('Verso', 32), jeito: 'calma' }, novaParte('Refrão', 4)]);
    expect([lerPartes(''), lerPartes(undefined)]).toEqual([[], []]);
  });
  it('a música do culto traz as partes na ordem, com um acorde por compasso', () => {
    const base = { id: 'm', tipo: 'musica' as const, instrucao: '', bpm: 72, tempos: 32, golpes: [] };
    const partes = [{ nome: 'Verso (1 de 2)', tempo: 0, compassos: 4, acordes: ['G', 'D'] }, { nome: 'Refrão', tempo: 16, compassos: 4 }];
    expect(partesDaMusica({ ...base, compasso: '4/4', partes })).toEqual([{ ...novaParte('Verso', 4), acordes: ['G', 'G', 'D', 'D'] }, novaParte('Refrão', 4)]);
    // O 12/8 vira dois compassos de 6/8.
    expect(partesDaMusica({ ...base, compasso: '12/8', partes }).map((p) => p.compassos)).toEqual([8, 8]);
    expect(partesDaMusica({ ...base, compasso: '5/4', partes })).toEqual([]);
  });
});
