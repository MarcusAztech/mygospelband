import type { TreinosRapidos } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { sugerirRapido } from '../src/conteudo/sugestao-de-rapido.js';

const HOJE = '2026-12-23';
type Item = TreinosRapidos['itens'][number];
const item = (tipo: Item['tipo'], nota?: number, dia = '2026-12-20', paraMim = true): Item =>
  ({ tipo, minutos: 2, paraMim, nivel: null, vezes: nota === undefined ? 0 : 1, ultima: nota === undefined ? null : { nota, dia } });

describe('o treino rápido de agora', () => {
  it('o primeiro do dia retoma o que ficou fraco, antes de trazer novidade', () => {
    expect(sugerirRapido([item('ouvido'), item('ritmo', 40), item('tom', 95, '2026-12-01')], HOJE))
      .toEqual({ tipo: 'ritmo', motivo: 'Ficou abaixo de 70 da última vez. Retome antes de um novo.' });
  });
  it('entre os fracos, vem o que espera há mais tempo e, no mesmo dia, o de nota menor', () => {
    expect(sugerirRapido([item('ritmo', 20, '2026-12-22'), item('tom', 60, '2026-12-20'), item('graus', 50, '2026-12-20')], HOJE)?.tipo).toBe('graus');
  });
  it('depois do primeiro do dia, traz o que nunca foi feito e então o mais parado', () => {
    const feito = item('eco', 80, HOJE);
    expect(sugerirRapido([feito, item('ritmo', 40), item('ouvido')], HOJE)).toEqual({ tipo: 'ouvido', motivo: null });
    expect(sugerirRapido([feito, item('ritmo', 40, '2026-12-22'), item('tom', 95, '2026-12-01')], HOJE)).toEqual({ tipo: 'tom', motivo: 'É o que está parado há mais tempo.' });
  });
  it('nota 70 já não é fraca, e o que é de outro instrumento não conta', () => {
    expect(sugerirRapido([item('ritmo', 70), item('trocas', 10, '2026-12-20', false), item('ouvido')], HOJE)?.tipo).toBe('ouvido');
    expect(sugerirRapido([item('ritmo', 40), item('trocas', 90, HOJE, false)], HOJE)?.tipo).toBe('ritmo');
  });
  it('com tudo feito hoje, não sugere nada', () => {
    expect(sugerirRapido([item('ritmo', 40, HOJE)], HOJE)).toBeNull();
  });
  it('sem treino fraco, o primeiro do dia ataca o que mais escapa nas aulas, e descansa três dias entre uma vez e outra', () => {
    const escapa = [{ area: 'tempo' as const, treino: 'pulso' as const }, { area: 'acordes' as const, treino: 'trocas' as const }];
    const motivo = (o: string) => `${o} é o que mais escapa nas suas aulas e músicas.`;
    expect(sugerirRapido([item('ouvido'), item('pulso', 95, '2026-12-20'), item('trocas')], HOJE, escapa)).toEqual({ tipo: 'pulso', motivo: motivo('Tocar no tempo') });
    // Treinou o tempo anteontem: hoje é a vez da segunda área.
    expect(sugerirRapido([item('ouvido'), item('pulso', 95, '2026-12-21'), item('trocas')], HOJE, escapa)).toEqual({ tipo: 'trocas', motivo: 'Acertar os acordes também escapa nas suas aulas e músicas.' });
    expect(sugerirRapido([item('ouvido'), item('pulso', 95, '2026-12-21'), item('trocas', 90, '2026-12-22')], HOJE, escapa)?.tipo).toBe('ouvido');
  });
  it('treino fraco vem antes, e depois do primeiro do dia a regra volta a ser a novidade', () => {
    const escapa = [{ area: 'tempo' as const, treino: 'pulso' as const }];
    expect(sugerirRapido([item('ritmo', 40), item('pulso')], HOJE, escapa)?.tipo).toBe('ritmo');
    expect(sugerirRapido([item('eco', 80, HOJE), item('ouvido'), item('pulso', 90, '2026-12-01')], HOJE, escapa)?.tipo).toBe('ouvido');
    expect(sugerirRapido([item('ouvido'), item('pulso', undefined, undefined, false)], HOJE, escapa)?.tipo).toBe('ouvido');
  });
});
