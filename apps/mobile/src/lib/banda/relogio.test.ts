import { describe, expect, it } from 'vitest';
import { medir, Relogio } from '@mgb/contratos';

describe('relógio da banda', () => {
  it('fica com a resposta mais rápida, que é a que menos erra', () => {
    const r = new Relogio(() => 1000, 0);
    expect(r.erro()).toBeNull();
    // O servidor está 5000 ms na frente. A segunda resposta demorou só na volta.
    r.guardar(medir(100, 5110, 120));
    r.guardar(medir(200, 5210, 500));
    expect(r.agora()).toBe(6000);
    expect(r.noAparelho(6000)).toBe(1000);
    expect(r.erro()).toBe(10);
  });

  it('medida velha deixa de valer, mesmo sendo a melhor', () => {
    const r = new Relogio(() => 0, 0);
    r.guardar(medir(0, 5001, 2));
    r.guardar(medir(200_000, 205_120, 200_100));
    expect(r.agora()).toBe(5070);
  });

  it('esquecer deixa a última conta valendo até a próxima medida', () => {
    const r = new Relogio(() => 0, 0);
    r.guardar(medir(0, 5001, 2));
    r.esquecer();
    expect(r.agora()).toBe(5000);
    r.guardar(medir(10, 9060, 110));
    expect(r.agora()).toBe(9000);
  });
});
