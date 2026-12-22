import { acharNaLetra, acordesPorParte, ehAcorde, lerLetra, transporAcorde, type LinhaLetra } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

/** "[G]Palavra" de volta em texto, para comparar fácil. */
const texto = (l: LinhaLetra) => (l.tipo === 'verso' ? l.palavras.map((p) => p.map((t) => (t.acorde ? `[${t.acorde}]` : '') + t.texto).join('')).join('') : l.tipo === 'secao' ? `# ${l.nome}` : '');

describe('leitura da cifra', () => {
  it('reconhece acordes e não confunde com palavras', () => {
    for (const a of ['G', 'F#m7', 'Bb', 'C/E', 'D4', 'Gsus4', 'A7(9)', 'Bm7(b5)', 'Eº', 'C7M', 'Dmaj7', 'A9/C#', '(G)', 'E7(#9)']) expect([a, ehAcorde(a)]).toEqual([a, true]);
    for (const p of ['Deus', 'Ele', 'Glória', 'Amém', 'Cantai', 'Em-nome', 'Fé', 'H', 'Refrão', '']) expect([p, ehAcorde(p)]).toEqual([p, false]);
  });

  it('põe o acorde de cima na sílaba certa', () => {
    const l = lerLetra('[Verso]\nG        D/F#\nPalavra aqui e ali\n\n   Em\nde novo');
    expect(l.map(texto)).toEqual(['# Verso', '[G]Palavra a[D/F#]qui e ali', '', 'de [Em]novo']);
    // "aqui" tem o acorde no meio, mas é uma palavra só: a tela não quebra ali.
    const verso = l[1]!;
    expect(verso.tipo === 'verso' && verso.palavras.map((p) => p.map((t) => t.texto).join('').trim())).toEqual(['Palavra', 'aqui', 'e', 'ali']);
  });

  it('lê acordes entre colchetes, linha só de acordes e acorde depois do fim da letra', () => {
    expect(lerLetra('[G]Palavra a[D]qui').map(texto)).toEqual(['[G]Palavra a[D]qui']);
    expect(lerLetra('G  D | Em  2x\nC  G').map(texto)).toEqual(['[G] [D] [|] [Em] [2x] ', '[C] [G] ']);
    expect(lerLetra('G      C\nfim').map(texto)).toEqual(['[G]fim[C] ']);
    expect(lerLetra('[G]').map(texto)).toEqual(['[G] ']);
  });

  it('a linha que parece frase continua sendo letra', () => {
    expect(lerLetra('A Deus eu canto\nE vou').map(texto)).toEqual(['A Deus eu canto', 'E vou']);
  });

  it('dá os acordes de cada parte, na ordem', () => {
    expect(acordesPorParte('G D\n[Verso]\nG   C\nla la\n[Refrão]\n[Em]la [C]la\n[Final]\nsó voz')).toEqual([
      { parte: null, acordes: ['G', 'D'] }, { parte: 'Verso', acordes: ['G', 'C'] }, { parte: 'Refrão', acordes: ['Em', 'C'] }]);
  });
});

describe('transpor', () => {
  it('muda a nota e o baixo, com sustenido ou bemol conforme o tom de chegada', () => {
    expect(['G', 'D/F#', 'Em7', 'C7M', 'Bm7(b5)', '(G)', 'A7(9)'].map((a) => transporAcorde(a, 2, 'A'))).toEqual(['A', 'E/G#', 'F#m7', 'D7M', 'C#m7(b5)', '(A)', 'B7(9)']);
    expect(['G', 'C', 'D/F#'].map((a) => transporAcorde(a, 3, 'Bb'))).toEqual(['Bb', 'Eb', 'F/A']);
    expect(['C', 'Cb', 'E#'].map((a) => transporAcorde(a, -1, 'B'))).toEqual(['B', 'A#', 'E']);
  });
  it('não mexe no que não é acorde nem quando o tom é o mesmo', () => {
    expect([transporAcorde('2x', 2, 'A'), transporAcorde('|', 2, 'A'), transporAcorde('Db', 0, 'E')]).toEqual(['2x', '|', 'Db']);
  });
});

describe('achar pelo pedaço da letra', () => {
  const cifra = '[Refrão]\nG      D\nCéu de papel, ó céu\n  Em\nbarco de latão\n\nPalavra a[D]qui, [Coro]';
  it('ignora acento, pontuação e acordes, e mostra a linha como foi escrita', () => {
    expect(acharNaLetra(cifra, 'ceu DE papel')).toBe('Céu de papel, ó céu');
    expect(acharNaLetra(cifra, 'palavra aqui')).toBe('Palavra aqui, [Coro]');
  });
  it('o trecho pode passar para a linha de baixo', () => {
    expect(acharNaLetra(cifra, 'papel o ceu barco')).toBe('Céu de papel, ó céu');
    expect(acharNaLetra(cifra, 'barco')).toBe('barco de latão');
  });
  it('nome da parte e linha de acordes não contam', () => {
    expect(acharNaLetra(cifra, 'refrão')).toBeNull();
    expect(acharNaLetra(cifra, 'g d')).toBeNull();
    expect(acharNaLetra(cifra, ' ,. ')).toBeNull();
  });
});
