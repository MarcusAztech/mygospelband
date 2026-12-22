import type { ItemRepertorio } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { acordeQueLeva, avaliarPassagem, emendasDoCulto, type LadoDaPassagem, montarPassagem, passagemDoCulto, somDaPassagem } from './passagem';

const lado = (bpm: number, compasso: LadoDaPassagem['compasso'] = '4/4', tom: string | null = 'G'): LadoDaPassagem => ({ titulo: `a ${bpm}`, tom, bpm, compasso });
const item = (ordem: number, x: Partial<{ tom: string | null; bpm: number | null; compasso: string | null }> = {}) => ({
  ordem, titulo: `M${ordem}`, tom: x.tom ?? null, versao: { tom: 'E', bpm: x.bpm === undefined ? 80 : x.bpm, compasso: x.compasso ?? null },
}) as unknown as ItemRepertorio;

describe('de uma música para a outra', () => {
  it('pega a música e a seguinte na ordem do culto, com o tom do culto ou o da versão', () => {
    expect(passagemDoCulto([item(2, { bpm: 120, tom: 'F' }), item(1)], 1)).toEqual({
      de: { titulo: 'M1', tom: 'E', bpm: 80, compasso: '4/4' }, para: { titulo: 'M2', tom: 'F', bpm: 120, compasso: '4/4' },
    });
  });
  it('sem próxima, sem andamento ou em 7/8 não há o que treinar', () => {
    expect(passagemDoCulto([item(1)], 1)).toBeNull();
    expect(passagemDoCulto([item(1), item(2, { bpm: null })], 1)).toBeNull();
    expect(passagemDoCulto([item(1), item(2, { compasso: '7/8' })], 1)).toBeNull();
  });
  it('as emendas do culto são as que o recado pede e dá para treinar', () => {
    const emenda = (i: ItemRepertorio, recado = 'Emenda na próxima') => ({ ...i, recado });
    const culto = [emenda(item(3)), emenda(item(1)), item(2), emenda(item(4), 'Não emendar'), emenda(item(5)), item(6, { bpm: null })];
    expect(emendasDoCulto(culto)).toEqual([{ ordem: 1, de: 'M1', para: 'M2' }, { ordem: 3, de: 'M3', para: 'M4' }]);
    expect(emendasDoCulto([])).toEqual([]);
  });
  it('diz o acorde que leva ao tom novo, só quando o tom muda', () => {
    expect(acordeQueLeva('E', 'F')).toBe('C7');
    expect(acordeQueLeva('G', 'Am')).toBe('E7');
    expect(acordeQueLeva('G', 'G')).toBeNull();
    expect(acordeQueLeva(null, 'G')).toBeNull();
  });
});

describe('batidas da passagem', () => {
  const pulsos = montarPassagem(lado(60), lado(120));
  it('dois compassos da primeira, um da segunda sem clique e três com clique', () => {
    expect(pulsos.map((p) => (p.som ? (p.forte ? 'X' : 'x') : '.')).join('')).toBe('XxxxXxxx....XxxxXxxxXxxx');
    expect(pulsos.map((p) => p.lado).join('')).toBe('de'.repeat(8) + 'para'.repeat(16));
  });
  it('o andamento novo vale já da primeira batida da segunda música', () => {
    expect(pulsos.slice(6, 11).map((p) => p.em)).toEqual([6000, 7000, 8000, 8500, 9000]);
  });
  it('compasso de dois tempos passa depressa: vem em dobro', () => {
    const seis = montarPassagem(lado(60, '6/8'), lado(60, '6/8'));
    expect(seis.filter((p) => p.lado === 'de')).toHaveLength(8);
    expect(seis.filter((p) => !p.som)).toHaveLength(4);
  });
  it('para ouvir, o clique não some; o acorde de cada tom entra no tempo 1', () => {
    const sons = somDaPassagem(lado(60, '4/4', 'G'), lado(120, '4/4', null), pulsos, true);
    expect(sons.filter((s) => s.dura < 0.2)).toHaveLength(24);
    expect(new Set(sons.filter((s) => s.dura > 1).map((s) => s.em))).toEqual(new Set([0, 4]));
    expect(somDaPassagem(lado(60), lado(120), pulsos, false).filter((s) => s.em >= 8 && s.em < 10)).toEqual([]);
  });
});

describe('nota da passagem', () => {
  const [de, para] = [lado(80), lado(120)];
  const pulsos = montarPassagem(de, para);
  const INICIO = 5000;
  const avaliar = (erro: (i: number) => number | null, d = de, p = para, ps = pulsos) =>
    avaliarPassagem(d, p, ps, INICIO, ps.flatMap((x, i) => { const e = erro(i); return e === null ? [] : [INICIO + x.em + e]; }));
  it('quem entra junto tira 100, e o atraso igual do começo ao fim é do aparelho', () => {
    expect(avaliar(() => 0)).toMatchObject({ nota: 100, firmou: 0 });
    expect(avaliar(() => 90)).toMatchObject({ nota: 100, firmou: 0 });
  });
  it('quem fica no andamento velho no compasso sem clique vê isso e quando firmou', () => {
    const r = avaliar((i) => (i < 9 || i >= 12 ? 0 : 60 * (i - 8)));
    expect(r.firmou).toBe(4);
    // O compasso sem clique vale metade: os três seguintes, já com clique, não podem esconder a virada.
    expect(r.nota).toBe(85);
    expect(r.retorno).toMatch(/andamento da música anterior/);
  });
  it('correr além do andamento novo é outro aviso', () => {
    expect(avaliar((i) => (i < 9 || i >= 12 ? 0 : -60 * (i - 8))).retorno).toMatch(/passou do ponto/);
  });
  it('sem mudança de andamento, não culpa a música anterior', () => {
    const iguais = montarPassagem(de, de);
    expect(avaliar((i) => (i < 9 || i >= 12 ? 0 : 60 * (i - 8)), de, de, iguais).retorno).not.toMatch(/anterior|passou do ponto/);
  });
  it('parar de bater na virada não vale nota', () => {
    const r = avaliar((i) => (i < 8 ? 0 : null));
    expect(r).toMatchObject({ nota: 0, firmou: null });
    expect(r.retorno).toMatch(/continue batendo/i);
  });
});
