import type { Musica } from '@mgb/contratos';
import { expect, it } from 'vitest';
import { gruposParaArrumar } from './arrumar';

const agora = new Date('2026-12-22T12:00:00Z');
const m = (titulo: string, dias: number | null, extra: Record<string, unknown> = {}) => ({
  id: titulo, titulo, camada: 'igreja', versoes: [], situacao: null,
  uso: { ultimaVez: dias === null ? null : new Date(agora.getTime() - dias * 864e5).toISOString(), proximaVez: null, ultimoTom: null, vezesRecentes: 0 }, ...extra,
}) as unknown as Musica;
const nomes = (lista: Musica[]) => Object.fromEntries(gruposParaArrumar(lista, agora).map((g) => [g.grupo, g.musicas.map((x) => x.titulo)]));

it('separa por tempo sem tocar, da mais esquecida para a mais recente', () => {
  expect(nomes([m('Seis', 200), m('Ontem', 1), m('Ano', 400), m('Zelo', null), m('Amor', null)])).toEqual({ seis: ['Ano', 'Seis'], ano: ['Ano'], nunca: ['Amor', 'Zelo'] });
});

it('não oferece guardar o que ainda está nos planos', () => {
  const marcada = m('Marcada', 400);
  marcada.uso!.proximaVez = '2026-12-25T00:00:00Z';
  expect(nomes([marcada, m('Pedida', 400, { sugestao: { vezes: 1 } }), m('Nova', null, { situacao: 'aprendendo' })])).toEqual({});
});

it('guardada só aparece nas guardadas, e a do catálogo que a igreja nunca usou fica de fora', () => {
  expect(nomes([m('Velha', 500, { situacao: 'guardada' }), m('Pública', null, { camada: 'nosso' })])).toEqual({ guardadas: ['Velha'] });
});
