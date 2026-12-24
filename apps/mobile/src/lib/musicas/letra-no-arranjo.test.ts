import { letraDoRepertorio, letraNoArranjo, mapaEscrito, partesDoAndamento, semitonsEntre, subirTom, transporTexto, type Letra, type ParteMapa } from '@mgb/contratos';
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
    expect(letraNoArranjo(LETRA, mapa('Verso', 'Refrão'), mapa('Refrão', 'Verso'))).toEqual({ conteudo: LETRA, fora: ['Verso 2', 'Ponte'], tom: null });
    expect(letraNoArranjo('uma linha\n\n[Refrão]\noutra', mapa('Refrão'), mapa('Refrão*2')).fora).toEqual(['o começo, sem nome de parte']);
    expect(letraNoArranjo('[Refrão]\nigual\n\n[Refrão]\nigual\n\n[Verso]\nx', mapa('Refrão*2', 'Verso'), mapa('Verso', 'Refrão')).fora).toEqual([]);
  });

  it('sem mapa na versão, valem os nomes da letra; sem nenhum nome em comum, nada muda', () => {
    expect(letraNoArranjo(LETRA, [], mapa('Ponte')).conteudo).toBe('[Ponte]\nEm\nsobe a ponte');
    expect(letraNoArranjo('[Refrão]\noi', [], mapa('Verso'))).toEqual({ conteudo: '[Refrão]\noi', fora: [], tom: null });
  });

  it('sobe o tom da parte marcada em diante, nos dois jeitos de escrever a cifra', () => {
    const letra = '[Verso]\nG      D/F#   Em\num verso de exemplo\n\n[Refrão]\n[C]Outra [G7]linha [voz]';
    const arranjo: ParteMapa[] = [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1, mudaTom: 2 }, { parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 2, mudaTom: 1 }];
    const { conteudo } = letraNoArranjo(letra, mapa('Verso', 'Refrão'), arranjo);
    expect(conteudo).toBe('[Verso]\nG      D/F#   Em\num verso de exemplo\n\n[Refrão]\n[D]Outra [A7]linha [voz]\n\n[Verso]\nA      E/G#   F#m\num verso de exemplo\n\n[Refrão 2x]\n[D#]Outra [A#7]linha [voz]');
  });

  it('avisa quando não dá para saber onde o tom muda', () => {
    expect(letraNoArranjo('[Refrão]\noi', [], [{ parte: 'Verso', vezes: 1, mudaTom: 2 }])).toEqual({ conteudo: '[Refrão]\noi', fora: ['Refrão'], tom: null });
  });

  it('o acorde que cresce não gruda no seguinte', () => {
    expect(transporTexto('Bb  Eb \n[Ab]la', 0)).toBe('Bb  Eb \n[Ab]la');
    expect(transporTexto('C G F\nla la la', 1)).toBe('C# G# F#\nla la la');
    expect(mapaEscrito([{ parte: 'Refrão', vezes: 3, mudaTom: 3 }, { parte: 'Final', vezes: 1, mudaTom: -4 }])).toBe('Refrão 3x (sobe 1 tom e meio) · Final (desce 2 tons)');
    expect(partesDoAndamento([{ parte: 'Refrão', vezes: 2, mudaTom: 1, observacao: 'Forte' }]).map((p) => [p.observacao, p.mudaTom])).toEqual([['sobe meio tom · Forte', 1], ['Forte', undefined]]);
  });

  it('cada parte fica escrita do jeito do tom dela, e a letra já vem no tom do culto', () => {
    const letra = '[Verso]\nG  C\noi\n\n[Refrão]\nC  D\nai';
    const sobe: ParteMapa[] = [{ parte: 'Verso', vezes: 1 }, { parte: 'Refrão', vezes: 1, mudaTom: 3 }];
    // De G para D; no refrão sobe para F, que se escreve com bemol.
    expect(letraNoArranjo(letra, [], sobe, { letra: 'G', culto: 'D' })).toEqual({ conteudo: '[Verso]\nD  G\noi\n\n[Refrão]\nBb C\nai', fora: [], tom: 'D' });
    // Sem mudança de tom no meio, cada tela leva a letra para o tom do culto, como sempre.
    expect(letraNoArranjo(letra, [], [{ parte: 'Refrão', vezes: 1 }], { letra: 'G', culto: 'D' })).toMatchObject({ conteudo: '[Refrão]\nC  D\nai', tom: 'G' });
    // Maior e menor não se comparam: fica no tom da letra.
    expect(letraNoArranjo(letra, [], sobe, { letra: 'G', culto: 'Dm' })).toMatchObject({ tom: 'G' });
  });

  it('dá ao tom o nome que se usa', () => {
    expect([1, 2, 3, 4].map((n) => subirTom('G', n))).toEqual(['Ab', 'A', 'Bb', 'B']);
    expect([subirTom('F', 1), subirTom('Am', 1), subirTom('Bb', 2), subirTom('Bb', 0), subirTom(null, 2)]).toEqual(['F#', 'Bbm', 'C', 'Bb', null]);
    expect([semitonsEntre('Bb', 'C'), semitonsEntre('A#', 'Bb'), semitonsEntre('G', 'Gm'), semitonsEntre('G', null)]).toEqual([2, 0, null, null]);
  });

  it('a mesma versão duas vezes no repertório só segue o arranjo se for o mesmo nas duas', () => {
    const letra = { versaoId: 'v', musicaId: 'm', conteudo: '[Verso]\nG\noi\n\n[Refrão]\nC\nai', tom: 'G', origem: 'composicao_propria', detalheOrigem: '', retirada: null } as unknown as Letra;
    const arranjo: ParteMapa[] = [{ parte: 'Refrão', vezes: 1 }, { parte: 'Verso', vezes: 1, mudaTom: 2 }];
    expect(letraDoRepertorio(letra, [], [{ arranjo, tom: 'D' }])).toMatchObject({ tom: 'D', conteudo: '[Refrão]\nG\nai\n\n[Verso]\nE\noi' });
    expect(letraDoRepertorio(letra, [], [{ arranjo, tom: 'D' }, { arranjo, tom: 'A' }])).toMatchObject({ tom: 'G', conteudo: '[Refrão]\nC\nai\n\n[Verso]\nA\noi' });
    expect(letraDoRepertorio(letra, [], [{ arranjo, tom: 'D' }, { arranjo: null, tom: 'D' }])).toBe(letra);
    expect(letraDoRepertorio(letra, [], [])).toBe(letra);
  });
});
