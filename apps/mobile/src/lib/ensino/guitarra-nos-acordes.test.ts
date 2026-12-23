import { describe, expect, it } from 'vitest';
import { lerAcorde } from '../musicas/acorde';
import { dedosDaForma } from './em-3d/pose';
import { formasDaGuitarra, JEITOS_DA_GUITARRA, notasDaGuitarra, sonsDaGuitarra, toquesDaGuitarra } from './guitarra-nos-acordes';

const X = null;
const DIFICEIS = ['C9', 'F7M(9)', 'G13', 'Bbm7(b5)', 'E7(#9)', 'Asus4', 'Caug', 'Bdim7', 'C5', 'Ab/C', 'C6(9)', 'F#m7', 'Db'];

describe('acordes pequenos', () => {
  it('são os das aulas: G, D, Em e C perto da casa 3', () => {
    expect(formasDaGuitarra(['G', 'D', 'Em', 'C'], 'pequenos')).toEqual([[X, X, X, 4, 3, 3], [X, X, X, 2, 3, 2], [X, X, X, 4, 5, 3], [X, X, X, 5, 5, 3]]);
  });
  it('a mão alcança, e só soam notas do acorde', () => {
    const formas = formasDaGuitarra(DIFICEIS, 'pequenos');
    formas.forEach((f, i) => {
      const presas = f.filter((c): c is number => !!c);
      expect(Math.max(...presas) - Math.min(...presas), DIFICEIS[i]).toBeLessThanOrEqual(4);
      expect(Math.max(...presas), DIFICEIS[i]).toBeLessThanOrEqual(12);
      const lido = lerAcorde(DIFICEIS[i]!)!;
      for (const n of notasDaGuitarra(f)) expect(lido.intervalos).toContain((n - lido.raiz + 120) % 12);
    });
  });
  it('de um acorde para o outro a mão anda pouco', () => {
    const f = formasDaGuitarra(['A', 'E', 'F#m', 'D', 'Bm', 'G', 'A'], 'pequenos');
    f.slice(1).forEach((agora, i) => agora.forEach((c, k) => c !== null && expect(Math.abs(c - f[i]![k]!)).toBeLessThanOrEqual(4)));
  });
});

it('todo desenho tem dedo para mostrar', () => {
  for (const tipo of ['pequenos', 'power'] as const) for (const [i, f] of formasDaGuitarra(DIFICEIS, tipo).entries()) expect(dedosDaForma(f), `${tipo} ${DIFICEIS[i]}`).not.toBeNull();
});

describe('power chords', () => {
  it('nascem na 6ª ou na 5ª corda, perto do anterior', () => {
    expect(formasDaGuitarra(['G', 'C', 'D', 'Em'], 'power')).toEqual([[3, 5, 5, X, X, X], [X, 3, 5, 5, X, X], [X, 5, 7, 7, X, X], [X, 7, 9, 9, X, X]]);
  });
  it('entre dois lugares parecidos, fica o mais grave', () => {
    expect(formasDaGuitarra(['D', 'Bm', 'G', 'A'], 'power').map((f) => f.find((c) => c !== null))).toEqual([5, 2, 3, 0]);
  });
  it('começam pela nota que dá nome ao acorde, mesmo com barra', () => {
    expect(notasDaGuitarra(formasDaGuitarra(['D/F#'], 'power')[0]!)[0]! % 12).toBe(2);
  });
  it('acorde de quinta diminuta leva a quinta dele', () => {
    const [grave, quinta] = notasDaGuitarra(formasDaGuitarra(['Bdim7'], 'power')[0]!);
    expect(quinta! - grave!).toBe(6);
  });
});

it('a banda toca sem os acordes dela; a guitarra só soa quando é o app que toca', () => {
  const forma = formasDaGuitarra(['G'], 'pequenos')[0]!;
  const agudas = (app: boolean) => sonsDaGuitarra('G', forma, 'segurar', 60, '4/4', app).filter((s) => 'nota' in s && s.nota >= 55).length;
  expect([agudas(true), agudas(false)]).toEqual([3, 0]);
});

it('em colcheias o power chord toca oito vezes no 4/4 e seis no 6/8, com o som curto', () => {
  const forma = formasDaGuitarra(['G'], 'power')[0]!;
  const toques = toquesDaGuitarra(forma, 'colcheias', '4/4');
  expect([toques.length, toquesDaGuitarra(forma, 'colcheias', '3/4').length, toquesDaGuitarra(forma, 'colcheias', '6/8').length]).toEqual([8, 6, 6]);
  expect(toques[1]).toMatchObject({ tempo: 0.5, notas: [43, 50, 55] });
  expect(toques[0]!.dura).toBeLessThan(0.5);
  expect(JEITOS_DA_GUITARRA.pequenos).not.toContain('colcheias');
});
