import { letraNoArranjo, mapaEscrito, partesDoAndamento, transporTexto, type ParteMapa } from '@mgb/contratos';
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

  it('sobe o tom da parte marcada em diante, nos dois jeitos de escrever a cifra', () => {
    const letra = '[Verso]\nG      D/F#   Em\num verso de exemplo\n\n[Refrão]\n[C]Outra [G7]linha [voz]';
    const arranjo: ParteMapa[] = [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1, mudaTom: 2 }, { parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 2, mudaTom: 1 }];
    const { conteudo } = letraNoArranjo(letra, mapa('Verso', 'Refrão'), arranjo);
    expect(conteudo).toBe('[Verso]\nG      D/F#   Em\num verso de exemplo\n\n[Refrão]\n[D]Outra [A7]linha [voz]\n\n[Verso]\nA      E/G#   F#m\num verso de exemplo\n\n[Refrão 2x]\n[D#]Outra [A#7]linha [voz]');
  });

  it('avisa quando não dá para saber onde o tom muda', () => {
    expect(letraNoArranjo('[Refrão]\noi', [], [{ parte: 'Verso', vezes: 1, mudaTom: 2 }])).toEqual({ conteudo: '[Refrão]\noi', fora: ['Refrão'] });
  });

  it('o acorde que cresce não gruda no seguinte', () => {
    expect(transporTexto('Bb  Eb \n[Ab]la', 0)).toBe('Bb  Eb \n[Ab]la');
    expect(transporTexto('C G F\nla la la', 1)).toBe('C# G# F#\nla la la');
    expect(mapaEscrito([{ parte: 'Refrão', vezes: 3, mudaTom: 3 }, { parte: 'Final', vezes: 1, mudaTom: -4 }])).toBe('Refrão 3x (sobe 1 tom e meio) · Final (desce 2 tons)');
    expect(partesDoAndamento([{ parte: 'Refrão', vezes: 2, mudaTom: 1, observacao: 'Forte' }]).map((p) => [p.observacao, p.mudaTom])).toEqual([['sobe meio tom · Forte', 1], ['Forte', undefined]]);
  });
});
