import { describe, expect, it } from 'vitest';
import { fraseDoHistorico } from '../src/servicos/historico.js';

describe('frases do histórico', () => {
  const nomes = new Map([['m1', 'Ana']]);
  it('escala, confirmação pelo e-mail e cadastros', () => {
    expect(fraseDoHistorico('escalar', 'escalas', { membroId: 'm1', funcao: 'Teclado' }, nomes)).toBe('escalou Ana em Teclado');
    expect(fraseDoHistorico('confirmado', 'escalas', { confirmacao: 'confirmado', por: 'e-mail' }, nomes)).toBe('confirmou a escala pelo e-mail');
    expect(fraseDoHistorico('criar', 'musicas', { titulo: 'Grande é o Senhor' }, nomes)).toBe('cadastrou a música “Grande é o Senhor”');
    expect(fraseDoHistorico('apagar', 'repertorios', null, nomes)).toBe('apagou o repertório');
    expect(fraseDoHistorico('criar', 'ministerios', { nome: 'Louvor' }, nomes)).toBe('criou o ministério “Louvor”');
  });
  it('ação desconhecida ainda vira texto, sem o JSON', () => {
    expect(fraseDoHistorico('arquivar', 'coisas_novas', { segredo: 'x' }, nomes)).toBe('arquivar (coisas novas)');
  });
});
