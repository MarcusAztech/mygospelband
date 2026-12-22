import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarAcompanhamento, avaliarCanto, avaliarGolpes, avaliarMusica, avaliarRitmo, avaliarSequencia, type Toque } from './avaliacao';
import { mapaDaMusica, mapaDaSequencia, mapaDeAcordes, mapaDeCanto, mapaDeGolpes, mapaDeRitmo, resumoDoMapa } from './mapa';

type De<T extends Exercicio['tipo']> = Extract<Exercicio, { tipo: T }>;
const toque = (nota: number, t = 0): Toque => ({ tipo: 'toque', nota, t });

describe('mapa das notas', () => {
  it('marca a nota em que a pessoa tropeçou e o que ela tocou', () => {
    const ex = { id: 'a', tipo: 'notas', instrucao: '', notas: [60, 62, 64] } as De<'notas'>;
    const [g] = mapaDaSequencia(ex, avaliarSequencia(ex, [toque(60), toque(65), toque(65), toque(62), toque(64)]));
    expect(g!.pontos).toEqual([{ rotulo: 'Dó', estado: 'certo' }, { rotulo: 'Ré', estado: 'errado', detalhe: 'tocou Fá' }, { rotulo: 'Mi', estado: 'certo' }]);
  });
  it('nos acordes, mostra o acorde que soou no lugar', () => {
    const ex = { id: 'a', tipo: 'cifras', instrucao: '', afinacao: [40, 45, 50, 55, 59, 64], acordes: [{ nome: 'Em', casas: [0, 2, 2, 0, 0, 0] }] } as De<'cifras'>;
    const certos = [40, 47, 52, 55, 59, 64].map((n) => toque(n));
    const [g] = mapaDaSequencia(ex, avaliarSequencia(ex, [{ ...toque(-1), acordeOuvido: 'E' }, ...certos]));
    expect(g!.pontos).toEqual([{ rotulo: 'Em', estado: 'errado', detalhe: 'soou E' }]);
  });
});

describe('mapa do tempo', () => {
  // 60 bpm: um tempo por segundo.
  it('diz qual golpe adiantou, atrasou ou faltou, com os ms', () => {
    const ex = { id: 'a', tipo: 'batida', instrucao: '', bpm: 60, tempos: 4, golpes: [0, 1, 2, 3].map((tempo) => ({ tempo, sentido: 'baixo' })) } as unknown as De<'batida'>;
    const r = avaliarGolpes(60, ex.golpes, 0, [{ t: 10 }, { t: 920 }, { t: 2090 }]);
    expect(mapaDeGolpes(ex, r.desvios)).toEqual([{ titulo: '', pontos: [
      { rotulo: '1', estado: 'certo' }, { rotulo: '2', estado: 'cedo', detalhe: '80 ms' }, { rotulo: '3', estado: 'tarde', detalhe: '90 ms' }, { rotulo: '4', estado: 'faltou' }] }]);
  });
  it('na bateria, uma linha por peça', () => {
    const ex = { id: 'a', tipo: 'levada', instrucao: '', bpm: 60, tempos: 2, golpes: [{ tempo: 0, peca: 'bumbo' }, { tempo: 1, peca: 'caixa' }, { tempo: 1.5, peca: 'bumbo' }] } as De<'levada'>;
    const g = mapaDeGolpes(ex, avaliarGolpes(60, ex.golpes, 0, [{ t: 0, peca: 'bumbo' }, { t: 1000, peca: 'caixa' }]).desvios);
    expect(g.map((x) => [x.titulo, x.pontos.map((p) => `${p.rotulo}:${p.estado}`)])).toEqual([['Bumbo', ['1:certo', '2e:faltou']], ['Caixa', ['2:certo']]]);
  });
  it('na semicolcheia, diz em que parte do tempo foi: "2a" é a última do 2', () => {
    const ex = { id: 'a', tipo: 'batida', instrucao: '', bpm: 60, tempos: 4, golpes: [0, 0.25, 1.5, 1.75].map((tempo) => ({ tempo })) } as De<'batida'>;
    expect(mapaDeGolpes(ex, [0, 0, 0, 0])[0]!.pontos.map((p) => p.rotulo)).toEqual(['1', '1i', '2e', '2a']);
  });
  it('ritmo numera cada batida', () => {
    const r = avaliarRitmo(60, 3, 0, [toque(60, 0), toque(60, 1100)], 60);
    expect(mapaDeRitmo(r.desvios)[0]!.pontos).toEqual([{ rotulo: '1', estado: 'certo' }, { rotulo: '2', estado: 'tarde', detalhe: '100 ms' }, { rotulo: '3', estado: 'faltou' }]);
  });
  it('acorde incompleto conta como errado, mesmo na hora', () => {
    const acordes = [{ nome: 'C', notas: [60, 64, 67], tempo: 0 }, { nome: 'G', notas: [55, 59, 62], tempo: 1 }, { nome: 'F', notas: [53, 57, 60], tempo: 2 }];
    const r = avaliarAcompanhamento(60, acordes, 0, [{ t: 0, nota: 60 }, { t: 0, nota: 64 }, { t: 0, nota: 67 }, { t: 1000, nota: 55 }, { t: 1000, nota: 59 }]);
    expect(mapaDeAcordes(acordes, r.porAcorde)[0]!.pontos).toEqual([
      { rotulo: 'C', estado: 'certo' }, { rotulo: 'G', estado: 'errado', detalhe: 'nota a menos' }, { rotulo: 'F', estado: 'faltou' }]);
  });
});

describe('mapa da música', () => {
  it('só mostra as partes que precisam de treino, um ponto por compasso com o pior golpe', () => {
    const ex = { id: 'a', tipo: 'musica', instrucao: '', bpm: 60, compasso: '4/4', tempos: 16,
      partes: [{ nome: 'Verso', tempo: 0, compassos: 2 }, { nome: 'Refrão', tempo: 8, compassos: 2 }], golpes: [0, 4, 8, 12].map((tempo) => ({ tempo })) } as De<'musica'>;
    const r = avaliarMusica(60, ex.golpes, ex.partes, 0, [{ t: 0 }, { t: 4000 }, { t: 8000 }]);
    expect(mapaDaMusica(ex, r)).toEqual([{ titulo: 'Refrão, por compasso', pontos: [{ rotulo: '1', estado: 'certo' }, { rotulo: '2', estado: 'faltou' }] }]);
  });
});

describe('mapa do canto', () => {
  it('mostra a nota que ficou acima, abaixo ou sem som', () => {
    const r = avaliarCanto([[0, 5], [60, 70], [-60, -80], []], 25);
    expect(mapaDeCanto([48, 50, 52, 53], r)[0]!.pontos).toEqual([
      { rotulo: 'Dó', estado: 'certo' }, { rotulo: 'Ré', estado: 'acima' }, { rotulo: 'Mi', estado: 'abaixo' }, { rotulo: 'Fá', estado: 'faltou' }]);
  });
  it('quem canta pelo número vê o número, não o nome da nota', () => {
    const r = avaliarCanto([[0, 5], [60, 70]], 25);
    expect(mapaDeCanto([48, 52], r, [1, 3])[0]!.pontos.map((p) => p.rotulo)).toEqual(['1', '3']);
  });
});

describe('resumo', () => {
  it('conta em palavras, para quem não vê as cores', () => {
    const p = (estado: 'certo' | 'cedo' | 'faltou') => ({ rotulo: '1', estado });
    expect(resumoDoMapa([{ titulo: '', pontos: [p('certo'), p('cedo'), p('cedo'), p('faltou')] }])).toBe('1 certo, 2 adiantados, 1 faltou');
  });
});
