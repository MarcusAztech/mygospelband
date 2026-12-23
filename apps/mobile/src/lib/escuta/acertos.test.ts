import type { Analise } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { acertar, comAcertos, desfazer, iguaisA, temAcerto } from './acertos';

/** Um compasso de 4 segundos para cada texto, de quatro tempos. */
function ouvida(...textos: string[]): Analise {
  const compassos = textos.map((t, i) => {
    const nomes = t.split(' ').filter(Boolean);
    return { em: i * 4, ate: i * 4 + 4, acordes: nomes.map((nome, k) => ({ nome, tempo: (k * 4) / nomes.length })) };
  });
  const acordes = compassos.flatMap((c) => c.acordes.map((x, k) => ({ nome: x.nome, em: c.em + x.tempo, ate: c.em + (c.acordes[k + 1]?.tempo ?? 4), raiz: 0, menor: false })));
  return { tom: 'G', bpm: 60, tempos: 4, duracao: textos.length * 4, acordes, compassos, partes: [], solos: null, baixo: null, voz: null } as Analise;
}
const textos = (a: Analise) => a.compassos.map((c) => c.acordes.map((x) => x.nome).join(' '));
const linha = (a: Analise) => a.acordes.map((x) => `${x.nome} ${x.em}-${x.ate}`);

describe('os acordes que a pessoa corrigiu', () => {
  it('troca o acorde do compasso e o da hora, sem mexer nos vizinhos nem na escuta de antes', () => {
    const a = ouvida('G', 'D', 'C');
    const b = comAcertos(a, acertar([], a.compassos, 4, [1], ['Em']));
    expect(textos(b)).toEqual(['G', 'Em', 'C']);
    expect(linha(b)).toEqual(['G 0-4', 'Em 4-8', 'C 8-12']);
    expect(b.acordes[1]).toMatchObject({ raiz: 4, menor: true });
    expect(textos(a)).toEqual(['G', 'D', 'C']);
  });
  it('dois acordes dividem o compasso, e o que emenda no vizinho vira um só', () => {
    const a = ouvida('G', 'D', 'C');
    const b = comAcertos(a, acertar([], a.compassos, 4, [1], ['G', 'D/F#']));
    expect(b.compassos[1]!.acordes).toEqual([{ nome: 'G', tempo: 0 }, { nome: 'D/F#', tempo: 2 }]);
    expect(linha(b)).toEqual(['G 0-6', 'D/F# 6-8', 'C 8-12']);
  });
  it('corta o acorde que segurava por cima do compasso', () => {
    const a = { ...ouvida('G', 'G', 'G'), acordes: [{ nome: 'G', em: 0, ate: 12, raiz: 7, menor: false }] };
    expect(linha(comAcertos(a, acertar([], a.compassos, 4, [1], ['C'])))).toEqual(['G 0-4', 'C 4-8', 'G 8-12']);
  });
  it('acha os compassos iguais e corrige todos de uma vez', () => {
    const a = ouvida('G', 'D', 'G', 'G D');
    expect(iguaisA(a.compassos, 0)).toEqual([0, 2]);
    expect(textos(comAcertos(a, acertar([], a.compassos, 4, [0, 2], ['Em'])))).toEqual(['Em', 'D', 'Em', 'G D']);
  });
  it('corrigir de novo troca, e desfazer volta ao que o app ouviu', () => {
    const a = ouvida('G', 'D');
    const um = acertar([], a.compassos, 4, [1], ['Em', 'C']);
    const dois = acertar(um, a.compassos, 4, [1], ['A']);
    expect(dois).toHaveLength(1);
    expect(temAcerto(dois, a.compassos[1]!)).toBe(true);
    expect(temAcerto(dois, a.compassos[0]!)).toBe(false);
    expect(comAcertos(a, desfazer(dois, a.compassos[1]!))).toBe(a);
  });
  it('continua no lugar quando a mesma gravação é contada com o dobro de compassos', () => {
    const a = ouvida('G', 'D', 'C');
    const acertos = acertar([], a.compassos, 4, [1], ['Em', 'A']);
    const dobro = ouvida('G', 'G', 'D', 'D', 'C', 'C');
    const naHora = { ...dobro, compassos: dobro.compassos.map((c) => ({ ...c, em: c.em / 2, ate: c.ate / 2 })), acordes: a.acordes };
    expect(textos(comAcertos(naHora, acertos))).toEqual(['G', 'G', 'Em', 'A', 'C', 'C']);
    expect(textos(comAcertos(naHora, acertar([], a.compassos, 4, [1], ['Em'])))).toEqual(['G', 'G', 'Em', 'Em', 'C', 'C']);
  });
});
