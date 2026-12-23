import { letraNoArranjo, type ParteMapa } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { telasDaLetra } from './telao';

const mapa = (...nomes: string[]): ParteMapa[] => nomes.map((n) => { const [parte, vezes] = n.split('*'); return { parte: parte!, vezes: Number(vezes ?? 1) }; });
const LETRA = '[Intro]\nG  D\n\n[Verso 1]\nG\nprimeiro verso\n\n[Refrão]\nC\nlinha do refrão\n\nresto do refrão\n\n[Verso 2]\nG\nsegundo verso\n\n[Refrão]\n\n[Ponte]\nEm\nsobe a ponte';
const VERSAO = mapa('Introdução', 'Verso', 'Refrão', 'Verso', 'Refrão', 'Ponte');

describe('letra na ordem do arranjo', () => {
  it('segue a ordem, as vezes e o segundo verso, com a cifra junto', () => {
    const { conteudo, fora } = letraNoArranjo(LETRA, VERSAO, mapa('Refrão', 'Verso', 'Verso', 'Ponte*4', 'Refrão*3'));
    expect(fora).toEqual([]);
    expect(conteudo).toBe('[Refrão]\nC\nlinha do refrão\n\nresto do refrão\n\n[Verso]\nG\nprimeiro verso\n\n[Verso]\nG\nsegundo verso\n\n[Ponte 4x]\nEm\nsobe a ponte\n\n[Refrão 3x]\nC\nlinha do refrão\n\nresto do refrão');
    expect(telasDaLetra(conteudo).map((t) => t.linhas[0])).toEqual(['linha do refrão', 'resto do refrão', 'primeiro verso', 'segundo verso', 'sobe a ponte', 'linha do refrão', 'resto do refrão']);
  });

  it('parte tirada sai da letra, e a que a letra não tem fica só com o nome', () => {
    expect(letraNoArranjo(LETRA, VERSAO, mapa('Verso', 'Ministração', 'Refrão')).conteudo).toBe('[Verso]\nG\nprimeiro verso\n\n[Ministração]\n\n[Refrão]\nC\nlinha do refrão\n\nresto do refrão');
  });

  it('não some com letra que o mapa da versão não conhece', () => {
    expect(letraNoArranjo(LETRA, mapa('Verso', 'Refrão'), mapa('Refrão', 'Verso'))).toEqual({ conteudo: LETRA, fora: ['Verso 2', 'Ponte'] });
    expect(letraNoArranjo('uma linha\n\n[Refrão]\noutra', mapa('Refrão'), mapa('Refrão*2')).fora).toEqual(['o começo, sem nome de parte']);
    expect(letraNoArranjo('[Refrão]\nigual\n\n[Refrão]\nigual\n\n[Verso]\nx', mapa('Refrão*2', 'Verso'), mapa('Verso', 'Refrão')).fora).toEqual([]);
  });

  it('sem mapa na versão, valem os nomes da letra; sem nenhum nome em comum, nada muda', () => {
    expect(letraNoArranjo(LETRA, [], mapa('Ponte')).conteudo).toBe('[Ponte]\nEm\nsobe a ponte');
    expect(letraNoArranjo('[Refrão]\noi', [], mapa('Verso'))).toEqual({ conteudo: '[Refrão]\noi', fora: [] });
  });
});
