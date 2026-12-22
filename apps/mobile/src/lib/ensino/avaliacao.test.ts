import type { Exercicio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { avaliarCanto, avaliarCantoMusica, avaliarGolpes, avaliarMusica, avaliarRitmo, avaliarSequencia, centsDaNota, type Toque, nomeNaAula } from './avaliacao';

const toque = (nota: number, t: number): Toque => ({ tipo: 'toque', nota, t });
const solta = (nota: number, t: number): Toque => ({ tipo: 'solta', nota, t });

describe('sequência de notas', () => {
  const ex: Exercicio = { id: 'a', tipo: 'notas', instrucao: '', notas: [60, 62, 64] };
  it('sem erro vale 100', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), solta(60, 100), toque(62, 200), toque(64, 400)]);
    expect(e).toMatchObject({ terminou: true, nota: 100, passo: 3 });
  });
  it('nota errada desconta e mostra qual era', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), toque(61, 100)]);
    expect(e).toMatchObject({ terminou: false, errada: 61, alvo: [62], passo: 1 });
    expect(e.retorno).toContain('Ré');
    expect(avaliarSequencia(ex, [toque(60, 0), toque(61, 100), toque(62, 200), toque(64, 300)]).nota).toBe(75);
  });
});

describe('acorde', () => {
  const ex: Exercicio = { id: 'a', tipo: 'acorde', instrucao: '', nome: 'C', notas: [60, 64, 67] };
  it('notas juntas valem 100', () => {
    expect(avaliarSequencia(ex, [toque(64, 0), toque(60, 20), toque(67, 40)]).nota).toBe(100);
  });
  it('notas espalhadas contam com desconto', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), toque(64, 300), toque(67, 600)]);
    expect(e.terminou).toBe(true);
    expect(e.nota).toBe(92);
  });
  it('no tecladinho da tela dá para montar o acorde uma nota por vez', () => {
    const tela = (tipo: 'toque' | 'solta', nota: number, t: number): Toque => ({ tipo, nota, t, tela: true });
    const e = avaliarSequencia(ex, [tela('toque', 60, 0), tela('solta', 60, 80), tela('toque', 64, 900), tela('solta', 64, 950), tela('toque', 67, 1800)]);
    expect(e).toMatchObject({ terminou: true, nota: 100 });
  });
  describe('na troca de acorde, a tecla que se repete pode ficar presa', () => {
    const prog = { id: 'p', tipo: 'progressao' as const, instrucao: '', acordes: [{ nome: 'Gsus4', notas: [55, 60, 62] }, { nome: 'G', notas: [55, 59, 62] }] };
    const sus = [toque(55, 0), toque(60, 10), toque(62, 20)];
    it('só o dedo que muda precisa tocar', () => {
      expect(avaliarSequencia(prog, [...sus, solta(60, 900), toque(59, 1000)])).toMatchObject({ terminou: true, nota: 100 });
    });
    it('quem soltou precisa tocar de novo', () => {
      expect(avaliarSequencia(prog, [...sus, solta(62, 800), solta(60, 900), toque(59, 1000)])).toMatchObject({ terminou: false, passo: 1, acertadas: [55, 59] });
    });
    it('as teclas novas ainda precisam chegar juntas', () => {
      expect(avaliarSequencia(prog, [...sus, solta(60, 800), solta(62, 800), toque(59, 1000), toque(62, 1600)])).toMatchObject({ terminou: true, nota: 92 });
    });
    it('no violão cada acorde é tocado inteiro', () => {
      const cifras = { id: 'c', tipo: 'cifras' as const, instrucao: '', afinacao: [55, 60, 62, 64], acordes: [{ nome: 'x', casas: [0, 0, 0, null] }, { nome: 'y', casas: [0, 0, null, 0] }] };
      expect(avaliarSequencia(cifras, [...sus, toque(64, 1000)]).terminou).toBe(false);
    });
  });
  it('soltar antes de completar desmonta o acorde', () => {
    const e = avaliarSequencia(ex, [toque(60, 0), solta(60, 50), toque(64, 60), toque(67, 70)]);
    expect(e.terminou).toBe(false);
    expect(e.acertadas).toEqual([64, 67]);
  });
});

describe('ritmo', () => {
  it('no tempo vale 100; adiantado é apontado', () => {
    const certos = [0, 1, 2, 3].map((i) => toque(60, 1000 + i * 1000));
    expect(avaliarRitmo(60, 4, 1000, certos, 60).nota).toBe(100);
    const adiantados = [0, 1, 2, 3].map((i) => toque(60, 1000 + i * 1000 - 120));
    const r = avaliarRitmo(60, 4, 1000, adiantados, 60);
    expect(r.tendenciaMs).toBe(-120);
    expect(r.nota).toBe(80);
    expect(r.retorno).toContain('adiantou');
  });
  it('batida sem toque conta como erro', () => {
    expect(avaliarRitmo(60, 4, 0, [toque(60, 0)], 60).acertos).toBe(1);
  });
});

describe('canto', () => {
  it('cents ignoram a oitava', () => {
    expect(Math.round(centsDaNota(261.63, 48))).toBe(0);
    expect(Math.round(centsDaNota(440, 69))).toBe(0);
    expect(Math.round(centsDaNota(440 * 2 ** (30 / 1200), 57))).toBe(30);
  });
  it('nota é a fatia dentro da tolerância', () => {
    expect(avaliarCanto([[0, 10, 80, -5]], 50).nota).toBe(75);
    expect(avaliarCanto([[]], 50).retorno).toContain('microfone');
  });
});

const VIOLAO = [40, 45, 50, 55, 59, 64];

describe('cordas', () => {
  const ex: Exercicio = { id: 'a', tipo: 'cordas', instrucao: '', afinacao: VIOLAO, notas: [{ corda: 6, casa: 0 }, { corda: 5, casa: 3 }] };
  it('corda e casa viram a nota certa (corda 6 é a mais grossa)', () => {
    expect(avaliarSequencia(ex, []).alvo).toEqual([40]);
    expect(avaliarSequencia(ex, [toque(40, 0), toque(48, 500)])).toMatchObject({ terminou: true, nota: 100 });
  });
  it('nota certa em outra oitava é erro, com explicação própria', () => {
    const e = avaliarSequencia(ex, [toque(64, 0)]);
    expect(e.passo).toBe(0);
    expect(e.retorno).toContain('oitava');
  });
});

describe('cifras', () => {
  const ex: Exercicio = { id: 'a', tipo: 'cifras', instrucao: '', afinacao: VIOLAO, acordes: [
    { nome: 'Em', casas: [0, 2, 2, 0, 0, 0] }, { nome: 'D', casas: [null, null, 0, 2, 3, 2] },
  ] };
  it('o alvo são as notas das cordas que soam', () => {
    expect(avaliarSequencia(ex, []).alvo).toEqual([40, 47, 52, 55, 59, 64]);
  });
  it('outro acorde ouvido pelo microfone conta como erro e diz qual soou', () => {
    const e = avaliarSequencia(ex, [{ tipo: 'toque', nota: -1, t: 0, acordeOuvido: 'G' }]);
    expect(e).toMatchObject({ passo: 0, errada: null });
    expect(e.retorno).toContain('G');
    const fim = [...[40, 47, 52, 55, 59, 64], ...[50, 57, 62, 66]].map((n) => toque(n, 100));
    expect(avaliarSequencia(ex, [{ tipo: 'toque', nota: -1, t: 0, acordeOuvido: 'G' }, ...fim])).toMatchObject({ terminou: true, nota: 67 });
  });
});

describe('golpes no tempo (batida e levada)', () => {
  const levada = [{ tempo: 0, peca: 'bumbo' as const }, { tempo: 0, peca: 'chimbal' as const }, { tempo: 1, peca: 'caixa' as const }];
  it('tudo no lugar vale 100', () => {
    const r = avaliarGolpes(60, levada, 1000, [{ t: 1000, peca: 'bumbo' }, { t: 1010, peca: 'chimbal' }, { t: 1990, peca: 'caixa' }]);
    expect(r).toMatchObject({ nota: 100, acertos: 3, sobras: 0 });
  });
  it('sem tocar nada vale 0', () => {
    expect(avaliarGolpes(60, levada, 0, []).nota).toBe(0);
  });
  it('peça trocada não conta e ainda sobra', () => {
    const r = avaliarGolpes(60, levada, 0, [{ t: 0, peca: 'bumbo' }, { t: 0, peca: 'chimbal' }, { t: 1000, peca: 'bumbo' }]);
    expect(r).toMatchObject({ acertos: 2, sobras: 1 });
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('caixa');
  });
  it('um toque só não serve para dois golpes', () => {
    expect(avaliarGolpes(120, [{ tempo: 0 }, { tempo: 0.5 }], 0, [{ t: 125 }]).acertos).toBe(1);
  });
  it('bater sem parar não passa', () => {
    const metralhadora = Array.from({ length: 80 }, (_, i) => ({ t: i * 50 }));
    expect(avaliarGolpes(60, [{ tempo: 0 }, { tempo: 1 }, { tempo: 2 }, { tempo: 3 }], 0, metralhadora).nota).toBe(0);
  });
  it('toques da contagem, antes do início, não contam', () => {
    expect(avaliarGolpes(60, [{ tempo: 0 }], 4000, [{ t: 1000 }, { t: 2000 }, { t: 4000 }])).toMatchObject({ nota: 100, sobras: 0 });
  });
  it('adianta 100 ms: aponta a tendência', () => {
    const r = avaliarGolpes(60, [{ tempo: 0 }, { tempo: 1 }], 1000, [{ t: 900 }, { t: 1900 }]);
    expect(r.nota).toBe(70);
    expect(r.retorno).toContain('adiantou');
  });
  it('pelo microfone, desconta o atraso constante do aparelho, mas não a irregularidade', () => {
    const golpes = [0, 1, 2, 3].map((tempo) => ({ tempo }));
    const atrasado = golpes.map((g) => ({ t: g.tempo * 1000 + 90 }));
    expect(avaliarGolpes(60, golpes, 0, atrasado, true).nota).toBe(100);
    const torto = [0, 1130, 2000, 3130].map((t) => ({ t }));
    expect(avaliarGolpes(60, golpes, 0, torto, true).nota).toBeLessThan(100);
  });
});

describe('a nota não esconde uma peça que faltou', () => {
  // Dois compassos de levada a 60 bpm: chimbal em toda colcheia, bumbo no 1 e no 3, caixa no 2 e no 4.
  const chimbal = Array.from({ length: 16 }, (_, i) => ({ tempo: i / 2, peca: 'chimbal' as const }));
  const bumbo = [0, 2, 4, 6].map((tempo) => ({ tempo, peca: 'bumbo' as const }));
  const caixa = [1, 3, 5, 7].map((tempo) => ({ tempo, peca: 'caixa' as const }));
  const levada = [...chimbal, ...bumbo, ...caixa];
  const tocar = (golpes: { tempo: number; peca: 'chimbal' | 'bumbo' | 'caixa' | 'prato' }[]) =>
    avaliarGolpes(60, levada, 0, golpes.map((g) => ({ t: g.tempo * 1000, peca: g.peca })));

  it('sem nenhum bumbo não passa, mesmo com o resto perfeito, e diz qual peça faltou', () => {
    const r = tocar([...chimbal, ...caixa]);
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('bumbo');
  });
  it('fala da peça mais fraca, não da que perdeu mais golpes', () => {
    const r = tocar([...chimbal.slice(5), ...bumbo]);
    expect(r.retorno).toContain('caixa');
  });
  it('bumbo sempre no lugar errado não passa', () => {
    const r = tocar([...chimbal, ...caixa, ...bumbo.map((g) => ({ ...g, tempo: g.tempo + 0.5 }))]);
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('bumbo');
  });
  it('acertar metade de cada peça ainda deixa passar, e perder um golpe não muda a nota de antes', () => {
    expect(tocar([...chimbal, ...caixa, ...bumbo.slice(2)]).nota).toBe(70);
    expect(tocar([...chimbal, ...caixa, ...bumbo.slice(1)]).nota).toBe(95);
  });
  it('peça de um golpe só, como o prato do fim, não derruba a nota', () => {
    const comPrato = [...levada, { tempo: 8, peca: 'prato' as const }];
    expect(avaliarGolpes(60, comPrato, 0, levada.map((g) => ({ t: g.tempo * 1000, peca: g.peca }))).nota).toBe(96);
  });
  it('semicolcheias que não saíram não passam, mesmo com os tempos certos', () => {
    const golpes = [0, 1, 1.75, 2, 3, 4, 5, 5.75, 6, 7].map((tempo) => ({ tempo }));
    const r = avaliarGolpes(60, golpes, 0, golpes.filter((g) => Number.isInteger(g.tempo)).map((g) => ({ t: g.tempo * 1000 })));
    expect(r.nota).toBeLessThan(70);
    expect(r.retorno).toContain('"um i e a"');
  });
});

describe('música inteira', () => {
  // 60 bpm, 4/4: um golpe por compasso, 4 s cada. Verso de 0 a 16 s e ponte de 16 a 32 s.
  const golpes = Array.from({ length: 8 }, (_, i) => ({ tempo: i * 4 }));
  const partes = [{ nome: 'Verso', tempo: 0 }, { nome: 'Ponte', tempo: 16 }];
  const avaliar = (toques: number[], microfone = false) => avaliarMusica(60, golpes, partes, 0, toques.map((t) => ({ t })), microfone);
  const certo = golpes.map((g) => g.tempo * 1000);

  it('dá nota por parte e não desconta o que a pessoa toca a mais', () => {
    const r = avaliar(certo.flatMap((t) => [t, t + 1000, t + 1500, t + 3000]));
    expect(r.nota).toBe(100);
    expect(r.porParte).toEqual([{ nome: 'Verso', nota: 100 }, { nome: 'Ponte', nota: 100 }]);
  });
  it('aponta a parte mais fraca', () => {
    const r = avaliar(certo.map((t) => (t >= 16000 ? t + 120 : t)));
    expect(r.porParte.map((p) => p.nota)).toEqual([100, 60]);
    expect(r.retorno).toContain('Ponte');
  });
  it('parte em que a pessoa não tocou nada fica fora da conta', () => {
    const r = avaliar(certo.slice(0, 4));
    expect(r).toMatchObject({ nota: 100, porParte: [{ nota: 100 }, { nome: 'Ponte', nota: null }] });
  });
  it('quem para no meio não ouve que a música está pronta', () => {
    const toques = certo.slice(0, 4).map((t) => ({ t }));
    expect(avaliarMusica(60, golpes.slice(0, 4), partes.slice(0, 1), 0, toques, false, true)).toMatchObject({ nota: 100, retorno: expect.stringContaining('Até aqui') });
    expect(avaliar(certo).retorno).toContain('Do começo ao fim');
  });
  it('com uma batida, faltar golpe não vira conversa de tempo 1', () => {
    const batida = Array.from({ length: 16 }, (_, i) => ({ tempo: i }));
    const r = avaliarMusica(60, batida, [{ nome: 'Verso', tempo: 0 }], 0, batida.filter((g) => g.tempo % 2 === 0).map((g) => ({ t: g.tempo * 1000 })));
    expect(r.nota).toBe(50);
    expect(r.retorno).toContain('faltaram golpes');
  });
  it('na bateria, uma peça que não saiu segura a nota da parte e a geral, e o Tico diz qual', () => {
    // Dois compassos por parte: chimbal em toda colcheia, bumbo no 1 e no 3, caixa no 2 e no 4.
    const levada = [...Array.from({ length: 32 }, (_, i) => ({ tempo: i / 2, peca: 'chimbal' as const })),
      ...Array.from({ length: 16 }, (_, i) => ({ tempo: i, peca: i % 2 ? 'caixa' as const : 'bumbo' as const }))];
    const duas = [{ nome: 'Verso', tempo: 0 }, { nome: 'Refrão', tempo: 8 }];
    const tocar = (deixa: (g: (typeof levada)[number]) => boolean) =>
      avaliarMusica(60, levada, duas, 0, levada.filter((g) => !deixa(g)).map((g) => ({ t: g.tempo * 1000, peca: g.peca })));
    const semBumbo = tocar((g) => g.peca === 'bumbo');
    expect(semBumbo.nota).toBe(20);
    expect(semBumbo.porParte.map((p) => p.nota)).toEqual([20, 20]);
    const soNoRefrao = tocar((g) => g.peca === 'bumbo' && g.tempo >= 8);
    expect(soNoRefrao.porParte.map((p) => p.nota)).toEqual([100, 20]);
    expect(soNoRefrao.nota).toBe(70);
    expect(soNoRefrao.retorno).toContain('Refrão');
    expect(soNoRefrao.retorno).toContain('do bumbo');
    expect(tocar(() => false).nota).toBe(100);
  });
  it('sem tocar nada vale 0', () => {
    expect(avaliar([])).toMatchObject({ nota: 0, retorno: expect.stringContaining('Não ouvi') });
  });
  it('pelo microfone, desconta o atraso constante do aparelho, não o de uma parte só', () => {
    expect(avaliar(certo.map((t) => t + 90), true).nota).toBe(100);
    const r = avaliar([...certo.slice(0, 4), ...certo.slice(4).map((t) => t + 120)], true);
    expect(r.porParte[1]!.nota!).toBeLessThan(100);
  });
});

describe('cantar a música inteira', () => {
  const escala = [0, 2, 4, 5, 7, 9, 11]; // Dó maior
  const partes = [{ nome: 'Verso', tempo: 0 }, { nome: 'Refrão', tempo: 8 }];
  const bpm = 120; // o refrão começa em 4 s
  /** Leituras a cada 16 ms de uma nota segurada; `treme` é a largura do vibrato em semitons. */
  const nota = (de: number, dura: number, midi: number, treme = 0) => Array.from({ length: Math.round(dura / 16) }, (_, i) => {
    const t = de + i * 16;
    return { t, hz: 440 * 2 ** ((midi + treme * Math.sin((2 * Math.PI * 5.5 * t) / 1000) - 69) / 12) };
  });
  const avaliar = (leituras: { t: number; hz: number }[], parou = false) => avaliarCantoMusica(bpm, partes, escala, 0, leituras, parou);

  it('nota do tom vale 100 em qualquer oitava, com ou sem vibrato', () => {
    const r = avaliar([...nota(100, 1000, 60), ...nota(1200, 1000, 76, 0.4), ...nota(4500, 1000, 55)]);
    expect(r.porParte).toEqual([{ nome: 'Verso', nota: 100 }, { nome: 'Refrão', nota: 100 }]);
    expect(r.nota).toBe(100);
  });

  it('nota fora da escala derruba só a parte dela', () => {
    const r = avaliar([...nota(100, 1000, 60), ...nota(4500, 1000, 61)]);
    expect(r.porParte.map((p) => p.nota)).toEqual([100, 0]);
    expect(r.retorno).toContain('Refrão');
  });

  it('diz se a voz ficou acima ou abaixo', () => {
    expect(avaliar(nota(100, 2000, 60.35)).retorno).toContain('acima');
    expect(avaliar(nota(100, 2000, 59.65)).retorno).toContain('abaixo');
  });

  it('passagem rápida entre duas notas e erro de oitava do microfone não descontam', () => {
    const sobe = Array.from({ length: 5 }, (_, i) => nota(1100 + i * 16, 16, 60 + i * 0.4)[0]!);
    const oitava = nota(1600, 48, 74);
    const r = avaliar([...nota(100, 1000, 60), ...sobe, ...nota(1180, 420, 62), ...oitava, ...nota(1648, 500, 62)]);
    expect(r.nota).toBe(100);
  });

  it('parte sem canto fica fora da conta, e silêncio não ganha nota', () => {
    expect(avaliar(nota(100, 1000, 60)).porParte[1]!.nota).toBeNull();
    const nada = avaliar([]);
    expect(nada.nota).toBe(0);
    expect(nada.retorno).toContain('Não ouvi');
  });

  it('o que soou na contagem não entra, e parar no meio não ganha elogio de música completa', () => {
    expect(avaliar(nota(-1500, 1000, 61)).nota).toBe(0);
    expect(avaliar(nota(100, 1000, 60), true).retorno).toContain('Até aqui');
  });
});

describe('semicolcheias', () => {
  // Colcheia pontuada a 76 bpm: o andamento mais rápido das aulas de semicolcheia.
  const BPM = 76;
  const golpes = [0, 0.75, 1.5, 2.25, 3, 3.5].map((tempo) => ({ tempo }));
  const tocar = (tempos: number[]) => avaliarGolpes(BPM, golpes, 0, tempos.map((t) => ({ t: (t * 60_000) / BPM })));
  it('quem toca o desenho certo tira 100, e quem arredonda para colcheias não passa', () => {
    expect(tocar(golpes.map((g) => g.tempo)).nota).toBe(100);
    expect(tocar([0, 0.5, 1.5, 2, 3, 3.5]).nota).toBeLessThan(70);
    expect(tocar([0, 1, 1.5, 2.5, 3, 3.5]).nota).toBeLessThan(70);
  });
});

describe('nome da nota nas aulas', () => {
  it('é sempre com sustenido, como o texto delas diz: Ré# no B7 e Sol# no E', () => {
    expect([63, 56, 70, 66, 61, 60].map(nomeNaAula)).toEqual(['Ré#', 'Sol#', 'Lá#', 'Fá#', 'Dó#', 'Dó']);
  });
});
