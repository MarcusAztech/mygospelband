import type { Culto, ItemEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { minhasProximas } from './minhas-escalas';

const agora = new Date('2026-12-22T12:00:00Z');
const item = (usuarioId: string | null, funcao: string, confirmacao: ItemEscala['confirmacao']): ItemEscala => ({
  id: `${usuarioId}-${funcao}`, membroId: usuarioId ? `m-${usuarioId}` : null, usuarioId, nome: 'X', avatar: null, convidado: !usuarioId,
  contato: null, funcao, tom: null, confirmacao, indisponivel: false, troca: null, presente: null, passouDoLimite: false,
});
const culto = (id: string, data: string, escala: ItemEscala[]): Culto => ({
  id, data, local: null, tipo: 'culto', titulo: null, ministerioId: null, escala, repertorio: [],
});

describe('minhas próximas escalas', () => {
  it('só as que ainda vão acontecer, em ordem, juntando minhas funções', () => {
    const r = minhasProximas([
      culto('depois', '2026-12-27T22:00:00Z', [item('eu', 'Voz', 'confirmado'), item('eu', 'Violão', 'pendente')]),
      culto('passou', '2026-12-20T22:00:00Z', [item('eu', 'Voz', 'confirmado')]),
      culto('antes', '2026-12-23T22:00:00Z', [item('eu', 'Baixo', 'recusado')]),
      culto('sem-mim', '2026-12-24T22:00:00Z', [item('outro', 'Voz', 'pendente')]),
    ], 'eu', agora);
    expect(r.map((m) => m.culto.id)).toEqual(['antes', 'depois']);
    expect(r[0]!.situacao).toBe('recusado');
    expect(r[1]!.situacao).toBe('pendente');
    expect(r[1]!.minhas.map((e) => e.funcao)).toEqual(['Voz', 'Violão']);
  });
  it('culto que começou há pouco ainda aparece (está acontecendo)', () => {
    const r = minhasProximas([culto('agora', '2026-12-22T11:00:00Z', [item('eu', 'Voz', 'confirmado')])], 'eu', agora);
    expect(r).toHaveLength(1);
    expect(r[0]!.situacao).toBe('confirmado');
  });
});
