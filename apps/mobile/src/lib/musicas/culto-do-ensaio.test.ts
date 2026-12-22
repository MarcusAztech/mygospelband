import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { cultoDoEnsaio, mesmasMusicas } from './culto-do-ensaio';

const item = (musicaId: string, tom: string | null = 'G') => ({ musicaId, titulo: musicaId, tom, ordem: 1, versao: null });
const culto = (id: string, dia: number, extra: Partial<Culto> = {}) =>
  ({ id, tipo: 'culto', ministerioId: null, data: new Date(Date.UTC(2026, 11, dia)).toISOString(), repertorio: [item('X')], ...extra }) as Culto;
const ensaio = culto('e', 10, { tipo: 'ensaio' });
const id = (e: Culto, l: Culto[]) => cultoDoEnsaio(e, l)?.id ?? null;

describe('culto que o ensaio prepara', () => {
  it('é o primeiro depois do ensaio que já tem músicas', () => {
    expect(id(ensaio, [culto('longe', 20), culto('antes', 9), culto('vazio', 11, { repertorio: [] }), culto('outro ensaio', 11, { tipo: 'ensaio' }), culto('certo', 13)])).toBe('certo');
    expect(id(ensaio, [culto('mês que vem', 28)])).toBeNull();
  });
  it('não mistura ministérios', () => {
    const jovens = { ...ensaio, ministerioId: 'jovens' };
    expect(id(jovens, [culto('a', 11, { ministerioId: 'louvor' }), culto('b', 13, { ministerioId: 'jovens' })])).toBe('b');
  });
  it('compara músicas e tom, sem ligar para a ordem', () => {
    const r = (m: string, tom = 'G') => ({ musicaId: m, versaoId: null, tom });
    expect(mesmasMusicas([r('B'), r('A')], [item('A'), item('B')])).toBe(true);
    expect(mesmasMusicas([r('A', 'D')], [item('A')])).toBe(false);
    expect(mesmasMusicas([r('A')], [item('A'), item('B')])).toBe(false);
  });
});
