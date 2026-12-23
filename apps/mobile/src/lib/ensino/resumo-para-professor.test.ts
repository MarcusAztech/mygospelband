import type { MesDePratica, PontosDaPratica, Progresso, Trilha } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { resumoParaProfessor } from './resumo-para-professor';

const mes: MesDePratica = { mes: '2026-12', dias: [{ dia: '2026-12-02', minutos: 40 }, { dia: '2026-12-05', minutos: 35 }], minutos: { aulas: 60, musicas: 15, rapidos: 0 }, antes: { dias: 0, minutos: 0 }, primeiroMes: '2026-11' };
const trilha = (instrumento: Trilha['instrumento'], ...titulos: string[]) => ({ instrumento, modulos: [{ aulas: titulos.map((titulo, i) => ({ id: `${instrumento}-${i + 1}`, titulo })) }] }) as unknown as Trilha;
const trilhas = [trilha('violao', 'Os dedos', 'O pulso', 'Trocar de acorde'), trilha('voz', 'Respirar')];
const feita = (aulaId: string, melhorNota: number, concluida = true): Progresso['aulas'][number] => ({ aulaId, melhorNota, concluida, tentativas: 1 });
const ponto: PontosDaPratica['itens'][number] = { instrumento: 'violao', area: 'tempo', nota: 62, exercicios: 9, antes: 50, treino: null };
const nada = { mes: { ...mes, dias: [] }, pontos: [], trilhas, aulas: [] };

it('conta o mês, onde a pessoa está na trilha e o que escapa', () => {
  expect(resumoParaProfessor({ mes, pontos: [ponto], trilhas, aulas: [feita('violao-1', 95), feita('violao-2', 72)] })).toBe([
    'Meu estudo de música em dezembro de 2026',
    '2 dias de prática, 1 h 15 min no total.',
    '',
    'Violão: 2 de 3 aulas concluídas. A próxima é "Trocar de acorde".',
    'Aulas com nota abaixo de 90: "O pulso" (72).',
    '',
    'Nota média dos últimos 30 dias, de 0 a 100:',
    'Tocar no tempo: 62. Subiu 12 pontos em um mês.',
    '',
    'O que você acha que eu devo treinar agora?',
  ].join('\n'));
});

it('só fala do que a pessoa já tentou, com as três notas mais baixas', () => {
  const muitas = [trilha('baixo', 'A', 'B', 'C', 'D', 'E'), trilhas[1]!];
  const texto = resumoParaProfessor({ ...nada, trilhas: muitas, aulas: [feita('baixo-1', 80), feita('baixo-2', 60, false), feita('baixo-3', 75), feita('baixo-4', 85), feita('baixo-5', 100)] })!;
  expect(texto).toContain('Baixo: 4 de 5 aulas concluídas. A próxima é "B".');
  expect(texto).toContain('Aulas com nota abaixo de 90: "B" (60), "C" (75), "A" (80).');
  expect(texto).not.toContain('Canto');
  expect(texto).not.toContain('Nota média');
});

it('trilha terminada não tem próxima, e quem não praticou não tem o que mandar', () => {
  expect(resumoParaProfessor({ ...nada, aulas: [feita('voz-1', 90)] })).toContain('Canto: 1 de 1 aula concluída.\n');
  expect(resumoParaProfessor(nada)).toBeNull();
});
