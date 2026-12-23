import type { Parte } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { acordesDeAgora, compassoDosTempos, instrumentosDaMusica, linhasDaParte, mapaDaEscuta, minutosQueFaltam, nomeNaMusica, quemTocaNaParte, renomear, ondeVoltar, temposDoCompasso, trechoEm } from './contas';

const parte = (nome: string, compasso: number, compassos: number, grupo = 0, tocam: Parte['tocam'] = null): Parte => ({ nome, grupo, em: compasso * 2, ate: (compasso + compassos) * 2, compasso, compassos, tocam });
const cheia = { voz: 1, bateria: 0.9, baixo: 0.9, outros: 0.8 };

describe('contas da escuta', () => {
  it('diz quem toca, contando só quem está na música', () => {
    const partes = [parte('Introdução', 0, 4, 0, { ...cheia, voz: 0, bateria: 0 }), parte('Verso', 4, 8, 1, { ...cheia, bateria: 0 })];
    const daMusica = instrumentosDaMusica(partes);
    expect(daMusica).toEqual(['voz', 'baixo', 'outros']);
    expect(quemTocaNaParte(partes[0]!, daMusica)).toBe('Sem voz');
    expect(quemTocaNaParte(partes[1]!, daMusica)).toBe('Todos tocam');
    expect(quemTocaNaParte({ tocam: { ...cheia, baixo: 0, outros: 0 } }, daMusica)).toBe('Só voz');
    expect(quemTocaNaParte({ tocam: null }, daMusica)).toBeNull();
  });

  it('acha o acorde da hora e o próximo diferente', () => {
    const a = { acordes: [['G', 1, 3], [null, 3, 4], ['G', 4, 5], ['C', 5, 8]].map(([nome, em, ate]) => ({ nome, em, ate, raiz: 0, menor: false })) as never };
    expect(acordesDeAgora(a, 0)).toEqual({ agora: '', depois: 'G' });
    expect(acordesDeAgora(a, 2)).toEqual({ agora: 'G', depois: 'C' });
    expect(acordesDeAgora(a, 3.5)).toEqual({ agora: '', depois: 'G' });
    expect(acordesDeAgora(a, 7)).toEqual({ agora: 'C', depois: '' });
    expect(trechoEm([{ em: 1 }, { em: 2 }], 0.5)).toBe(-1);
    expect(trechoEm([{ em: 1 }, { em: 2 }], 2)).toBe(1);
  });

  it('põe os compassos de quatro em quatro', () => {
    const compassos = Array.from({ length: 7 }, (_, i) => ({ em: i, ate: i + 1, acordes: i === 5 ? [] : [{ nome: 'G', tempo: 0 }, ...(i === 6 ? [{ nome: 'D', tempo: 2 }] : [])] }));
    const linhas = linhasDaParte({ compassos }, { compasso: 2, compassos: 5 });
    expect(linhas.map((l) => l.map((c) => c.texto))).toEqual([['G', 'G', 'G', '%'], ['G D']]);
  });

  it('monta o mapa da canção com os nomes que o app usa', () => {
    expect(mapaDaEscuta([parte('Introdução', 0, 4), parte('Verso', 4, 8), parte('Refrão', 12, 8), parte('Refrão', 20, 8), parte('Refrão', 28, 4), parte('Parte A', 32, 4)])).toEqual([
      { parte: 'Introdução', vezes: 1, compassos: 4 }, { parte: 'Verso', vezes: 1, compassos: 8 }, { parte: 'Refrão', vezes: 2, compassos: 8 },
      { parte: 'Refrão', vezes: 1, compassos: 4 }, { parte: 'Parte A', vezes: 1, compassos: 4 },
    ]);
  });

  it('muda o nome das partes iguais juntas', () => {
    const partes = [parte('Verso', 0, 8, 1), parte('Refrão', 8, 8, 2), parte('Verso', 16, 8, 1), parte('Ponte', 24, 8, 1)];
    expect(renomear(partes, 0, 'Estrofe').map((p) => p.nome)).toEqual(['Estrofe', 'Refrão', 'Estrofe', 'Ponte']);
  });

  it('converte o compasso só quando a conta é a mesma', () => {
    expect(['4/4', '3/4', '6/8', null].map((c) => temposDoCompasso(c as never))).toEqual([4, 3, null, null]);
    expect([4, 3, 5].map(compassoDosTempos)).toEqual(['4/4', '3/4', null]);
  });

  it('só diz quanto falta depois de andar um pouco', () => {
    expect(minutosQueFaltam(0.02, 60_000)).toBeNull();
    expect(minutosQueFaltam(0.25, 60_000)).toBe(3);
    expect(minutosQueFaltam(0.99, 60_000)).toBe(1);
  });

  it('dá nome às notas do solo do jeito da cifra', () => {
    const com = (...nomes: string[]) => nomeNaMusica({ acordes: nomes.map((nome) => ({ nome })) as never });
    expect(com('E', 'B', 'C#m')(68)).toBe('Sol#');
    expect(com('Bb', 'F/A')(70)).toBe('Si♭');
  });
});

describe('repetir uma parte da gravação', () => {
  const volta = { de: 10, ate: 20 };
  it('volta ao começo quando a parte acaba, e no meio dela deixa tocar', () => {
    expect(ondeVoltar(20.05, volta)).toBe(10);
    expect(ondeVoltar(15, volta)).toBeNull();
    expect(ondeVoltar(10, volta)).toBeNull();
  });
  it('um pouco antes do começo não pula: o navegador arredonda o lugar pedido', () => {
    expect(ondeVoltar(9.95, volta)).toBeNull();
  });
  it('sem parte escolhida, segue a música', () => {
    expect(ondeVoltar(99, null)).toBeNull();
  });
});
