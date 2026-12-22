import { avisoDaVoz, comecarAndamento, fimDoAndamento, irParaParte, ondeEsta, partesDoAndamento, pulsosEntre, segurarParte, type Andamento, type ParteMapa } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';

// 120 BPM em 4/4: pulso de 500 ms, compasso de 2 s.
const versao = (mapa: ParteMapa[], mais: object = {}) => ({ bpm: 120, compasso: '4/4', mapa, ...mais }) as never;
const MAPA: ParteMapa[] = [{ parte: 'Verso', vezes: 1, compassos: 4 }, { parte: 'Refrão', vezes: 2, compassos: 2 }, { parte: 'Ponte', vezes: 1, compassos: 4 }];
const comecar = (mapa = MAPA, mais = {}, parte = 0) => ({ ...comecarAndamento({ ordem: 1, titulo: 'X', versao: versao(mapa, mais) }, parte, 0)!, inicio: 10_000 });
const parteEm = (a: Andamento, t: number) => { const l = ondeEsta(a, t); return l.fase === 'fim' ? 'fim' : l.parte; };

describe('o plano da música', () => {
  it('abre as repetições e aceita mapa sem compassos ou sem mapa', () => {
    expect(partesDoAndamento(MAPA).map((p) => [p.nome, p.vez])).toEqual([['Verso', undefined], ['Refrão', 1], ['Refrão', 2], ['Ponte', undefined]]);
    expect(partesDoAndamento([])).toEqual([{ nome: 'Música', compassos: null }]);
    expect(comecarAndamento({ ordem: 1, titulo: 'X', versao: versao(MAPA, { bpm: null }) }, 0, 0)).toBeNull();
  });

  it('conta um compasso antes, ou dois quando ele é curto', () => {
    expect(comecarAndamento({ ordem: 1, titulo: 'X', versao: versao(MAPA) }, 0, 0)!.inicio).toBe(2700);
    expect(comecarAndamento({ ordem: 1, titulo: 'X', versao: versao(MAPA, { compasso: '6/8' }) }, 0, 0)).toMatchObject({ contagem: 2, inicio: 2700 });
  });

  it('diz a parte, o compasso e o tempo de cada hora', () => {
    const a = comecar();
    expect(ondeEsta(a, 8000)).toMatchObject({ fase: 'contagem', faltam: 4, pulso: 0 });
    expect(ondeEsta(a, 9999)).toMatchObject({ fase: 'contagem', faltam: 1, pulso: 3 });
    expect(ondeEsta(a, 10_000)).toMatchObject({ fase: 'tocando', parte: 0, compasso: 0, pulso: 0, depois: 1, fim: 18_000 });
    expect(ondeEsta(a, 13_600)).toMatchObject({ parte: 0, compasso: 1, pulso: 3 });
    expect([18_000, 21_999, 22_000, 26_000, 34_000].map((t) => parteEm(a, t))).toEqual([1, 1, 2, 3, 'fim']);
    expect(fimDoAndamento(a)).toBe(34_000);
  });

  it('BPM quebrado não perde o primeiro tempo por causa da vírgula', () => {
    const a = comecar([{ parte: 'A', vezes: 16, compassos: 7 }], { bpm: 73 });
    const compasso = (60_000 / 73) * 4;
    for (let i = 0; i < 16; i += 1) expect(ondeEsta(a, a.inicio + i * 7 * compasso)).toMatchObject({ parte: i, compasso: 0, pulso: 0 });
  });
});

describe('mudar no meio da música', () => {
  it('a parte pedida entra quando a atual acaba, e a música segue dali', () => {
    const a = irParaParte(comecar(), 3, 12_000)!;
    expect([12_000, 17_999, 18_000, 25_999, 26_000].map((t) => parteEm(a, t))).toEqual([0, 0, 3, 3, 'fim']);
  });

  it('repetir a parte atual e voltar para trás também valem', () => {
    const a = irParaParte(comecar(), 1, 19_000)!;
    expect([19_000, 22_000, 26_000, 30_000].map((t) => parteEm(a, t))).toEqual([1, 1, 2, 3]);
  });

  it('pedido em cima da hora vale para a parte que está entrando, sem dar pulo em ninguém', () => {
    const a = irParaParte(comecar(), 0, 17_900)!;
    expect([17_999, 18_000, 22_000].map((t) => parteEm(a, Math.max(t, a.inicio)))).toEqual([1, 1, 0]);
  });

  it('segurar repete até soltar; ao soltar, termina a passada e segue o que vinha', () => {
    const a = segurarParte(comecar(), true, 19_000)!;
    expect([19_000, 23_000, 27_000, 99_000].map((t) => parteEm(a, t))).toEqual([1, 1, 1, 1]);
    expect(fimDoAndamento(a)).toBeNull();
    const b = segurarParte(a, false, 27_000)!;
    expect([27_000, 29_999, 30_000, 34_000].map((t) => parteEm(b, t))).toEqual([1, 1, 2, 3]);
  });

  it('parte sem tamanho espera a pessoa e sai no próximo compasso', () => {
    const a = comecar([{ parte: 'Ministração', vezes: 1 }, { parte: 'Refrão', vezes: 1, compassos: 2 }]);
    expect(parteEm(a, 500_000)).toBe(0);
    const b = irParaParte(a, 1, 100_500)!;
    expect([101_999, 102_000, 106_000].map((t) => parteEm(b, t))).toEqual([0, 1, 'fim']);
    // Em cima da barra não dá tempo de avisar todos: fica para o compasso seguinte.
    const c = irParaParte(a, 1, 100_800)!;
    expect([103_999, 104_000].map((t) => parteEm(c, t))).toEqual([0, 1]);
    expect(avisoDaVoz(b, 100_500)).toMatchObject({ texto: 'Refrão', ate: 102_000 });
    // Desistiu de sair: segurar volta a deixar em aberto.
    expect(parteEm(segurarParte(b, true, 101_000)!, 300_000)).toBe(0);
  });

  it('na contagem, troca a parte em que começa; depois do fim, não há o que mudar', () => {
    expect(irParaParte(comecar(), 3, 9000)).toMatchObject({ parte: 3, proxima: 4, inicio: 10_000 });
    expect(irParaParte(comecar(), 1, 40_000)).toBeNull();
    expect(irParaParte(comecar(), 9, 12_000)).toBeNull();
  });
});

describe('o que se ouve', () => {
  it('os cliques seguem uma grade só, com a contagem antes e nada depois do fim', () => {
    const a = comecar();
    expect(pulsosEntre(a, 0, 10_001).map((p) => [p.em, p.forte, p.contagem])).toEqual([[8000, true, true], [8500, false, true], [9000, false, true], [9500, false, true], [10_000, true, false]]);
    expect(pulsosEntre(a, 33_000, 40_000).map((p) => p.em)).toEqual([33_000, 33_500]);
    // Janelas seguidas não repetem nem perdem clique.
    const em = Array.from({ length: 260 }, (_, i) => pulsosEntre(a, i * 137, (i + 1) * 137)).flat().map((p) => p.em);
    expect(em).toHaveLength(4 + 48);
    expect(new Set(em).size).toBe(em.length);
  });

  it('mudar de parte não tira o clique do lugar', () => {
    const a = comecar(MAPA, { bpm: 73 });
    const b = irParaParte(a, 0, a.inicio + 30_000)!;
    const de = a.inicio + 31_000;
    pulsosEntre(b, de, de + 5000).forEach((p, i) => expect(p.em).toBeCloseTo(pulsosEntre(a, de, de + 5000)[i]!.em, 3));
  });

  it('a voz avisa um compasso antes', () => {
    const a = comecar();
    expect(avisoDaVoz(a, 8000)).toMatchObject({ texto: 'Verso', em: 8000, ate: 10_000 });
    expect(avisoDaVoz(a, 12_000)).toMatchObject({ texto: 'Refrão', em: 16_000 });
    expect(avisoDaVoz(a, 30_000)!.texto).toBe('Termina');
    expect(avisoDaVoz(segurarParte(a, true, 12_000)!, 12_000)!.texto).toBe('Repete');
    expect(avisoDaVoz(comecar([]), 12_000)).toBeNull();
    expect(avisoDaVoz(irParaParte(a, 3, 12_000)!, 12_000)!.chave).not.toBe(avisoDaVoz(a, 12_000)!.chave);
  });
});
