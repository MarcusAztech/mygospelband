import { describe, expect, it } from 'vitest';
import { criarContador, fraseDoPar, fraseDoResultado } from './trocas';

const FORMA = { em: [0, 2, 2, 0, 0, 0], am: [null, 0, 2, 2, 1, 0] };
const par = { de: { nome: 'Em', casas: FORMA.em }, para: { nome: 'Am', casas: FORMA.am }, musica: null, recorde: null, ultima: null, vezes: 0 };

describe('contador de trocas', () => {
  it('o primeiro acorde só começa; cada acerto depois é uma troca e pede o outro', () => {
    const c = criarContador(par);
    expect([c.agora().nome, c.depois().nome, c.trocas()]).toEqual(['Em', 'Am', 0]);
    c.acertou();
    expect([c.agora().nome, c.depois().nome, c.trocas()]).toEqual(['Am', 'Em', 0]);
    c.acertou(); c.acertou();
    expect([c.agora().nome, c.trocas()]).toEqual(['Am', 2]);
  });
  it('sabe as notas do acorde pedido', () => {
    expect(criarContador(par).notas()).toEqual([40, 47, 52, 55, 59, 64]);
  });
  it('repetir o acorde que acabou de tocar não é erro; outro acorde é', () => {
    const c = criarContador(par);
    c.acertou();
    expect([c.estranho('Em'), c.estranho('Am'), c.estranho('C')]).toEqual([false, false, true]);
  });
});

describe('frases', () => {
  it('diz de onde vem o par e o recorde', () => {
    expect(fraseDoPar(par)).toBe('Par comum · ainda não fez');
    expect(fraseDoPar({ ...par, musica: 'Aurora', recorde: 1 })).toBe('Aurora · recorde: 1 troca');
    expect(fraseDoPar({ ...par, recorde: 24 })).toBe('Par comum · recorde: 24 trocas');
  });
  it('compara com o recorde e com a meta', () => {
    expect(fraseDoResultado(12, { recorde: 12, bateuRecorde: false }, 0)).toBe('Esse é o seu ponto de partida. Volte amanhã e tente passar dele.');
    expect(fraseDoResultado(20, { recorde: 20, bateuRecorde: true }, 3)).toBe('Recorde novo! Faltam 10 para a meta de 30.');
    expect(fraseDoResultado(31, { recorde: 31, bateuRecorde: true }, 3)).toBe('Recorde novo, e a meta de 30 ficou para trás!');
    expect(fraseDoResultado(18, { recorde: 20, bateuRecorde: false }, 3)).toBe('Seu recorde é 20. Troque sem apertar demais: a velocidade vem da mão solta.');
  });
});
