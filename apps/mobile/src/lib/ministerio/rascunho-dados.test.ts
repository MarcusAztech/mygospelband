import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { mensagemDoCulto } from '../mensagem-culto';
import { mensagemDoMes, minhasPendentes } from '../escala-mes';
import { minhasProximas } from '../minhas-escalas';
import { fraseDoRascunho, fraseSemEscala, resumoDoRascunho } from './rascunho-dados';

const linha = (nome: string, funcao: string, rascunho = false, membroId: string | null = nome) =>
  ({ id: `${nome}-${funcao}`, nome, funcao, membroId, usuarioId: membroId, confirmacao: 'pendente', convidado: !membroId, rascunho });
const culto = (id: string, escala: object[]) =>
  ({ id, data: '2027-01-10T22:00:00.000Z', local: null, tipo: 'culto', titulo: null, ministerioId: null, escala, repertorio: [] }) as unknown as Culto;

describe('rascunho da escala', () => {
  const a = culto('a', [linha('Ana', 'Baixo', true), linha('Ana', 'Voz', true), linha('Davi', 'Bateria', true, null), linha('Bia', 'Teclado')]);
  const b = culto('b', [linha('Ana', 'Baixo', true)]);
  const c = culto('c', [linha('Bia', 'Voz')]);

  it('conta cada pessoa uma vez por encontro e só os encontros com rascunho', () => {
    expect(resumoDoRascunho([a, b, c])).toEqual({ cultoIds: ['a', 'b'], pessoas: 3 });
    expect(fraseDoRascunho(resumoDoRascunho([a, b, c]))).toBe('3 pessoas em rascunho, em 2 encontros.');
    expect(fraseDoRascunho(resumoDoRascunho([b]))).toBe('1 pessoa em rascunho.');
  });
  it('não sai nas mensagens para o grupo', () => {
    const texto = mensagemDoCulto(a);
    expect(texto).toContain('Bia: Teclado');
    expect(texto).not.toMatch(/Ana|Davi/);
    expect(mensagemDoCulto(b)).not.toContain('Escala');
    expect(mensagemDoMes([b], { ano: 2027, mes: 1 } as never)).toContain('Escala ainda não montada');
  });
  it('a liderança não é chamada a responder o próprio rascunho', () => {
    const agora = new Date('2027-01-01T00:00:00Z');
    expect(minhasPendentes([a, b, c], 'Ana', agora)).toEqual([]);
    expect(minhasProximas([a, b, c], 'Ana', agora)).toEqual([]);
    expect(minhasPendentes([a, c], 'Bia', agora)).toHaveLength(2);
  });
  it('diz à banda que ainda está sendo montada', () => {
    expect(fraseSemEscala({ escalaEmRascunho: true })).toBe('A liderança ainda está montando esta escala.');
    expect(fraseSemEscala({})).toBe('Ninguém escalado ainda.');
  });
});
