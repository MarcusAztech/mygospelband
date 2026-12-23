import { createSocket } from 'node:dgram';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erroNoRefletor, escrever, pacote, seBatem, Universo, universos, type Refletor } from '../src/artnet.js';
import type { Quadro } from '../src/motor.js';

const refletor = (x: Partial<Refletor> = {}): Refletor => ({ ip: '127.0.0.1', universo: 0, canal: 1, canais: 'drgb', ...x });
const quadro = (cores: string[], aneis = cores.map(() => 0)): Quadro => ({ cores, aneis, intensidade: 100 });
const fechar: (() => void)[] = [];
afterEach(() => { fechar.splice(0).forEach((f) => f()); });

/** Um conversor de mentira: guarda os pacotes que chegam. */
async function conversor() {
  const s = createSocket('udp4');
  const pacotes: Buffer[] = [];
  s.on('message', (m) => pacotes.push(m));
  await new Promise<void>((r) => s.bind(0, '127.0.0.1', r));
  fechar.push(() => s.close());
  return { pacotes, porta: (s.address() as AddressInfo).port };
}

describe('Art-Net', () => {
  it('monta o pacote ArtDmx byte a byte', () => {
    const p = pacote(0x0123, 7, Uint8Array.from({ length: 512 }, (_, i) => i % 256));
    expect(p.length).toBe(530);
    expect([...p.subarray(0, 20)]).toEqual([65, 114, 116, 45, 78, 101, 116, 0, 0x00, 0x50, 0, 14, 7, 0, 0x23, 0x01, 0x02, 0x00, 0, 1]);
  });

  it('põe o brilho no dimmer ou, sem ele, na cor, e deixa os outros canais em zero', () => {
    const dmx = new Uint8Array(512).fill(9);
    escrever(dmx, refletor({ canal: 10, canais: 'drgbw--' }), [200, 100, 50], 50);
    expect([...dmx.subarray(9, 16)]).toEqual([128, 200, 100, 50, 50, 0, 0]);
    expect([dmx[8], dmx[16]]).toEqual([9, 9]);
    escrever(dmx, refletor({ canais: 'rgb' }), [200, 100, 50], 50);
    expect([...dmx.subarray(0, 3)]).toEqual([100, 50, 25]);
  });

  it('recusa cadastro que não cabe ou não tem as três cores', () => {
    expect(erroNoRefletor(refletor())).toBeNull();
    expect(erroNoRefletor(refletor({ canal: 509 }))).toBeNull();
    expect(erroNoRefletor(refletor({ canal: 465, trechos: 12 }))).toBeNull();
    for (const x of [{ canal: 466, trechos: 12 }, { canal: 510 }, { canal: 0 }, { canal: NaN }, { canais: 'drg' }, { canais: 'rgbz' }, { universo: -1 }]) {
      expect(erroNoRefletor(refletor(x))).not.toBeNull();
    }
  });

  it('moving: giro com ajuste fino, valor fixo, e sem cor própria apaga pelo dimmer', () => {
    const dmx = new Uint8Array(512);
    const moving = refletor({ canais: 'pPtT[255]d-' });
    expect(erroNoRefletor(moving)).toBeNull();
    expect(seBatem(moving, refletor({ canal: 7 }))).toBe(true);
    expect(seBatem(moving, refletor({ canal: 8 }))).toBe(false);
    escrever(dmx, moving, [255, 255, 255], 100, 0, { pan: 0.5, tilt: 1 });
    expect([...dmx.subarray(0, 7)]).toEqual([128, 0, 255, 255, 255, 255, 0]);
    escrever(dmx, moving, [0, 0, 0], 100);
    expect(dmx[5]).toBe(0);
    for (const canais of ['pd', 'pt', 'drgb[256]', 'drgbD', 'Pdrgb']) expect(erroNoRefletor(refletor({ canais }))).not.toBeNull();
    expect(erroNoRefletor({ ...moving, trechos: 2 })).not.toBeNull();
  });

  it('moving nunca anda depressa nem sai dos pontos guardados', async () => {
    const c = await conversor();
    const u = new Universo('127.0.0.1', 0, [refletor({ canais: 'ptdrgb' })], c.porta);
    fechar.push(() => u.fechar());
    u.miras = [{ palco: { pan: 0.4, tilt: 0.5 }, alto: { pan: 0.6, tilt: 0.3 } }];
    u.aplicar({ ...quadro(['#FFFFFF']), varrer: 200 }, 0);
    await new Promise((r) => setTimeout(r, 1000));
    const pan = c.pacotes.map((p) => p[18]! / 255);
    expect(Math.max(...pan)).toBeGreaterThan(0.45);
    expect([Math.min(...pan) >= 0.39, Math.max(...pan) <= 0.61]).toEqual([true, true]);
    // 0,4 do curso por segundo dá no máximo 0,032 por passo, mais o arredondamento do canal.
    pan.slice(1).forEach((v, i) => expect(Math.abs(v - pan[i]!)).toBeLessThan(0.04));
  });

  it('faz a transição em passos, chega na cor e repete o quadro parado', async () => {
    const c = await conversor();
    const u = new Universo('127.0.0.1', 0, [refletor(), refletor({ canal: 5 })], c.porta);
    fechar.push(() => u.fechar());
    u.aplicar(quadro(['#FF0000', '#0000FF']), 400);
    await vi.waitFor(() => expect(c.pacotes.at(-1)?.[18]).toBe(255), 2000);
    const dimmer = c.pacotes.map((p) => p[18]!);
    expect(dimmer).toEqual([...dimmer].sort((a, b) => a - b));
    expect(new Set(dimmer).size).toBeGreaterThan(4);
    const fim = c.pacotes.at(-1)!;
    expect([...fim.subarray(19, 22)]).not.toEqual([...fim.subarray(23, 26)]);
    const n = c.pacotes.length;
    await vi.waitFor(() => expect(c.pacotes.length).toBeGreaterThan(n), 2000);
    expect(c.pacotes.at(-1)!.subarray(18)).toEqual(fim.subarray(18));
    expect(c.pacotes.map((p) => p[12])).toEqual(c.pacotes.map((_, i) => i + 1));
  });

  it('fita com vários trechos ocupa canais seguidos, e só o anel pedido muda de brilho', async () => {
    const c = await conversor();
    const u = new Universo('127.0.0.1', 0, [refletor({ canais: 'rgb', trechos: 2 }), refletor({ canal: 7 })], c.porta);
    fechar.push(() => u.fechar());
    expect(u.pontos).toHaveLength(3);
    u.aplicar(quadro(['#FF0000', '#00FF00', '#0000FF'], [0, 1, 1]), 0);
    u.brilhar(0, 0, 1);
    await vi.waitFor(() => expect(c.pacotes.length).toBeGreaterThanOrEqual(2));
    expect([...c.pacotes[1]!.subarray(18, 28)]).toEqual([255, 0, 0, 0, 0, 0, 0, 0, 0, 255]);
  });

  it('percebe quando dois cadastros usam o mesmo canal', () => {
    expect(seBatem(refletor({ trechos: 3 }), refletor({ canal: 12 }))).toBe(true);
    expect(seBatem(refletor({ trechos: 3 }), refletor({ canal: 13 }))).toBe(false);
    expect(seBatem(refletor(), refletor({ universo: 1 }))).toBe(false);
  });

  it('junta no mesmo pacote os refletores do mesmo universo', () => {
    const us = universos([refletor(), refletor({ canal: 5 }), refletor({ universo: 1 })]);
    fechar.push(...us.map((u) => () => u.fechar()));
    expect(us.map((u) => u.refletores.length)).toEqual([2, 1]);
  });
});
