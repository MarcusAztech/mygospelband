import { describe, expect, it } from 'vitest';
import { enquetesAbertas, quandoFecha } from './enquetes-abertas';

const msg = (id: string, enquete: object | undefined, extra: object = {}) => ({
  id, texto: `Pergunta ${id}`, apagada: false, autor: null, minha: false, podeApagar: false, criadoEm: '2026-12-20T10:00:00Z', enquete, ...extra,
}) as never;
const enq = (o: { encerrada?: boolean; eu?: boolean; votantes?: number }) => ({
  multipla: false, encerrada: o.encerrada ?? false, encerraEm: null, podeEncerrar: false, votantes: o.votantes ?? 0,
  opcoes: [{ texto: 'Sim', total: o.eu ? 1 : 0, eu: !!o.eu, nomes: [] }, { texto: 'Não', total: 0, eu: false, nomes: [] }],
});

describe('enquetesAbertas', () => {
  it('deixa de fora as encerradas, apagadas e mensagens sem enquete, e põe as sem meu voto primeiro', () => {
    const r = enquetesAbertas([
      msg('a', enq({ eu: true, votantes: 1 })),
      msg('b', enq({ encerrada: true })),
      msg('c', undefined),
      msg('d', enq({ votantes: 2 })),
      msg('e', enq({}), { apagada: true }),
    ]);
    expect(r.map((x) => x.id)).toEqual(['d', 'a']);
    expect(r[0].linha).toBe('2 pessoas votaram · falta o seu voto');
    expect(r[1].linha).toBe('1 pessoa votou · você já votou');
  });
  it('respeita o limite', () => {
    expect(enquetesAbertas([msg('a', enq({})), msg('b', enq({})), msg('c', enq({}))], 2)).toHaveLength(2);
  });
});

describe('quandoFecha', () => {
  const agora = new Date(2026, 11, 23, 10, 0);
  it('fala em minutos, hoje, amanhã ou a data', () => {
    expect(quandoFecha(new Date(2026, 11, 23, 10, 40).toISOString(), agora)).toBe('fecha em 40 min');
    expect(quandoFecha(new Date(2026, 11, 23, 20, 0).toISOString(), agora)).toBe('fecha hoje às 20:00');
    expect(quandoFecha(new Date(2026, 11, 24, 9, 30).toISOString(), agora)).toBe('fecha amanhã às 09:30');
    expect(quandoFecha(new Date(2026, 11, 28, 9, 30).toISOString(), agora)).toBe('fecha em 28/12');
    expect(quandoFecha(new Date(2026, 11, 23, 9, 0).toISOString(), agora)).toBe('fechando');
  });
});
