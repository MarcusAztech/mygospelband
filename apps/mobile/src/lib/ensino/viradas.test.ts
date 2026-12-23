import { describe, expect, it } from 'vitest';
import { exercicioDaBatida, partesDaBatida, TEMPOS_DO_COMPASSO } from './batidas';
import { medidaDoExercicio } from './compasso';
import { marcasDaLevada } from './maos-da-levada';
import { batidaDaVirada, sonsParaOuvir, tamanhosDe, VIRADAS, viradasDe } from './viradas';

const dePorId = (id: string) => VIRADAS.find((v) => v.id === id)!;

describe('batidaDaVirada', () => {
  it('três compassos de levada, a virada no fim do quarto e o prato na volta', () => {
    const b = batidaDaVirada(dePorId('quatro-na-caixa'));
    expect(b.tempos).toBe(16);
    expect(b.golpes.filter((g) => g.peca === 'prato').map((g) => g.tempo)).toEqual([0]);
    const fim = b.golpes.filter((g) => g.tempo >= 14);
    expect(fim.map((g) => [g.tempo, g.peca])).toEqual([[14, 'caixa'], [14.5, 'caixa'], [15, 'caixa'], [15.5, 'caixa']]);
    // Até a virada, a levada segue igual à do compasso anterior.
    const de = (n: number) => b.golpes.filter((g) => g.tempo >= n && g.tempo < n + 2).map((g) => [g.tempo - n, g.peca]);
    expect(de(12)).toEqual(de(8));
  });

  it('parar é virada também: depois dela não soa nada até o 1', () => {
    const b = batidaDaVirada(dePorId('parar-no-4'));
    expect(Math.max(...b.golpes.map((g) => g.tempo))).toBeLessThan(15);
    expect(b.tempos).toBe(16);
  });

  it.each(VIRADAS.map((v) => [v.id, v] as const))('%s cabe no compasso, na grade e nas partes', (_, v) => {
    const b = batidaDaVirada(v);
    const ex = exercicioDaBatida(b, b.bpmDe);
    const m = medidaDoExercicio(ex);
    expect(b.tempos).toBe(TEMPOS_DO_COMPASSO[v.compasso] * 4);
    expect(b.golpes.every((g) => g.tempo >= 0 && g.tempo < b.tempos)).toBe(true);
    for (const g of b.golpes) expect(Math.abs(g.tempo * m.passosPorTempo - Math.round(g.tempo * m.passosPorTempo))).toBeLessThan(0.01);
    expect(partesDaBatida(b).map((p) => p.rotulo)).toEqual(['Só a levada', 'Só a virada', 'Inteira']);
    expect(marcasDaLevada(ex.tipo === 'levada' ? ex.golpes : []).marcas).toHaveLength(b.golpes.length);
    // Semicolcheia só até 80 por minuto, como nas aulas.
    if (m.passosPorTempo === 4) expect(b.bpmAte).toBeLessThanOrEqual(80);
  });
});

describe('escolher', () => {
  it('todo compasso tem viradas dos três tamanhos, sem nome repetido', () => {
    for (const c of ['4/4', '3/4', '6/8'] as const) {
      expect(tamanhosDe(c)).toEqual(['curta', 'media', 'inteira']);
      const nomes = VIRADAS.filter((v) => v.compasso === c).map((v) => v.nome);
      expect(new Set(nomes).size).toBe(nomes.length);
    }
    expect(new Set(VIRADAS.map((v) => v.id)).size).toBe(VIRADAS.length);
  });
  it('mostra só as do compasso e do tamanho', () => {
    expect(viradasDe('6/8', 'media').every((v) => v.compasso === '6/8' && v.tamanho === 'media')).toBe(true);
  });
});

it('para ouvir: um compasso de levada, o da virada e a chegada no 1', () => {
  // 60 por minuto: o segundo compasso começa em 4 s e a chegada é em 8 s.
  const sons = sonsParaOuvir(dePorId('quatro-na-caixa'), 60);
  expect(Math.max(...sons.map((s) => s.em))).toBe(8);
  expect(sons.filter((s) => s.em === 8).map((s) => ('peca' in s ? s.peca : null)).sort()).toEqual(['bumbo', 'prato']);
  expect(sons.filter((s) => s.em >= 6 && s.em < 8)).toHaveLength(4);
  expect(sons.some((s) => s.em < 8 && 'peca' in s && s.peca === 'prato')).toBe(false);
});
