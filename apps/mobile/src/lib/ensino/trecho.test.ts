import { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { partesParaRepetir, proximaVelocidade, trechoDaMusica } from './trecho';

const musica = {
  id: 'musica-inteira', tipo: 'musica', instrucao: 'Toque tudo.', bpm: 100, compasso: '4/4', tempos: 48,
  partes: [
    { nome: 'Verso', tempo: 0, compassos: 4, acordes: ['C', 'G'] },
    { nome: 'Refrão (1 de 2)', tempo: 16, compassos: 4, acordes: ['F', 'G'], observacao: 'Forte' },
    { nome: 'Refrão (2 de 2)', tempo: 32, compassos: 4 },
  ],
  golpes: Array.from({ length: 12 }, (_, i) => ({ tempo: i * 4 })),
} as Extract<Exercicio, { tipo: 'musica' }>;

describe('repetir uma parte', () => {
  it('lista cada parte uma vez, sem a contagem de repetições', () => {
    expect(partesParaRepetir(musica)).toEqual(['Verso', 'Refrão']);
  });
  it('corta a parte, começa do zero e repete três vezes na velocidade pedida', () => {
    const t = trechoDaMusica(musica, 'Refrão', 80)! as typeof musica;
    expect(() => Exercicio.parse(t)).not.toThrow();
    expect(t.bpm).toBe(80);
    expect(t.tempos).toBe(48);
    expect(t.partes.map((p) => [p.nome, p.tempo, p.compassos])).toEqual([['Refrão, 1ª vez', 0, 4], ['Refrão, 2ª vez', 16, 4], ['Refrão, 3ª vez', 32, 4]]);
    expect(t.partes[2]!.acordes).toEqual(['F', 'G']);
    expect(t.golpes.map((g) => g.tempo)).toEqual([0, 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44]);
  });
  it('a última parte vai até o fim da música', () => {
    const curta = { ...musica, partes: musica.partes.slice(0, 2) };
    expect(trechoDaMusica(curta, 'Refrão', 100)!.tempos).toBe(32 * 3);
  });
  it('parte longa repete duas vezes, para não passar de dois minutos', () => {
    expect(trechoDaMusica({ ...musica, tempos: 100, partes: [musica.partes[0]!], golpes: musica.golpes }, 'Verso', 100)!.partes).toHaveLength(2);
  });
  it('serve também para o canto, que não tem golpes', () => {
    const { golpes: _, ...resto } = musica;
    const canto = { ...resto, tipo: 'musica-canto', tom: 'C', tonica: 48, escala: [0, 2, 4] } as Extract<Exercicio, { tipo: 'musica-canto' }>;
    expect(() => Exercicio.parse(trechoDaMusica(canto, 'Verso', 60))).not.toThrow();
  });
  it('parte que não existe não vira treino', () => {
    expect(trechoDaMusica(musica, 'Ponte', 80)).toBeNull();
  });
});

describe('próxima velocidade', () => {
  it('sobe quando firmou, desce quando se perdeu e fica quando está no meio', () => {
    expect(proximaVelocidade(80, 85)).toBe(100);
    expect(proximaVelocidade(80, 40)).toBe(60);
    expect(proximaVelocidade(80, 65)).toBe(80);
    expect(proximaVelocidade(60, 20)).toBe(60);
    expect(proximaVelocidade(100, 95)).toBeNull(); // pronta: hora da música inteira
  });
});
