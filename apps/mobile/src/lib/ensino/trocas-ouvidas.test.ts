import { describe, expect, it } from 'vitest';
import { escreverPares, lerPares, trocasOuvidas } from './trocas-ouvidas';

const musica = (...compassos: string[]) => compassos.map((c) => ({ acordes: c.split(' ').filter(Boolean).map((nome) => ({ nome })) }));

describe('as trocas da gravação', () => {
  it('conta cada par, a mais repetida primeiro, sem ligar para a ordem', () => {
    expect(trocasOuvidas(musica('G', 'D', 'G', 'D', 'Em', 'C', 'G'))).toEqual([
      { de: 'G', para: 'D', vezes: 3 }, { de: 'D', para: 'Em', vezes: 1 }, { de: 'Em', para: 'C', vezes: 1 }, { de: 'C', para: 'G', vezes: 1 },
    ]);
  });
  it('troca no meio do compasso conta, e compasso sem acorde não quebra a sequência', () => {
    expect(trocasOuvidas(musica('G D', '', 'G'))).toEqual([{ de: 'G', para: 'D', vezes: 2 }]);
  });
  it('usa o acorde simples, e deixa de fora o que não tem versão simples', () => {
    expect(trocasOuvidas(musica('G7M', 'G/B', 'Em7', 'Bdim', 'Em'))).toEqual([{ de: 'G', para: 'Em', vezes: 1 }]);
  });
  it('mostra no máximo quatro', () => {
    expect(trocasOuvidas(musica('G', 'D', 'Em', 'C', 'Am', 'F', 'Bb'))).toHaveLength(4);
  });
  it('vai e volta pelo endereço com a forma de cada acorde', () => {
    const texto = escreverPares([{ de: 'F#m', para: 'D' }, { de: 'G', para: 'C' }]);
    const pares = lerPares(texto);
    expect(pares.map((p) => [p.de.nome, p.para.nome])).toEqual([['F#m', 'D'], ['G', 'C']]);
    expect(pares[1]!.de.casas).toEqual([3, 2, 0, 0, 0, 3]);
    expect(lerPares('G-G,X-D,G,<b>-C')).toEqual([]);
    expect(lerPares(undefined)).toEqual([]);
  });
});
