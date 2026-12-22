import { describe, expect, it } from 'vitest';
import { COMECO, type Leitura } from './ler-notas';
import { dicaDaVez, notaDaFrase, responderFrase, sonsDaFrase } from './repetir';

const FRASE = [{ midi: 67, nome: 'Sol' }, { midi: 69, nome: 'Lá' }, { midi: 71, nome: 'Si' }];
const no = (entrada: 'teclado' | 'cordas') => (...tocadas: number[]) => tocadas.reduce<Leitura>((e, n) => responderFrase(e, n, FRASE, entrada), COMECO);

describe('repetir a frase de ouvido', () => {
  it('no teclado, vale a tecla certa na oitava certa', () => {
    expect(no('teclado')(67, 69, 71)).toMatchObject({ em: 3, deprimeira: [true, true, true] });
    expect(no('teclado')(55)).toMatchObject({ em: 0, errada: 55, erros: 1 });
  });
  it('no instrumento, vale a nota em qualquer oitava', () => {
    expect(no('cordas')(43, 57, 71)).toMatchObject({ em: 3 });
    expect(no('cordas')(43, 60)).toMatchObject({ em: 1, erros: 1, errada: 60 });
  });
  it('no instrumento, a nota que acabou de valer pode soar de novo sem virar erro', () => {
    expect(no('cordas')(43, 43, 55)).toMatchObject({ em: 1, erros: 0, errada: null });
    expect(no('teclado')(67, 67)).toMatchObject({ em: 1, erros: 1 });
  });
  it('a primeira nota é dada pelo app e não entra na conta', () => {
    expect(notaDaFrase(no('teclado')(60, 67, 69, 71))).toBe(100);
    expect(notaDaFrase(no('teclado')(67, 72, 69, 71))).toBe(50);
    expect(notaDaFrase(no('teclado')(67, 72, 69, 72, 71))).toBe(0);
  });
  it('dá a primeira nota, depois diz para que lado ir e, no segundo erro, a resposta', () => {
    expect(dicaDaVez(no('teclado')(), FRASE, 'teclado')).toBe('Começa em Sol.');
    expect(dicaDaVez(no('teclado')(67), FRASE, 'teclado')).toBe('Nota 2 de 3.');
    expect(dicaDaVez(no('teclado')(67, 72), FRASE, 'teclado')).toBe('Essa não. A nota certa é mais grave.');
    expect(dicaDaVez(no('teclado')(67, 65), FRASE, 'teclado')).toBe('Essa não. A nota certa é mais aguda.');
    expect(dicaDaVez(no('teclado')(67, 72, 72), FRASE, 'teclado')).toBe('É Lá.');
  });
  it('no instrumento, diz o que ouviu e o caminho a partir da nota anterior', () => {
    expect(dicaDaVez(no('cordas')(43, 48), FRASE, 'cordas')).toBe('Ouvi Dó. Depois do Sol, a frase sobe.');
    expect(dicaDaVez(no('cordas')(48), FRASE, 'cordas')).toBe('Ouvi Dó. Começa em Sol.');
  });
  it('toca uma nota depois da outra, e a última soa mais', () => {
    const sons = sonsDaFrase(FRASE);
    expect(sons.map((s) => s.nota)).toEqual([67, 69, 71]);
    expect(sons.map((s) => s.em)).toEqual([0, 0.6, 1.2]);
    expect(sons[2]!.dura).toBeGreaterThan(sons[0]!.dura);
  });
});
