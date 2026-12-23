import { gravarWav, type Analise } from '@mgb/escuta';
import { describe, expect, it } from 'vitest';
import { cabecaNoTom, noTom } from './outro-tom';

describe('a gravação em outro tom', () => {
  it('muda só a velocidade escrita no cabeçalho, e diz quanto o navegador tem de segurar', () => {
    const wav = gravarWav(new Float32Array(4), 44_100);
    const { cabeca, razao } = cabecaNoTom(wav.slice(0, 44), 12);
    const v = new DataView(cabeca);
    expect(razao).toBe(2);
    expect([v.getUint32(24, true), v.getUint32(28, true)]).toEqual([88_200, 176_400]);
    expect(new DataView(wav).getUint32(24, true)).toBe(44_100);
    // Um semitom não dá um número inteiro: a razão é a do que ficou escrito, para o tempo não escorregar.
    const um = cabecaNoTom(wav.slice(0, 44), 1);
    expect(um.razao * 44_100).toBeCloseTo(new DataView(um.cabeca).getUint32(24, true), 6);
    expect(um.razao).toBeCloseTo(2 ** (1 / 12), 4);
  });

  const nota = { nota: 60, em: 1, dura: 1 };
  const a = {
    tom: 'G', acordes: [{ nome: 'G', em: 0, ate: 1, raiz: 7, menor: false }, { nome: null, em: 1, ate: 2, raiz: 0, menor: false }, { nome: 'D/F#', em: 2, ate: 3, raiz: 2, menor: false }],
    compassos: [{ em: 0, ate: 2, acordes: [{ nome: 'Em7', tempo: 0 }] }], solos: [{ em: 1, ate: 2, notas: [nota] }], baixo: null, voz: [nota],
  } as unknown as Analise;
  it('leva junto o tom, os acordes, os solos e as melodias', () => {
    const r = noTom(a, 3);
    expect(r.tom).toBe('Bb');
    expect(r.acordes.map((x) => x.nome)).toEqual(['Bb', null, 'F/A']);
    expect(r.compassos[0]!.acordes[0]!.nome).toBe('Gm7');
    expect([r.solos![0]!.notas[0]!.nota, r.voz![0]!.nota, r.baixo]).toEqual([63, 63, null]);
    expect(r.voz![0]!.em).toBe(1);
  });
  it('desce, funciona sem saber o tom e não mexe em nada no tom da gravação', () => {
    expect(noTom(a, -2).acordes[0]!.nome).toBe('F');
    expect(noTom({ ...a, tom: null }, 2).acordes[0]!.nome).toBe('A');
    expect(noTom(a, 0)).toBe(a);
  });
});
