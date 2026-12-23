import { expect, it } from 'vitest';
import { AFINACAO_VIOLAO, formaNoViolao, lerAcorde, notasNoTeclado } from './acorde';
import { alcanca } from '../ensino/em-3d/pose';
import { apertar, formaDaMao, montarNome, nomesDasNotas, notasDaMao, TIPOS_DE_ACORDE } from './nome-do-acorde';

it('dá o nome do acorde pelas notas, em qualquer ordem e com notas repetidas', () => {
  expect(nomesDasNotas([60, 64, 67])[0]).toBe('C');
  expect(nomesDasNotas([67, 60, 64, 72, 48])[0]).toBe('C');
  expect([[57, 60, 64], [55, 59, 62, 65], [62, 67, 69], [58, 62, 65], [54, 57, 61], [52, 59]].map((n) => nomesDasNotas(n)[0])).toEqual(['Am', 'G7', 'D4', 'Bb', 'F#m', 'E5']);
});

it('a nota mais grave decide entre dois nomes e vira a barra', () => {
  expect(nomesDasNotas([60, 64, 67, 69])[0]).toBe('C6');
  expect(nomesDasNotas([57, 60, 64, 67])[0]).toBe('Am7');
  expect([[54, 57, 62], [59, 62, 67], [50, 60, 64, 67]].map((n) => nomesDasNotas(n)[0])).toEqual(['D/F#', 'G/B', 'C/D']);
});

it('a quinta pode faltar no acorde com sétima, e poucas notas não viram nome', () => {
  expect(nomesDasNotas([48, 64, 70])[0]).toBe('C7');
  expect([nomesDasNotas([]), nomesDasNotas([60]), nomesDasNotas([60, 72]), nomesDasNotas([60, 64]), nomesDasNotas([60, 61, 62, 63])]).toEqual([[], [], [], [], []]);
});

it('todo acorde que o app sabe mostrar volta com o mesmo nome, no teclado e no violão', () => {
  for (const raiz of ['C', 'D', 'Eb', 'E', 'F', 'G', 'A', 'Bb', 'B']) for (const { valor } of TIPOS_DE_ACORDE) {
    const nome = montarNome(raiz, valor);
    const lido = lerAcorde(nome)!;
    // A raiz pode sair com o outro nome da mesma tecla (Ebm e D#m).
    const mesmo = (achados: string[]) => achados.some((x) => { const a = lerAcorde(x)!; return a.raiz === lido.raiz && a.baixo === lido.baixo && a.intervalos.join() === lido.intervalos.join(); });
    expect([nome, mesmo(nomesDasNotas(notasNoTeclado(lido)))]).toEqual([nome, true]);
    const forma = formaNoViolao(lido)!;
    // A nona da cifra brasileira deixa a terça de fora no violão: aí o nome certo é outro.
    if (valor !== '9') expect([nome, mesmo(nomesDasNotas(forma.flatMap((c, i) => (c === null ? [] : [AFINACAO_VIOLAO[i]! + c]))))]).toEqual([nome, true]);
  }
});

it('cada corda guarda um dedo só, e tocar de novo no mesmo lugar tira', () => {
  const g = [{ corda: 6, casa: 3 }, { corda: 5, casa: 2 }];
  expect(apertar(g, { corda: 6, casa: 1 })).toEqual([{ corda: 5, casa: 2 }, { corda: 6, casa: 1 }]);
  expect(apertar(g, { corda: 5, casa: 2 })).toEqual([{ corda: 6, casa: 3 }]);
  expect(notasDaMao([...g, { corda: 4, casa: 0 }])).toEqual([43, 47, 50]);
});

it('a mão marcada vira forma, da corda grossa para a fina, e diz se dá para alcançar', () => {
  expect(formaDaMao([{ corda: 1, casa: 0 }, { corda: 5, casa: 3 }, { corda: 2, casa: 1 }])).toEqual([null, 3, null, null, 1, 0]);
  // Corda solta não estica a mão.
  expect(alcanca([null, 3, null, null, 1, 0])).toBe(true);
  expect(alcanca([0, 7, 9, 9, 8, 7])).toBe(true);
  expect(alcanca([1, null, null, null, null, 6])).toBe(false);
  expect(alcanca([1, 2, 3, 4, 3, 2])).toBe(false);
});
