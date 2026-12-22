import type { Assinatura } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { podeAssinar, situacaoEmFrase } from './plano';

const base: Assinatura = { plano: 'essencial', centavos: 15000, situacao: 'ativa', proximaCobranca: '2027-01-22T02:00:00.000Z', cancelaNoFim: false };

describe('situação da assinatura', () => {
  it('diz quando renova, no dia de Brasília', () => {
    expect(situacaoEmFrase(base)).toMatchObject({ rotulo: 'Ativa', frase: expect.stringContaining('21 de janeiro de 2027') });
  });
  it('cancelada vale até o fim do período', () => {
    expect(situacaoEmFrase({ ...base, cancelaNoFim: true })).toMatchObject({ rotulo: 'Cancelada', frase: expect.stringContaining('Vale até 21 de janeiro') });
  });
  it('atraso pede para conferir o pagamento', () => {
    expect(situacaoEmFrase({ ...base, situacao: 'atrasada' }).tom).toBe('alerta');
  });
  it('só assina de novo quando acabou ou nunca houve', () => {
    expect(podeAssinar(null)).toBe(true);
    expect(podeAssinar({ ...base, situacao: 'encerrada' })).toBe(true);
    for (const situacao of ['ativa', 'atrasada', 'processando'] as const) expect(podeAssinar({ ...base, situacao })).toBe(false);
  });
});
