import type { EscalaDoTom, LugarDaEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { momentosDe } from './aula-no-instrumento';
import { avaliarSequencia } from './avaliacao';
import { exercicioDaEscala, nomeDoLugar, nomeNaEscala, quadroDaEscala, sonsDaEscala } from './escalas';
import { mapaDaSequencia } from './mapa';

const braco: LugarDaEscala = { casas: [4, 5, 6, 7, 8], posicoes: [{ corda: 6, casa: 5 }], caminho: [{ corda: 6, casa: 5 }, { corda: 5, casa: 7 }], notas: [45, 52] };
const teclas: LugarDaEscala = { casas: [], posicoes: [], caminho: [], notas: [62, 64] };
const escala = { afinacao: [40, 45, 50, 55, 59, 64], notas: [{ grau: 1, nome: 'Lá', classe: 9 }, { grau: 5, nome: 'Mi', classe: 4 }] } as EscalaDoTom;

describe('escala na tela', () => {
  it('no braço vira exercício de cordas e no teclado, de notas', () => {
    expect(exercicioDaEscala(escala, braco)).toMatchObject({ tipo: 'cordas', afinacao: escala.afinacao, notas: braco.caminho });
    expect(exercicioDaEscala({ ...escala, afinacao: null }, teclas)).toMatchObject({ tipo: 'notas', notas: [62, 64] });
  });
  it('dá nome ao lugar pelas casas que a mão usa', () => {
    expect(nomeDoLugar(braco)).toBe('Casas 4 a 8');
    expect(nomeDoLugar({ ...braco, casas: [0, 1, 2, 3, 4] })).toBe('Perto da pestana');
  });
  it('usa o nome da nota na escala, e o comum para a que é de fora', () => {
    const nome = nomeNaEscala({ ...escala, notas: [{ grau: 7, nome: 'Fá#', classe: 6 }] });
    expect([nome(66), nome(60)]).toEqual(['Fá#', 'Dó']);
  });
  it('ao corrigir, fala o nome que a tela mostra', () => {
    const nome = nomeNaEscala({ ...escala, notas: [{ grau: 3, nome: 'Sol#', classe: 8 }] });
    const ex = exercicioDaEscala({ afinacao: null }, { ...teclas, notas: [68, 64] });
    const estado = avaliarSequencia(ex, [{ tipo: 'toque', nota: 65, t: 0 }], nome);
    expect(estado.retorno).toBe('Essa foi Fá. Procure Sol#.');
    expect(mapaDaSequencia(ex, estado, nome)[0]!.pontos.map((p) => p.rotulo)).toEqual(['Sol#', 'Mi']);
  });
  it('toca uma nota depois da outra e deixa a última soar', () => {
    expect(sonsDaEscala([62, 64, 62])).toEqual([{ nota: 62, em: 0, dura: 0.4 }, { nota: 64, em: 0.4, dura: 0.4 }, { nota: 62, em: 0.8, dura: 1.2 }]);
  });
});

describe('quadroDaEscala', () => {
  const penta: LugarDaEscala = { casas: [5, 6, 7, 8], posicoes: [{ corda: 6, casa: 5 }, { corda: 6, casa: 8 }, { corda: 5, casa: 5 }, { corda: 5, casa: 7 }, { corda: 1, casa: 8 }],
    caminho: [{ corda: 6, casa: 5 }, { corda: 6, casa: 8 }, { corda: 5, casa: 5 }, { corda: 5, casa: 7 }], notas: [45, 48, 50, 52] };
  it('acende o lugar de cada nota do caminho na hora do som', () => {
    const q = quadroDaEscala(escala, penta);
    expect(momentosDe(q).map((m) => m.posicoes)).toEqual(penta.caminho.map((p) => [p]));
    expect(momentosDe(q).map((m) => m.em)).toEqual(q.sons.map((s) => s.em));
  });
  it('com a mão parada, o dedo vale para todo o desenho, e não só para o caminho', () => {
    expect(quadroDaEscala(escala, penta).dedosNoBraco).toEqual([[6, 5, 1], [6, 8, 4], [5, 5, 1], [5, 7, 3], [1, 8, 4]].map(([corda, casa, dedo]) => ({ corda, casa, dedo })));
  });
  it('quando a mão precisa abrir mais que quatro casas, não diz o dedo', () => {
    expect(quadroDaEscala(escala, { ...penta, caminho: [{ corda: 6, casa: 4 }, { corda: 5, casa: 8 }], notas: [44, 53] }).dedosNoBraco).toBeUndefined();
  });
  it('no teclado, os dedos da mão direita na escala completa, com o polegar de cada tom', () => {
    const re = { afinacao: null, tom: 'D', notas: [62, 64, 66, 67, 69, 71, 73].map((n, i) => ({ grau: i + 1, nome: '', classe: n % 12 })) } as unknown as EscalaDoTom;
    const subindo = [62, 64, 66, 67, 69, 71, 73, 74];
    const q = quadroDaEscala(re, { ...teclas, notas: [...subindo, ...subindo.slice(0, -1).reverse()] });
    expect(q.maos?.dedos).toEqual({ 62: 1, 64: 2, 66: 3, 67: 1, 69: 2, 71: 3, 73: 4, 74: 5 });
    expect(momentosDe(q)).toHaveLength(15);
  });
  it('pentatônica no teclado não tem um dedilhado só', () => {
    const q = quadroDaEscala({ ...escala, tom: 'Am', afinacao: null }, { ...teclas, notas: [57, 60, 62, 64, 67, 69, 67, 64, 62, 60, 57] });
    expect(q.maos).toBeUndefined();
  });
});
