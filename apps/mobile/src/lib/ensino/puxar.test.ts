import { describe, expect, it } from 'vitest';
import { avaliarPuxada, fraseDoPuxar, notaDoPuxar, pulsosParaOuvir, TOQUES_PARA_PUXAR } from './puxar';

/** As batidas de quem puxa a `bpm`, com um erro por batida em ms. */
const bater = (bpm: number, erro: (i: number) => number = () => 0) =>
  Array.from({ length: TOQUES_PARA_PUXAR }, (_, i) => 1000 + (i * 60_000) / bpm + erro(i));

describe('puxar a música', () => {
  it('no andamento certo tira 100, e um fio de diferença também', () => {
    expect(avaliarPuxada(80, bater(80))).toMatchObject({ nota: 100, bateu: 80, comparado: 80 });
    expect(avaliarPuxada(80, bater(81)).nota).toBe(100);
  });
  it('quanto mais longe, menor a nota, e diz para que lado foi', () => {
    const [perto, longe, demais] = [84, 90, 104].map((b) => avaliarPuxada(80, bater(b)));
    expect(perto!.nota).toBeGreaterThan(longe!.nota);
    expect(longe!.nota).toBeGreaterThan(demais!.nota);
    expect(demais!.nota).toBe(0);
    expect(longe!.retorno).toMatch(/mais rápid.*90.*80/);
    expect(avaliarPuxada(80, bater(70)).retorno).toMatch(/mais lent.*70.*80/);
  });
  it('quem bate no dobro, na metade ou a colcheia do 6/8 pegou o andamento: compara e explica', () => {
    expect(avaliarPuxada(70, bater(140))).toMatchObject({ nota: 100, bateu: 140, comparado: 70 });
    expect(avaliarPuxada(70, bater(140)).retorno).toMatch(/dobro/);
    expect(avaliarPuxada(120, bater(60))).toMatchObject({ nota: 100, bateu: 60, comparado: 120 });
    expect(avaliarPuxada(120, bater(60)).retorno).toMatch(/metade/);
    expect(avaliarPuxada(50, bater(150))).toMatchObject({ nota: 100, bateu: 150, comparado: 50 });
  });
  it('uma batida perdida não muda o andamento medido', () => {
    const toques = bater(80);
    toques.splice(3, 1);
    expect(avaliarPuxada(80, toques).bateu).toBe(80);
  });
  it('batidas desiguais no andamento certo levam um aviso', () => {
    expect(avaliarPuxada(80, bater(80, (i) => (i % 3 === 1 ? 160 : 0))).retorno).toMatch(/desiguais/);
    expect(avaliarPuxada(80, bater(80, (i) => (i % 2 ? 15 : 0))).retorno).not.toMatch(/desiguais/);
  });
  it('a nota da rodada é a média', () => {
    expect(notaDoPuxar([100, 50, 90])).toBe(80);
    expect(notaDoPuxar([])).toBe(0);
  });
  it('no fim, aponta a mania de correr ou de segurar só quando ela aparece em quase todas', () => {
    const frase = (...bateu: number[]) => fraseDoPuxar(bateu.map((comparado) => ({ comparado, bpm: 100 })));
    expect(frase(100, 101, 99, 100)).toMatch(/banda entra/);
    expect(frase(110, 120, 100, 108)).toMatch(/rápidas/);
    expect(frase(90, 85, 88, 100)).toMatch(/lentas/);
    expect(frase(110, 85, 100, 100)).toMatch(/cante uma frase/i);
  });
  it('antes de puxar, ouve compassos inteiros, pelo menos cinco batidas', () => {
    expect([2, 3, 4, 5].map(pulsosParaOuvir)).toEqual([6, 6, 8, 5]);
  });
});
