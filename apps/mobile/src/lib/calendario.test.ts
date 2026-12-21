import { describe, expect, it } from 'vitest';
import { gradeDoMes, periodoDoDia, periodoEntre, rotuloPeriodo } from './calendario';

describe('calendário de indisponibilidade', () => {
  it('a grade começa no domingo', () => {
    const g = gradeDoMes(2027, 0); // janeiro de 2027 começa numa sexta
    expect(g.slice(0, 5)).toEqual([null, null, null, null, null]);
    expect(g[5]!.getDate()).toBe(1);
    expect(g.filter(Boolean)).toHaveLength(31);
  });

  it('o período cobre os dias inteiros, em qualquer ordem', () => {
    const p = periodoEntre(new Date(2027, 0, 15, 10), new Date(2027, 0, 12, 20));
    expect(new Date(p.inicio)).toEqual(new Date(2027, 0, 12));
    expect(new Date(p.fim).getDate()).toBe(15);
    expect(rotuloPeriodo(p)).toBe('12/01 a 15/01');
    const lista = [{ id: 'a', ...p }];
    expect(periodoDoDia(new Date(2027, 0, 13), lista)?.id).toBe('a');
    expect(periodoDoDia(new Date(2027, 0, 16), lista)).toBeUndefined();
    expect(rotuloPeriodo(periodoEntre(new Date(2027, 0, 3), new Date(2027, 0, 3)))).toBe('03/01');
  });
});
