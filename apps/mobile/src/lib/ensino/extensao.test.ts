import { describe, expect, it } from 'vitest';
import { criarCaca, descreverVoz, extremosIniciais, fraseDoTom, nomeComOitava } from './extensao';

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Leituras a cada 16 ms. */
const cantar = (caca: ReturnType<typeof criarCaca>, trechos: [number | null, number][]) => {
  let t = 0;
  const achadas: (number | null)[] = [];
  for (const [midi, ms] of trechos) for (let i = 0; i < ms / 16; i++) { t += 16; achadas.push(caca(t, midi === null ? null : hz(midi))); }
  return achadas.at(-1);
};

describe('caça à nota', () => {
  it('só vale a nota sustentada', () => {
    expect(cantar(criarCaca('grave'), [[50, 300], [null, 500]])).toBeNull();
    expect(cantar(criarCaca('grave'), [[50, 900]])).toBe(50);
  });
  it('descendo, fica a mais grave; subindo, a mais aguda', () => {
    const desce: [number, number][] = [[55, 900], [52, 900], [48, 900], [53, 900]];
    expect(cantar(criarCaca('grave'), desce)).toBe(48);
    expect(cantar(criarCaca('aguda'), desce)).toBe(55);
  });
  it('escorregar de uma nota para outra não conta', () => {
    const escorrega = Array.from({ length: 60 }, (_, i): [number, number] => [60 - i * 0.3, 16]);
    expect(cantar(criarCaca('grave'), escorrega)).toBeNull();
  });
  it('vibrato e um engasgo curto não atrapalham', () => {
    const vibrato = Array.from({ length: 70 }, (_, i): [number | null, number] => [i % 12 === 5 ? null : 57 + 0.3 * Math.sin(i / 2), 16]);
    expect(cantar(criarCaca('aguda'), vibrato)).toBe(57);
  });
  it('nota fora do que a voz humana alcança é barulho', () => {
    expect(cantar(criarCaca('aguda'), [[95, 1200]])).toBeNull();
  });
});

it('nomes e frases', () => {
  expect([60, 57, 70].map(nomeComOitava)).toEqual(['Dó4', 'Lá3', 'Si♭4']);
  expect(descreverVoz({ grave: 48, aguda: 67 })).toBe('Do Dó3 ao Sol4: uma oitava e meia.');
  expect(descreverVoz({ grave: 48, aguda: 60 })).toBe('Do Dó3 ao Dó4: uma oitava.');
  expect(descreverVoz({ grave: 48, aguda: 73 })).toBe('Do Dó3 ao Dó#5: duas oitavas.');
  expect(descreverVoz({ grave: 48, aguda: 57 })).toBe('Do Dó3 ao Lá3: menos de uma oitava.');
});

it('os seletores começam perto do tom da música', () => {
  expect(extremosIniciais('D')).toEqual({ grave: 62, aguda: 74 });
  expect(extremosIniciais('Bbm')).toEqual({ grave: 58, aguda: 70 });
});

it('a frase do tom diz o que fazer', () => {
  expect(fraseDoTom('Ana', { tom: 'C', cabe: 'folgado' }, 'D')).toBe('Pela voz de Ana, C fica melhor.');
  expect(fraseDoTom('Ana', { tom: 'D', cabe: 'folgado' }, 'D')).toBe('D cabe com folga na voz de Ana.');
  expect(fraseDoTom('Ana', { tom: 'D', cabe: 'justo' }, 'D')).toBe('D é o melhor tom para a voz de Ana, mas fica no limite.');
  expect(fraseDoTom('Ana', { tom: 'C', cabe: 'justo' }, 'D')).toBe('Pela voz de Ana, C fica melhor, mas ainda no limite.');
  expect(fraseDoTom('Ana', { tom: 'C', cabe: 'nao_cabe' }, 'D')).toBe('A melodia é maior do que a voz de Ana. O tom que menos aperta é C.');
});
