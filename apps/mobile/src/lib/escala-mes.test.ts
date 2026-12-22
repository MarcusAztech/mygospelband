import type { Culto, ItemEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { andarMes, cultosDoMes, minhasPendentes, diaCurto, limitesDoMes, mensagemDoMes, mesDe, nomeDoMes, porFuncao } from './escala-mes';

const item = (usuarioId: string | null, nome: string, funcao: string, confirmacao: ItemEscala['confirmacao'] = 'confirmado'): ItemEscala => ({
  id: `${nome}-${funcao}`, membroId: usuarioId ? `m-${usuarioId}` : null, usuarioId, nome, avatar: null, convidado: !usuarioId,
  contato: null, funcao, tom: null, confirmacao, indisponivel: false, troca: null, presente: null, passouDoLimite: false,
});
const culto = (id: string, data: string, escala: ItemEscala[], extra: Partial<Culto> = {}): Culto => ({
  id, data, local: null, tipo: 'culto', titulo: null, ministerioId: null, escala, repertorio: [], ...extra,
});

describe('escala do mês', () => {
  it('mês em Brasília e limites', () => {
    expect(mesDe(new Date('2027-01-01T02:00:00Z'))).toEqual({ ano: 2026, mes: 11 }); // ainda 31/12 às 23h em Brasília
    expect(andarMes({ ano: 2026, mes: 11 }, 1)).toEqual({ ano: 2027, mes: 0 });
    expect(andarMes({ ano: 2027, mes: 0 }, -1)).toEqual({ ano: 2026, mes: 11 });
    expect(limitesDoMes({ ano: 2026, mes: 11 })).toEqual({ de: '2026-12-01T03:00:00.000Z', ate: '2027-01-01T02:59:59.999Z' });
    expect(nomeDoMes({ ano: 2026, mes: 2 })).toBe('Março de 2026');
    expect(diaCurto('2026-12-06T22:00:00.000Z')).toBe('Dom 06/12 · 19:00');
  });

  it('filtra o mês, ordena e "só as minhas" ignora o que recusei', () => {
    const cs = [
      culto('b', '2026-12-13T22:00:00.000Z', [item('eu', 'Ana', 'Voz', 'recusado')]),
      culto('a', '2026-12-06T22:00:00.000Z', [item('eu', 'Ana', 'Voz')]),
      culto('fora', '2027-01-01T03:00:00.000Z', [item('eu', 'Ana', 'Voz')]),
    ];
    expect(cultosDoMes(cs, { ano: 2026, mes: 11 }).map((c) => c.id)).toEqual(['a', 'b']);
    expect(cultosDoMes(cs, { ano: 2026, mes: 11 }, { meuId: 'eu', soMeus: true }).map((c) => c.id)).toEqual(['a']);
    const comMin = [culto('x', '2026-12-06T22:00:00.000Z', [], { ministerioId: 'jovens' }), culto('y', '2026-12-07T22:00:00.000Z', [])];
    expect(cultosDoMes(comMin, { ano: 2026, mes: 11 }, { ministerioId: 'jovens' }).map((c) => c.id)).toEqual(['x']);
  });

  it('agrupa por função sem quem recusou e monta a mensagem do grupo', () => {
    const c = culto('a', '2026-12-06T22:00:00.000Z', [
      item('u1', 'Ana Souza', 'Voz'), item('u2', 'Bia Lima', 'Voz', 'pendente'), item(null, 'Zé Baterista', 'Bateria'),
      item('u3', 'Caio', 'Violão', 'recusado'),
    ], { local: 'Templo' });
    expect(porFuncao(c, 'u2').map((f) => [f.funcao, f.pessoas.map((p) => `${p.nome}${p.eu ? '*' : ''}`)]))
      .toEqual([['Voz', ['Ana Souza', 'Bia Lima*']], ['Bateria', ['Zé Baterista']]]);
    const ensaio = culto('e', '2026-12-10T23:30:00.000Z', [], { tipo: 'ensaio', titulo: 'Ensaio de Natal' });
    expect(mensagemDoMes([c, ensaio], { ano: 2026, mes: 11 }, 'Igreja Cen', 'https://app/x')).toBe([
      '*Escala de dezembro de 2026* · Igreja Cen',
      '', '*Dom 06/12 · 19:00 · Culto* (Templo)', 'Voz: Ana, Bia', 'Bateria: Zé',
      '', '*Qui 10/12 · 20:30 · Ensaio de Natal*', 'Escala ainda não montada',
      '', 'Confirme sua presença no app: https://app/x',
    ].join('\n'));
  });

  it('minhas pendentes: só as que ainda vão acontecer', () => {
    const cs = [
      culto('passou', '2026-12-01T22:00:00.000Z', [item('eu', 'Ana', 'Voz', 'pendente')]),
      culto('vem', '2026-12-27T22:00:00.000Z', [item('eu', 'Ana', 'Voz', 'pendente'), item('eu', 'Ana', 'Violão', 'confirmado'), item('u2', 'Bia', 'Voz', 'pendente')]),
    ];
    expect(minhasPendentes(cs, 'eu', new Date('2026-12-22T12:00:00Z'))).toEqual(['Ana-Voz']);
    expect(minhasPendentes(cs, undefined, new Date())).toEqual([]);
  });
});
