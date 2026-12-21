import { describe, expect, it } from 'vitest';
import { mensagemDeCancelamento, nomeDoEvento, partesDaData } from './evento';

describe('culto, ensaio ou evento', () => {
  it('mostra o título ou, sem ele, o tipo', () => {
    expect(nomeDoEvento({ tipo: 'ensaio', titulo: null })).toBe('Ensaio');
    expect(nomeDoEvento({ tipo: 'culto', titulo: '  ' })).toBe('Culto');
    expect(nomeDoEvento({ tipo: 'evento', titulo: 'Casamento da Ana' })).toBe('Casamento da Ana');
  });

  it('separa data e hora para o formulário', () => {
    const iso = new Date(2026, 11, 27, 19, 5).toISOString();
    expect(partesDaData(iso)).toEqual({ data: '27/12/2026', hora: '19:05' });
  });

  it('avisa o cancelamento com data no horário de Brasília', () => {
    const texto = mensagemDeCancelamento({ tipo: 'ensaio', titulo: null, data: '2026-12-23T23:00:00.000Z', local: 'Sala 2' });
    expect(texto).toBe('⚠️ O ensaio de Quarta-feira, 23 de dezembro, 20:00 (Sala 2) foi cancelado. Quem estava na escala não precisa ir.');
  });
});
