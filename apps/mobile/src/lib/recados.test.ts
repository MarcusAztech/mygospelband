import type { Recado } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { amanha, ministeriosDosRecados, quandoFoi, recadoParaGrupo, recadosDoHoje, recadosNaoLidos } from './recados';

const agora = new Date(2026, 11, 22, 20, 0);
const r = (id: string, criadoEm: Date, fixado = false): Recado =>
  ({ id, texto: id, fixado, criadoEm: criadoEm.toISOString(), autor: null });

describe('recados', () => {
  it('no Hoje: fixados e os da semana, até dois', () => {
    const itens = [r('fixo', new Date(2026, 9, 1), true), r('novo', new Date(2026, 11, 21)), r('outro', new Date(2026, 11, 20))];
    expect(recadosDoHoje(itens, agora).map((x) => x.id)).toEqual(['fixo', 'novo']);
    expect(recadosDoHoje([r('velho', new Date(2026, 11, 1))], agora)).toEqual([]);
  });

  it('no Hoje: os não lidos vêm primeiro, mesmo de até duas semanas', () => {
    const lido = (x: Recado, l: boolean): Recado => ({ ...x, lido: l });
    const itens = [
      lido(r('fixo', new Date(2026, 9, 1), true), true),
      lido(r('ontem', new Date(2026, 11, 21)), true),
      lido(r('semana-passada', new Date(2026, 11, 12)), false),
      lido(r('velho', new Date(2026, 10, 1)), false),
    ];
    expect(recadosDoHoje(itens, agora).map((x) => x.id)).toEqual(['semana-passada', 'fixo']);
    expect(recadosNaoLidos(itens)).toBe(2);
    expect(recadosNaoLidos([r('sem-info', agora)])).toBe(0);
  });

  it('quando foi', () => {
    expect(quandoFoi(new Date(2026, 11, 22, 19, 30).toISOString(), agora)).toBe('agora há pouco');
    expect(quandoFoi(new Date(2026, 11, 22, 9, 0).toISOString(), agora)).toBe('há 11 h');
    expect(quandoFoi(new Date(2026, 11, 21, 23, 0).toISOString(), agora)).toBe('ontem');
    expect(quandoFoi(new Date(2026, 11, 18, 10, 0).toISOString(), agora)).toBe('há 4 dias');
    expect(quandoFoi(new Date(2026, 11, 2, 10, 0).toISOString(), agora)).toBe('02/12');
  });

  it('agendado fica fora do Hoje e da contagem; amanhã para sugerir', () => {
    const ag: Recado = { ...r('agendado', agora), lido: false, agendadoPara: new Date(2026, 11, 25, 8, 0).toISOString() };
    expect(recadosDoHoje([ag], agora)).toEqual([]);
    expect(recadosNaoLidos([ag])).toBe(0);
    expect(amanha(new Date(2026, 11, 31, 10, 0))).toBe('01/01/2027');
  });
});

describe('recadoParaGrupo', () => {
  it('põe a igreja no título e quem escreveu no fim', () => {
    expect(recadoParaGrupo({ texto: ' Ensaio às 15h ', autor: { nome: 'Ana Souza', avatar: null } }, 'Igreja Cen'))
      .toBe('📢 Recado da Igreja Cen\n\nEnsaio às 15h\n\n— Ana Souza');
    expect(recadoParaGrupo({ texto: 'Sem autor', autor: null })).toBe('📢 Recado\n\nSem autor');
    expect(recadoParaGrupo({ texto: 'Passagem de som', autor: null, ministerio: { id: 'x', nome: 'Louvor' } }, 'Igreja Cen'))
      .toBe('📢 Recado da Igreja Cen para o Louvor\n\nPassagem de som');
  });
});

describe('ministeriosDosRecados', () => {
  it('junta sem repetir, mantém os já vistos e ordena pelo nome', () => {
    const louvor = { id: 'l', nome: 'Louvor' };
    const r = ministeriosDosRecados([{ ministerio: louvor }, {}, { ministerio: louvor }, { ministerio: { id: 'm', nome: 'Mídia' } }], [{ id: 'i', nome: 'Infantil' }]);
    expect(r.map((m) => m.nome)).toEqual(['Infantil', 'Louvor', 'Mídia']);
  });
});
