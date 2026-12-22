import type { FraseEmNumeros } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { exercicioDosNumeros, situarFrase, sonsDaFrase } from './numeros';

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
