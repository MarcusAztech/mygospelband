import type { FraseEmNumeros } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { exercicioDosNumeros, nomeNaFrase, situarFrase, sonsDaFrase } from './numeros';

const frase: FraseEmNumeros = { id: 'n1', tom: 'G', tomFalado: 'Sol maior', musica: 'Aurora', casa: [55, 59, 62], numeros: [1, 7, 1, 3], notas: [55, 54, 55, 59] };

describe('cantar pelo número', () => {
  it('vira um exercício de canto com as mesmas notas', () => {
    expect(exercicioDosNumeros(frase)).toMatchObject({ id: 'n1', tipo: 'cantar', notas: [55, 54, 55, 59] });
  });
  it('diz o tom, de onde ele veio, quem é o 1 e onde fica o 7', () => {
    expect(situarFrase(frase)).toBe('No tom de "Aurora", Sol maior. O 1 é Sol. O 7 fica logo abaixo do 1.');
    expect(situarFrase({ ...frase, tomFalado: 'Fá# menor', musica: null, numeros: [1, 3, 5] })).toBe('Em Fá# menor. O 1 é Fá#.');
  });
  it('para conferir, a frase soa uma nota depois da outra, uma oitava acima na voz aguda', () => {
    const sons = sonsDaFrase(frase, true);
    expect(sons.map((s) => s.nota)).toEqual([67, 66, 67, 71]);
    for (const [i, s] of sons.entries()) if (i) expect(s.em).toBeCloseTo(sons[i - 1]!.em + sons[i - 1]!.dura);
    expect(sonsDaFrase(frase, false)[0]).toMatchObject({ nota: 55, em: 0 });
  });
});

it('cada número tem o nome certo no tom, com sustenido ou bemol', () => {
  const nomes = (tom: string, notas: number[]) => {
    const nome = nomeNaFrase({ tom, numeros: [1, 2, 3, 4, 5, 6, 7], notas });
    return notas.map(nome).join(' ');
  };
  expect(nomes('E', [52, 54, 56, 57, 59, 61, 51])).toBe('Mi Fá# Sol# Lá Si Dó# Ré#');
  expect(nomes('Eb', [51, 53, 55, 56, 58, 60, 50])).toBe('Mi♭ Fá Sol Lá♭ Si♭ Dó Ré');
  expect(nomes('F#', [54, 56, 58, 59, 61, 63, 53])).toBe('Fá# Sol# Lá# Si Dó# Ré# Mi#');
  expect(nomes('Cm', [48, 50, 51, 53, 55, 56, 58])).toBe('Dó Ré Mi♭ Fá Sol Lá♭ Si♭');
});
it('a mesma nota uma oitava acima tem o mesmo nome', () => {
  expect(nomeNaFrase({ tom: 'E', numeros: [3], notas: [56] })(68)).toBe('Sol#');
});
