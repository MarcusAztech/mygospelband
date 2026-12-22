import type { EscalaDoTom, LugarDaEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarSequencia } from './avaliacao';
import { exercicioDaEscala, nomeDoLugar, nomeNaEscala, sonsDaEscala } from './escalas';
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
