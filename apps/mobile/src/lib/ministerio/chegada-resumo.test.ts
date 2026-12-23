import type { ItemEscala } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { resumoDaChegada } from './chegada-resumo';

const linha = (p: Partial<ItemEscala>): ItemEscala => ({
  id: crypto.randomUUID(), membroId: 'm', usuarioId: 'u', nome: 'Ana Souza', avatar: null, convidado: false, contato: null, funcao: 'Voz', tom: null,
  confirmacao: 'confirmado', indisponivel: false, troca: null, presente: null, passouDoLimite: false, ...p,
} as ItemEscala);

describe('resumo da chegada', () => {
  it('conta pessoas, deixa de fora quem recusou e convidado, e acha quem dá para passar para "Veio"', () => {
    const anaVoz = linha({ usuarioId: 'ana', nome: 'Ana Souza', chegouEm: '2026-12-27T20:40:00Z' });
    const anaViolao = linha({ usuarioId: 'ana', nome: 'Ana Souza', funcao: 'Violão', chegouEm: '2026-12-27T20:40:00Z', presente: true });
    const bia = linha({ usuarioId: 'bia', nome: 'Bia Lima' });
    const caio = linha({ usuarioId: 'caio', nome: 'Caio', confirmacao: 'recusado' });
    const fora = linha({ usuarioId: null, nome: 'Zé', convidado: true });
    const r = resumoDaChegada([anaVoz, anaViolao, bia, caio, fora]);
    expect(r).toEqual({ total: 2, chegaram: ['Ana'], faltam: ['Bia'], paraVeio: [anaVoz.id] });
  });
});
