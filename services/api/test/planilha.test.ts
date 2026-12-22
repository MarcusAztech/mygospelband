import type { Culto } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { csvDoMes, folhaDoMes, limitesDoMes, linhasDoMes } from '../src/servicos/planilha.js';

const item = (nome: string, funcao: string, confirmacao: 'pendente' | 'confirmado' | 'recusado') => ({
  id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e1', membroId: null, usuarioId: null, nome, avatar: null, convidado: false, contato: null,
  funcao, tom: null, confirmacao, indisponivel: false, troca: null, presente: null, passouDoLimite: false,
});
const culto = (data: string, escala: ReturnType<typeof item>[], extra: Partial<Culto> = {}): Culto => ({
  id: '01a29aaf-544b-7744-9c42-90ec6fa8b7e2', data, local: 'Templo', tipo: 'culto', titulo: null, ministerioId: null, escala, repertorio: [], ...extra,
} as Culto);

describe('escala do mês em planilha e folha', () => {
  it('limites do mês em Brasília', () => {
    expect(limitesDoMes('2027-01')).toEqual({ de: new Date('2027-01-01T03:00:00.000Z'), ate: new Date('2027-02-01T02:59:59.999Z') });
  });

  it('CSV com ; e BOM, uma linha por pessoa e função, aspas quando precisa', () => {
    const csv = csvDoMes(linhasDoMes([
      culto('2027-01-03T22:00:00Z', [item('Ana; a voz', 'Voz', 'confirmado'), item('Bia', 'Teclado', 'pendente')]),
      culto('2027-01-07T23:00:00Z', [], { tipo: 'ensaio', titulo: 'Natal', local: null }),
    ]));
    expect(csv.startsWith('\uFEFFData;Hora;Encontro;Local;Função;Pessoa;Resposta\r\n')).toBe(true);
    expect(csv).toContain('dom, 03/01;19:00;Culto;Templo;Voz;"Ana; a voz";confirmou\r\n');
    expect(csv).toContain('Teclado;Bia;sem resposta');
    expect(csv).toContain('qui, 07/01;20:00;Ensaio: Natal;;;;\r\n');
  });

  it('folha para imprimir escapa o HTML e tira quem não pode', () => {
    const f = folhaDoMes('Igreja <Cen>', '2027-01', [culto('2027-01-03T22:00:00Z', [item('Ana', 'Voz', 'confirmado'), item('Caio', 'Baixo', 'recusado')])]);
    expect(f).toContain('<h1>Escala de janeiro de 2027</h1><p>Igreja &lt;Cen&gt;</p>');
    expect(f).toContain('<th>Voz</th><td>Ana</td>');
    expect(f).not.toContain('Caio');
  });
});
