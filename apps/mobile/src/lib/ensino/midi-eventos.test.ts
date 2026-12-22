import { escrever, type Origem } from '@mgb/protocolo';
import { describe, expect, it } from 'vitest';
import { horaDoEvento, lerEvento, temCaptador } from './midi-eventos';

const MODULO = 'MyGospelBand Módulo:MyGospelBand Módulo 128:0';
const toca = (origem: Origem, nota = 60) => escrever({ tipo: 'toca', origem, nota, forca: 100 });

describe('notas do módulo', () => {
  it('só passa o instrumento da aula', () => {
    expect(lerEvento(toca({ instrumento: 'teclado' }), MODULO, ['teclado'], 5)).toEqual({ tipo: 'toque', nota: 60, t: 5 });
    expect(lerEvento(toca({ instrumento: 'corda', corda: 3 }), MODULO, ['teclado'], 5)).toBeNull();
    expect(lerEvento(toca({ instrumento: 'bateria' }, 36), MODULO, ['teclado'], 5)).toBeNull();
    expect(lerEvento(toca({ instrumento: 'bateria' }, 36), MODULO, ['bateria'], 5)?.nota).toBe(36);
    expect(lerEvento(toca({ instrumento: 'corda', corda: 6 }, 40), MODULO, ['teclado', 'corda'], 5)).toEqual({ tipo: 'toque', nota: 40, t: 5, corda: 6 });
  });
  it('sabe se o captador está ligado', () => {
    const placas = (tipo: 'captador' | 'fita') => escrever({ tipo: 'comando', nome: 'placas', dados: { placas: [{ id: 1, tipo, nome: 'x' }] } });
    expect([temCaptador(placas('captador')), temCaptador(placas('fita')), temCaptador(toca({ instrumento: 'teclado' }))]).toEqual([true, false, null]);
  });
  it('relógio e comandos não viram nota', () => {
    expect(lerEvento(escrever({ tipo: 'relogio', acao: 'pulso' }), MODULO, ['teclado'], 5)).toBeNull();
    expect(lerEvento(escrever({ tipo: 'comando', nome: 'vida', dados: {} }), MODULO, ['teclado'], 5)).toBeNull();
  });
});

describe('teclado e bateria comuns', () => {
  it('valem em qualquer canal', () => {
    for (const canal of [0, 3, 9, 15]) {
      expect(lerEvento(Uint8Array.of(0x90 | canal, 60, 80), 'Yamaha P-45', ['teclado'], 5)).toEqual({ tipo: 'toque', nota: 60, t: 5 });
    }
  });
  it('força zero é soltar, e pedal não é nota', () => {
    expect(lerEvento(Uint8Array.of(0x90, 60, 0), 'P-45', ['teclado'], 5)?.tipo).toBe('solta');
    expect(lerEvento(Uint8Array.of(0xb0, 64, 127), 'P-45', ['teclado'], 5)).toBeNull();
  });
});

it('usa a hora do evento, e a de agora quando ela falta ou não faz sentido', () => {
  expect(horaDoEvento(980, 1000)).toBe(980);
  expect([undefined, 0, 1500, 1_797_900_000_000].map((c) => horaDoEvento(c, 1000))).toEqual([1000, 1000, 1000, 1000]);
  expect(horaDoEvento(10, 50_000)).toBe(50_000);
});
