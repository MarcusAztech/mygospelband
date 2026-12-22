import { describe, expect, it } from 'vitest';
import { configurarCordas, dividirRoteiro, escrever, ler, type Mensagem } from '../src/index.js';

const bytes = (m: Mensagem) => [...escrever(m)];

describe('bytes do protocolo', () => {
  it('usa um canal por corda, o 8 no teclado e o 10 na bateria', () => {
    expect(bytes({ tipo: 'toca', origem: { instrumento: 'corda', corda: 1 }, nota: 64, forca: 100 })).toEqual([0x91, 64, 100]);
    expect(bytes({ tipo: 'toca', origem: { instrumento: 'corda', corda: 6 }, nota: 40, forca: 100 })).toEqual([0x96, 40, 100]);
    expect(bytes({ tipo: 'toca', origem: { instrumento: 'teclado' }, nota: 60, forca: 1 })).toEqual([0x97, 60, 1]);
    expect(bytes({ tipo: 'solta', origem: { instrumento: 'bateria' }, nota: 36 })).toEqual([0x89, 36, 0]);
  });

  it('acende as luzes nos canais 11 a 13', () => {
    expect(bytes({ tipo: 'acende', alvo: 'mao-direita', nota: 60, forca: 90 })).toEqual([0x9a, 60, 90]);
    expect(bytes({ tipo: 'apaga', alvo: 'mao-esquerda', nota: 48 })).toEqual([0x8b, 48, 0]);
    expect(bytes({ tipo: 'apaga-tudo', alvo: 'caixinha' })).toEqual([0xbc, 123, 0]);
  });

  it('avisa que há um canal por corda', () => {
    expect(configurarCordas().map((b) => [...b])).toEqual([[0xb0, 101, 0], [0xb0, 100, 6], [0xb0, 6, 6]]);
  });
});

describe('ida e volta', () => {
  const casos: Mensagem[] = [
    { tipo: 'toca', origem: { instrumento: 'corda', corda: 3 }, nota: 55, forca: 127 },
    { tipo: 'solta', origem: { instrumento: 'teclado' }, nota: 0 },
    { tipo: 'bend', corda: 2, semitons: 0 },
    { tipo: 'bend', corda: 2, semitons: -48 },
    { tipo: 'relogio', acao: 'pulso' }, { tipo: 'relogio', acao: 'inicio' }, { tipo: 'relogio', acao: 'continua' }, { tipo: 'relogio', acao: 'parada' },
    { tipo: 'posicao', semicolcheias: 1000 },
    { tipo: 'acende', alvo: 'caixinha', nota: 38, forca: 1 },
    { tipo: 'apaga-tudo', alvo: 'mao-direita' },
    { tipo: 'comando', nome: 'placas', dados: { placas: [{ id: 1, tipo: 'caixinha', nome: 'Chimbal da igreja São João 🥁' }] } },
    { tipo: 'comando', nome: 'relogio', dados: { pedido: 12.5 } },
  ];
  it.each(casos)('$tipo', (m) => { expect(ler(escrever(m))).toEqual(m); });

  it('guarda o bend de um semitom com erro menor que um centésimo', () => {
    const m = ler(escrever({ tipo: 'bend', corda: 1, semitons: 1 }));
    expect(m?.tipo === 'bend' && Math.abs(m.semitons - 1)).toBeLessThan(0.01);
  });

  it('o SysEx só tem bytes de 7 bits no miolo', () => {
    const b = bytes({ tipo: 'comando', nome: 'estado', dados: { placa: 1, ok: false, erro: 'Sem sinal: verifique a conexão\u007f' } });
    expect(b.slice(1, -1).every((x) => x < 0x80)).toBe(true);
  });
});

describe('o que chega errado', () => {
  it('trata Note On com força zero como soltar', () => {
    expect(ler([0x97, 60, 0])).toEqual({ tipo: 'solta', origem: { instrumento: 'teclado' }, nota: 60 });
  });
  it.each([
    ['vazio', []], ['cortado', [0x97, 60]], ['canal livre', [0x9f, 60, 100]], ['pedal', [0xb7, 64, 127]],
    ['SysEx de outra marca', [0xf0, 0x41, 1, 2, 0xf7]], ['SysEx 7D de outro projeto', [0xf0, 0x7d, 1, 2, 3, 4, 5, 6, 0xf7]],
    ['comando desconhecido', [0xf0, 0x7d, 0x4d, 0x47, 0x42, 1, 0x7e, 0x7b, 0x7d, 0xf7]],
    ['JSON quebrado', [0xf0, 0x7d, 0x4d, 0x47, 0x42, 1, 0x04, 0x7b, 0xf7]],
    ['dados que faltam', [0xf0, 0x7d, 0x4d, 0x47, 0x42, 1, 0x20, 0x7b, 0x7d, 0xf7]],
  ])('ignora: %s', (_, b) => { expect(ler(b)).toBeNull(); });

  it('entende comando de versão mais nova e descarta o campo que não conhece', () => {
    const b = [...escrever({ tipo: 'comando', nome: 'relogio', dados: { pedido: 1, novo: true } as never })];
    b[5] = 9;
    expect(ler(b)).toEqual({ tipo: 'comando', nome: 'relogio', dados: { pedido: 1 } });
  });
});

describe('roteiro', () => {
  const evento = (tempo: number) => ({ tempo, alvo: 'caixinha' as const, nota: 36, forca: 100, duracao: 0.5 });
  it('divide a música longa em partes e não perde nenhuma luz', () => {
    const partes = dividirRoteiro(Array.from({ length: 95 }, (_, i) => evento(i)));
    expect(partes.map((p) => p.nome === 'roteiro' && [p.dados.parte, p.dados.partes, p.dados.eventos.length])).toEqual([[1, 3, 40], [2, 3, 40], [3, 3, 15]]);
  });
  it('sem luz, manda um roteiro vazio', () => { expect(dividirRoteiro([])).toHaveLength(1); });
});
