import type { TrocaParaLigar } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { COMECO_DA_LIGACAO, explicarLigacao, notaDaLigacao, outrasLigacoes, tocarLigacao } from './ligar-acordes';

const troca: TrocaParaLigar = {
  de: { acorde: 'G', nome: 'Sol', corda: 4, casa: 3, nota: 31 }, para: { acorde: 'C', nome: 'Dó', corda: 3, casa: 3, nota: 36 },
  ligacoes: [{ nome: 'Si', nota: 35, distancia: -1 }, { nome: 'Ré♭', nota: 37, distancia: 1 }, { nome: 'Ré', nota: 38, distancia: 2 }],
};
const tocar = (...notas: number[]) => notas.reduce((e, n) => tocarLigacao(e, n, troca), COMECO_DA_LIGACAO);

describe('ligar os acordes', () => {
  it('saída, ligação e chegada, em qualquer oitava', () => {
    expect(tocar(31, 35, 36)).toMatchObject({ passo: 3, escolhida: troca.ligacoes[0], erros: 0 });
    expect(tocar(43, 23, 48)).toMatchObject({ passo: 3, erros: 0 });
  });
  it('nota que não leva conta erro e a pessoa tenta outra', () => {
    const e = tocar(31, 33);
    expect(e).toMatchObject({ passo: 1, erros: 1, aviso: 'Essa não leva até Dó neste tom. Procure uma vizinha de Dó.' });
    expect(tocarLigacao(e, 38, troca)).toMatchObject({ passo: 2, erros: 1, aviso: null });
  });
  it('ir direto para a chegada, ou ficar na saída, não é erro: o app só lembra da ligação', () => {
    expect(tocar(31, 36)).toMatchObject({ passo: 1, erros: 0, aviso: 'Antes de Dó, toque uma nota que leve até lá.' });
    expect(tocar(31, 31)).toMatchObject({ passo: 1, erros: 0, aviso: null });
  });
  it('errar a saída ou a chegada não tira ponto', () => {
    expect(tocar(30)).toMatchObject({ passo: 0, erros: 0, aviso: 'Comece em Sol.' });
    expect(tocar(31, 35, 38)).toMatchObject({ passo: 2, erros: 0, aviso: 'Agora chegue em Dó.' });
  });
  it('depois de pronta, nota a mais não muda nada', () => {
    const pronta = tocar(31, 35, 36);
    expect(tocarLigacao(pronta, 40, troca)).toBe(pronta);
  });
  it('explica o caminho e mostra os outros', () => {
    expect(explicarLigacao(troca.ligacoes[0]!, troca)).toBe('Si fica meio tom abaixo de Dó.');
    expect(explicarLigacao(troca.ligacoes[2]!, troca)).toBe('Ré fica um tom acima de Dó.');
    expect(outrasLigacoes(troca, troca.ligacoes[0]!)).toBe('Também levam até Dó: Ré♭ e Ré.');
    expect(outrasLigacoes({ ...troca, ligacoes: troca.ligacoes.slice(0, 2) }, troca.ligacoes[0]!)).toBe('Também leva até Dó: Ré♭.');
    expect(outrasLigacoes({ ...troca, ligacoes: troca.ligacoes.slice(0, 1) }, troca.ligacoes[0]!)).toBeNull();
  });
  it('de primeira vale 100 e pedir ajuda zera', () => {
    expect([notaDaLigacao(0, false), notaDaLigacao(1, false), notaDaLigacao(5, false), notaDaLigacao(0, true)]).toEqual([100, 70, 10, 0]);
  });
});
