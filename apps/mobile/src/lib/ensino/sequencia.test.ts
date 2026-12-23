import { describe, expect, it } from 'vitest';
import { capoDaSequencia, lerSequencia, MAXIMO_DE_ACORDES, mudarTomDaSequencia, sequenciasProntas } from './sequencia';

const acordes = (texto: string) => lerSequencia(texto).acordes;

it('separa por espaço, traço, barra de compasso, vírgula ou linha', () => {
  for (const texto of ['G D Em C', 'G - D - Em - C', '| G | D | Em | C |', 'G, D, Em, C', 'G D\nEm C', '  G  D | Em – C ']) expect(acordes(texto)).toEqual(['G', 'D', 'Em', 'C']);
});

it('não quebra o acorde que tem barra, parênteses ou sinal', () => {
  expect(acordes('G D/F# Bm7(b5) C7(9,13) F#m7')).toEqual(['G', 'D/F#', 'Bm7(b5)', 'C7(9,13)', 'F#m7']);
});

it('o % repete o acorde de antes, como nas cifras', () => {
  expect(acordes('G % D')).toEqual(['G', 'G', 'D']);
  expect(lerSequencia('% G')).toEqual({ acordes: ['G'], naoEntendi: ['%'] });
});

it('aceita a primeira letra minúscula e diz o que não entendeu', () => {
  expect(lerSequencia('g am H7 d/f# xis')).toEqual({ acordes: ['G', 'Am', 'D/F#'], naoEntendi: ['H7', 'xis'] });
});

it('vazio não é erro, e sequência comprida para no limite', () => {
  expect(lerSequencia('  ')).toEqual({ acordes: [], naoEntendi: [] });
  expect(acordes(Array(40).fill('G').join(' '))).toHaveLength(MAXIMO_DE_ACORDES);
});

it('muda o tom de tudo e deixa o resto como a pessoa escreveu', () => {
  expect(mudarTomDaSequencia('| g | D/F# | % | xis | C7(9,13) |', 2)).toBe('| A | E/G# | % | xis | D7(9,13) |');
  expect(mudarTomDaSequencia('  ', 1)).toBe('  ');
});

it('escreve os acordes do jeito do tom de chegada, tirado do primeiro acorde', () => {
  expect(mudarTomDaSequencia('A E F#m D', 1)).toBe('Bb F Gm Eb');
  expect(mudarTomDaSequencia('Am F C G', 2)).toBe('Bm G D A');
  expect(mudarTomDaSequencia('Dm Bb F C', 2)).toBe('Em C G D');
  expect(mudarTomDaSequencia('Bm G D A', -1)).toBe('Bbm Gb Db Ab');
});

it('subir e descer volta ao mesmo lugar, e doze meios tons também', () => {
  for (const texto of ['G D/F# Em C', 'Am F C G', 'Bb F Gm Eb', 'E B C#m A']) {
    expect(mudarTomDaSequencia(mudarTomDaSequencia(texto, 1), -1)).toBe(texto);
    expect(Array.from({ length: 12 }).reduce<string>((t) => mudarTomDaSequencia(t, 1), texto)).toBe(texto);
  }
});

describe('sequências prontas', () => {
  it('são escritas no tom pedido, sem repetir', () => {
    const emSol = sequenciasProntas('G').map((q) => q.join(' '));
    expect(emSol).toContain('G D Em C');
    expect(emSol).toContain('Am D G');
    expect(new Set(emSol).size).toBe(emSol.length);
    expect(sequenciasProntas('Em').map((q) => q.join(' '))).toContain('Em C G D');
  });

  it('usam bemol nos tons que se escrevem assim', () => {
    expect(sequenciasProntas('F').flat()).toContain('Bb');
    expect(sequenciasProntas('F').flat()).not.toContain('A#');
  });

  it('todas são entendidas quando viram texto', () => {
    for (const tom of ['C', 'F#', 'Bb', 'Am', 'G#m']) for (const q of sequenciasProntas(tom)) expect(lerSequencia(q.join(' '))).toEqual({ acordes: q, naoEntendi: [] });
  });

  it('sem tom, ou com um que não existe, não há nenhuma', () => {
    expect(sequenciasProntas('')).toEqual([]);
    expect(sequenciasProntas('H')).toEqual([]);
  });
});

describe('capotraste na sequência', () => {
  it('diz a casa que tira a pestana e as formas que a mão faz, na mesma ordem', () => {
    expect(capoDaSequencia(['Ab', 'Eb', 'Fm', 'Db'])).toEqual({ casa: 1, formas: ['G', 'D', 'Em', 'C'], semPestana: true });
    expect(capoDaSequencia(['Bb', 'F/A', 'Gm'])).toMatchObject({ casa: 3, formas: ['G', 'D/F#', 'Em'] });
  });

  it('nada a dizer quando já está fácil ou não há acordes', () => {
    expect(capoDaSequencia(['G', 'D', 'Em', 'C'])).toBeNull();
    expect(capoDaSequencia([])).toBeNull();
  });
});
