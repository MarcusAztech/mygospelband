import { describe, expect, it } from 'vitest';
import { formasDoViolao, JEITOS_DO_VIOLAO, sonsDoViolao, toquesDoViolao } from './violao-nos-acordes';

const [G] = formasDoViolao(['G']);
const dedos = (t: ReturnType<typeof toquesDoViolao>) => t.map((x) => x.dedo).join('');

describe('formas', () => {
  it('são as de sempre, e com capotraste a mão muda mas o som não', () => {
    expect(G).toMatchObject({ nome: 'G', forma: [3, 2, 0, 0, 0, 3], notas: [43, 47, 50, 55, 59, 67] });
    const [ab] = formasDoViolao(['Ab'], { casa: 1, formas: ['G'], semPestana: true });
    expect(ab).toMatchObject({ nome: 'G', forma: [3, 2, 0, 0, 0, 3] });
    expect(ab!.notas[0]! % 12).toBe(8);
  });
});

describe('batida', () => {
  it('a cheia é a das aulas: no 4/4 passa por cima do 3', () => {
    const sentidos = (c: '4/4' | '3/4' | '6/8') => toquesDoViolao(G!.notas, 'batida', c).map((t) => `${Math.round(t.tempo * 100) / 100}${t.sentido === 'cima' ? '↑' : '↓'}`).join(' ');
    expect(sentidos('4/4')).toBe('0↓ 1↓ 1.5↑ 2.5↑ 3↓ 3.5↑');
    expect(sentidos('3/4')).toBe('0↓ 1↓ 1.5↑ 2↓ 2.5↑');
    expect(sentidos('6/8')).toBe('0↓ 0.67↓ 1↑ 1.33↓ 1.67↑');
  });
  it('para cima a mão pega só as cordas finas, da mais fina para a mais grossa', () => {
    expect(toquesDoViolao(G!.notas, 'batida', '4/4')[2]!.notas).toEqual([67, 59, 55]);
  });
});

describe('dedilhado', () => {
  it('o polegar toca o grave e cada dedo tem a sua corda', () => {
    const t = toquesDoViolao(G!.notas, 'dedilhado', '6/8');
    expect(dedos(t)).toBe('PIMAMI');
    expect(t.map((x) => x.notas)).toEqual([[43], [55], [59], [67], [59], [55]]);
    expect(dedos(toquesDoViolao(G!.notas, 'dedilhado', '4/4'))).toBe('PIMIAIMI');
  });
  it('sem as cordas finas, os dedos ficam nas três últimas que soam', () => {
    expect(toquesDoViolao([48, 55, 58, 63], 'dedilhado', '6/8').slice(0, 4).map((x) => x.notas[0])).toEqual([48, 55, 58, 63]);
  });
});

describe('som', () => {
  it('nada passa do fim do compasso, em nenhum jeito', () => {
    for (const jeito of JEITOS_DO_VIOLAO) for (const [c, tempos] of [['4/4', 4], ['3/4', 3], ['6/8', 2]] as const) {
      for (const s of sonsDoViolao('G', G!.notas, jeito, 60, c, true)) if ('nota' in s) expect(s.em + s.dura).toBeLessThanOrEqual(tempos + 0.001);
    }
  });
  it('quando a pessoa toca, sobra a banda sem os acordes', () => {
    const agudas = (app: boolean) => sonsDoViolao('G', G!.notas, 'aberta', 60, '4/4', app).filter((s) => 'nota' in s && s.nota === 59).length;
    expect([agudas(true), agudas(false)]).toEqual([4, 0]);
  });
});
