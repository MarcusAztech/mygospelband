import type { Aula, Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { apostila, folhaDaAula } from './folha-da-aula';

const VIOLAO = [40, 45, 50, 55, 59, 64];
const aula = (...exercicios: Exercicio[]): Aula => ({ id: 'violao-1-3', titulo: 'As primeiras casas', minutos: 7, teoria: ['Casa é o espaço <entre> dois trastes.'], dica: 'Chegue perto do traste.', exercicios });
const comum = { id: 'a', instrucao: 'Toque assim.' };
/** O texto de cada linha da grade, casa por casa. */
const grades = (h: string) => [...h.matchAll(/<table class="grade">(.*?)<\/table>/gs)].map((t) => [...t[1]!.matchAll(/<tr>(.*?)<\/tr>/gs)].map((l) => [...l[1]!.matchAll(/<t[hd][^>]*>(.*?)<\/t[hd]>/g)].map((c) => c[1]).join('|')));

describe('folha da aula para imprimir', () => {
  it('leva o título, a explicação, a dica e cada exercício, sem deixar texto virar código', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'notas', notas: [60, 63, 67] }));
    expect(h).toContain('<title>Aula - As primeiras casas</title>');
    expect(h).toContain('Casa é o espaço &#60;entre&#62; dois trastes.');
    expect(h).toContain('Chegue perto do traste.');
    expect(h).toContain('Toque assim.');
    // As aulas escrevem em sustenido.
    expect(h).toContain('Dó · Ré# · Sol');
  });

  it('acorde do teclado traz os dedos', () => {
    expect(folhaDaAula(aula({ ...comum, tipo: 'acorde', nome: 'C', notas: [60, 64, 67] }))).toContain('Dedos: 1, 3 e 5 na mão direita');
  });

  it('nota no braço vira tablatura, com a corda mais fina em cima', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'cordas', afinacao: VIOLAO, notas: [{ corda: 5, casa: 3 }, { corda: 4, casa: 0 }, { corda: 1, casa: 12 }] }));
    const tab = h.match(/<pre>(.*?)<\/pre>/s)![1]!.split('\n');
    expect(tab).toEqual([
      'Mi  |-------12-|', 'Si  |----------|', 'Sol |----------|', 'Ré  |----0-----|', 'Lá  |-3--------|', 'Mi  |----------|',
    ]);
  });

  it('embaixo da tablatura vai o dedo de cada nota, quando a mão não precisa andar', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'cordas', afinacao: VIOLAO, notas: [{ corda: 1, casa: 0 }, { corda: 1, casa: 7 }, { corda: 1, casa: 10 }] }));
    expect(h).toContain('Dedo     1  4  \n'.trimEnd());
    expect(h).toContain('1 é o indicador e 4 é o mindinho');
  });

  it('frase comprida continua em outra tablatura', () => {
    const notas = Array.from({ length: 20 }, () => ({ corda: 1, casa: 1 }));
    expect(folhaDaAula(aula({ ...comum, tipo: 'cordas', afinacao: VIOLAO, notas })).match(/<pre>/g)).toHaveLength(2);
  });

  it('notas e acordes do teclado vêm desenhados nas teclas; no canto, só os nomes', () => {
    expect(folhaDaAula(aula({ ...comum, tipo: 'notas', notas: [60, 62] }))).toContain('<svg class="teclas"');
    expect(folhaDaAula(aula({ ...comum, tipo: 'acorde', nome: 'C', notas: [60, 64, 67] }))).toContain('<svg class="teclas"');
    expect(folhaDaAula(aula({ ...comum, tipo: 'cantar', notas: [60, 62], toleranciaCents: 40, segundosPorNota: 1 }))).not.toContain('<svg');
  });
  it('nas notas do teclado, diz a mão e põe o dedo em cada tecla', () => {
    const folha = folhaDaAula(aula({ ...comum, tipo: 'notas', notas: [48, 50, 52, 53, 55] }));
    expect(folha).toContain('class="dedo"');
    expect(folha).toContain('Com a mão esquerda.');
  });
  it('acorde do violão vem desenhado; no baixo, escrito corda por corda', () => {
    const violao = folhaDaAula(aula({ ...comum, tipo: 'cifras', afinacao: VIOLAO, acordes: [{ nome: 'Em', casas: [0, 2, 2, 0, 0, 0] }] }));
    expect(violao).toContain('<figure>Em<svg');
    const baixo = folhaDaAula(aula({ ...comum, tipo: 'cifras', afinacao: [28, 33, 38, 43], acordes: [{ nome: 'E', casas: [0, 2, null, null] }] }));
    expect(baixo).toContain('E: Mi 0 · Lá 2');
  });

  it('levada vira grade, e compasso repetido aparece uma vez só', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'levada', bpm: 60, tempos: 8, golpes: [0, 4].flatMap((t) => [{ tempo: t, peca: 'bumbo' as const }, { tempo: t, peca: 'chimbal' as const }, { tempo: t + 1.5, peca: 'chimbal' as const }]) }));
    expect(grades(h)).toEqual([['Chimbal|D|||D||||', 'Bumbo|●|||||||', '|1|e|2|e|3|e|4|e']]);
    expect(h).toContain('60 BPM, em 4/4');
    expect(h).toContain('Repita: 2 compassos iguais.');
    expect(h).toContain('D é a mão direita, E é a esquerda e ● é o pé');
  });

  it('compassos diferentes vêm um embaixo do outro, com o sentido da mão', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'batida', bpm: 70, tempos: 6, compasso: '3/4', golpes: [{ tempo: 0, sentido: 'baixo' }, { tempo: 3, sentido: 'baixo' }, { tempo: 3.5, sentido: 'cima' }] }));
    expect(grades(h).map((g) => g[0])).toEqual(['Mão|↓|||||', 'Mão|↓|↑||||']);
    expect(h).not.toContain('Repita');
  });

  it('no teclado, mostra as notas de cada acorde e onde ele troca', () => {
    const h = folhaDaAula(aula({ ...comum, tipo: 'acompanhar', bpm: 70, tempos: 8, acordes: [{ nome: 'C', notas: [60, 64, 67], tempo: 0 }, { nome: 'G', notas: [55, 59, 62], tempo: 4 }] }));
    expect(h).toContain('C: Dó · Mi · Sol');
    expect(grades(h).map((g) => g[0])).toEqual(['Acorde|C|||||||', 'Acorde|G|||||||']);
  });
});

describe('apostila de várias aulas', () => {
  const uma = aula({ ...comum, tipo: 'notas', notas: [60] });
  const trilha = { titulo: 'Violão na igreja', modulos: [{ titulo: 'Primeiros <sons>', aulas: [uma, { ...uma, titulo: 'Outra aula' }] }, { titulo: 'Acordes', aulas: [{ ...uma, titulo: 'Em' }] }] };

  it('traz a lista das aulas e depois cada uma numa folha', () => {
    const h = apostila(trilha, false);
    expect(h).toContain('<title>Apostila - Violão na igreja</title>');
    expect(h).toContain('Primeiros &#60;sons&#62;');
    expect([...h.matchAll(/<article>.*?<h1>(.*?)<\/h1>/gs)].map((m) => m[1])).toEqual(['As primeiras casas', 'Outra aula', 'Em']);
    expect(h.match(/id="imprimir"/g)).toHaveLength(1);
    expect(h).not.toContain('Parecer do professor');
  });

  it('para o professor revisar, cada aula ganha lugar para o parecer e o código dela, sem os dias para marcar', () => {
    const h = apostila(trilha, true);
    expect(h.match(/Parecer do professor/g)).toHaveLength(3);
    expect(h).toContain('violao-1-3');
    expect(h).not.toContain('Marque cada dia');
  });
});
