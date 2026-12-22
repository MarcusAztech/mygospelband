import type { TrechoDeCifra } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { conferirCifra, escrever, notaDaCifra, preencher, sonsDaCifra } from './tirar-cifra';

const t: TrechoDeCifra = {
  id: '1', tom: 'C', contexto: '', certos: [0, 2, 4, 3],
  opcoes: [
    { nome: 'C', grau: 'I', notas: [48, 55, 60, 64] }, { nome: 'C/E', grau: 'I/III', notas: [52, 55, 60, 64] }, { nome: 'G', grau: 'V', notas: [43, 55, 59, 62] },
    { nome: 'F', grau: 'IV', notas: [53, 57, 60, 65] }, { nome: 'Am', grau: 'VIm', notas: [45, 57, 60, 64] }, { nome: 'Em', grau: 'IIIm', notas: [52, 55, 59, 64] },
  ],
};

describe('tirar a cifra', () => {
  it('põe o acorde no lugar escolhido e vai para o próximo vazio', () => {
    expect(preencher([null, null, null, null], 0, 2)).toEqual({ escritos: [2, null, null, null], lugar: 1 });
    // Corrigir um do meio volta para o que ainda falta.
    expect(preencher([2, 1, null, 3], 0, 4)).toEqual({ escritos: [4, 1, null, 3], lugar: 2 });
    // Depois do último, volta para o buraco que ficou.
    expect(preencher([null, 1, 2, null], 3, 4)).toEqual({ escritos: [null, 1, 2, 4], lugar: 0 });
    // Tudo cheio: fica onde está, para poder trocar de ideia.
    expect(preencher([2, 1, 0, 3], 1, 4)).toEqual({ escritos: [2, 4, 0, 3], lugar: 1 });
  });
  it('confere acorde por acorde', () => {
    expect(conferirCifra(t, [0, 2, 4, 3])).toMatchObject({ certos: [true, true, true, true], dica: null });
    expect(conferirCifra(t, [0, 2, 0, 3]).certos).toEqual([true, true, false, true]);
  });
  it('a dica fala do primeiro engano pelo que os dois acordes têm em comum', () => {
    expect(conferirCifra(t, [1, 2, 4, 3]).dica).toBe('Era C e você escreveu C/E. As notas de cima são as mesmas: quem muda é o baixo.');
    expect(conferirCifra({ ...t, certos: [1, 2, 4, 3] }, [5, 2, 4, 3]).dica).toBe('Era C/E e você escreveu Em. O baixo é o mesmo: preste atenção nas notas de cima.');
    expect(conferirCifra(t, [0, 2, 0, 3]).dica).toBe('Era Am e você escreveu C. Eles têm duas notas em comum: siga o baixo para separar.');
    expect(conferirCifra(t, [0, 3, 4, 3]).dica).toBe('Era G e você escreveu F. Cante a nota do baixo antes de escolher.');
  });
  it('a nota conta os acordes certos de todos os trechos', () => {
    expect(notaDaCifra([[true, true, false, true], [true, true, true, true]])).toBe(88);
    expect(notaDaCifra([])).toBe(0);
  });
  it('toca em sequência, com o último mais longo', () => {
    const s = sonsDaCifra(t, [0, 2]);
    expect(s.map((x) => x.em)).toEqual([0, 1.6]);
    expect(s[1]!.dura).toBeGreaterThan(s[0]!.dura);
    expect(s[1]!.notas).toEqual(t.opcoes[2]!.notas);
    // Lugar vazio fica em silêncio, sem adiantar os outros.
    expect(sonsDaCifra(t, [0, null, 2]).map((x) => x.em)).toEqual([0, 3.2]);
  });
  it('escreve em acordes e em graus', () => {
    expect(escrever(t, 'nome')).toBe('C  G  Am  F');
    expect(escrever(t, 'grau')).toBe('I  V  VIm  IV');
  });
});
