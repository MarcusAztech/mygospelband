import { mkdtemp, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { universos } from '../src/artnet.js';
import { lerControlador } from '../src/controlador.js';
import { lerPalco } from '../src/guarda.js';
import { Motor } from '../src/motor.js';
import { luzesDe, Palco } from '../src/palco.js';
import { criarServidor } from '../src/servidor.js';
import { abrirSimulado, descricaoSimulada } from '../src/simulado.js';
import { Fita } from '../src/wled.js';

const fechar: (() => void)[] = [];
afterEach(() => { fechar.splice(0).reverse().forEach((f) => f()); });
const pastaNova = () => mkdtemp(join(tmpdir(), 'mgb-palco-'));
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

/** Programa inteiro contra o controlador simulado, com pacotes Art-Net de verdade. */
async function montar(pasta: string) {
  const simulado = await abrirSimulado(0, 0);
  const { refletores } = await lerControlador(simulado.endereco);
  const mesas = universos(refletores, simulado.portaArtnet);
  const motor = new Motor(mesas);
  const palco = new Palco(luzesDe([], mesas), motor, pasta);
  await palco.abrir();
  const s = criarServidor({ senha: '123456', estado: () => ({}), comandar: () => {}, palco });
  await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
  fechar.push(() => simulado.fechar(), () => mesas.forEach((m) => m.fechar()), () => motor.parar(), () => s.close());
  const pedir = (caminho: string, method = 'GET', body?: string | Buffer, senha = '123456') =>
    fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}${caminho}`, { method, headers: { 'x-senha': senha }, ...(body && { body: new Uint8Array(Buffer.from(body)) }) });
  const comandar = (c: object) => pedir('/palco/comando', 'POST', JSON.stringify(c));
  return { simulado, palco, pedir, comandar };
}

describe('palco pela foto', () => {
  it('acende a luz certa no controlador, guarda o lugar e devolve a luz do culto', async () => {
    const pasta = await pastaNova();
    const { simulado, palco, comandar } = await montar(pasta);
    const luz = (nome: string) => palco.estado().luzes.find((l) => l.nome === nome)!;
    const acesos = () => simulado.estado().flatMap((c, i) => (Math.max(...c) > 0 ? [i] : []));

    await comandar({ acao: 'identificar', luz: luz('Refletor 2').id, ponta: 0 });
    await vi.waitFor(() => expect([acesos(), simulado.estado()[1]]).toEqual([[1], [255, 255, 255]]), 2000);
    const fita = luz('Fita do palco');
    await comandar({ acao: 'identificar', luz: fita.id, ponta: 1 });
    await vi.waitFor(() => expect(acesos()).toEqual([21]), 2000);

    expect((await comandar({ acao: 'marcar', luz: fita.id, marcas: [{ x: 0, y: 1 }] })).status).toBe(400);
    expect((await comandar({ acao: 'marcar', luz: fita.id, marcas: [{ x: 0, y: 1 }, { x: 1.1, y: 1 }] })).status).toBe(400);
    expect((await comandar({ acao: 'marcar', luz: 'outra', marcas: [{ x: 0, y: 1 }] })).status).toBe(400);
    expect((await comandar({ acao: 'marcar', luz: fita.id, marcas: [{ x: 0, y: 1 }, { x: 1, y: 1 }] })).status).toBe(200);
    expect(palco.estado().pontos[21]).toEqual({ x: 1, y: 1 });
    expect(palco.estado().pontos[0]).toBeNull();
    await comandar({ acao: 'terminar' });
    await vi.waitFor(() => expect(acesos()).toHaveLength(22), 3000);

    // Programa aberto de novo: o lugar continua lá.
    const outro = await montar(pasta);
    expect(outro.palco.estado().luzes.find((l) => l.nome === 'Fita do palco')!.marcas).toHaveLength(2);
  });

  it('guarda os pontos do moving e só anda entre eles', async () => {
    const pasta = await pastaNova();
    const { simulado, palco, comandar } = await montar(pasta);
    const { id } = palco.estado().luzes.find((l) => l.nome === 'Moving 1')!;
    const onde = () => simulado.miras()[8]!;
    await comandar({ acao: 'mirar', luz: id, pan: 0.6, tilt: 0.45, guardar: 'palco' });
    await vi.waitFor(() => { expect(onde().pan).toBeCloseTo(0.6, 3); expect(onde().tilt).toBeCloseTo(0.45, 3); }, 2000);
    expect((await comandar({ acao: 'mirar', luz: palco.estado().luzes[0]!.id, pan: 0, tilt: 0 })).status).toBe(400);
    expect((await comandar({ acao: 'mirar', luz: id, pan: 2, tilt: 0 })).status).toBe(400);
    await comandar({ acao: 'mirar', luz: id, pan: 0.7, tilt: 0.3, guardar: 'alto' });
    await comandar({ acao: 'terminar' });
    await vi.waitFor(() => expect(onde().pan).toBeCloseTo(0.6, 3), 2000);
    expect((await montar(pasta)).palco.estado().luzes.find((l) => l.id === id)!.miras).toEqual({ palco: { pan: 0.6, tilt: 0.45 }, alto: { pan: 0.7, tilt: 0.3 } });
  });

  it('guarda a foto só com a senha, recusa o que não é JPEG e apaga as marcas quando ela muda', async () => {
    const pasta = await pastaNova();
    const { palco, pedir, comandar } = await montar(pasta);
    expect((await pedir('/palco')).headers.get('content-type')).toContain('html');
    expect((await pedir('/palco/foto', 'PUT', JPEG, '000000')).status).toBe(401);
    expect((await pedir('/palco/foto')).status).toBe(404);
    expect((await pedir('/palco/foto', 'PUT', '<svg onload=alert(1)>')).status).toBe(400);
    expect((await pedir('/palco/foto', 'PUT', JPEG)).status).toBe(200);
    expect(Buffer.from(await (await pedir('/palco/foto')).arrayBuffer())).toEqual(JPEG);
    const { id } = palco.estado().luzes[0]!;
    await comandar({ acao: 'marcar', luz: id, marcas: [{ x: 0.2, y: 0.2 }] });
    expect(Object.keys((await lerPalco(pasta)).marcas)).toEqual([id]);
    expect((await pedir('/palco/foto', 'DELETE')).status).toBe(200);
    expect((await pedir('/palco/foto')).status).toBe(404);
    expect(await lerPalco(pasta)).toEqual({ foto: null, marcas: {}, miras: {} });
  });

  it('marcação estragada não impede a luz do culto', async () => {
    const pasta = await pastaNova();
    await writeFile(join(pasta, 'palco.json'), '{"marcas":');
    expect(await lerPalco(pasta)).toEqual({ foto: null, marcas: {}, miras: {} });
  });

  it('fita WLED também entra, com começo e fim', () => {
    const [l] = luzesDe([new Fita('http://192.168.0.50')], []);
    expect(l).toMatchObject({ id: 'fita 192.168.0.50', trechos: 8 });
  });
});

describe('controlador nosso', () => {
  const responder = async (corpo: unknown) => {
    const s = createServer((_, res) => res.end(JSON.stringify(corpo)));
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    fechar.push(() => s.close());
    return `127.0.0.1:${(s.address() as AddressInfo).port}`;
  };
  it('cadastra as luzes que ele descreve', async () => {
    const endereco = await responder(descricaoSimulada());
    const { nome, refletores } = await lerControlador(endereco);
    expect(nome).toBe('Controlador simulado');
    expect(refletores.at(-1)).toMatchObject({ ip: '127.0.0.1', controlador: endereco, nome: 'Fita do palco', canal: 51, trechos: 12 });
  });
  it('recusa outro aparelho e descrição que se contradiz', async () => {
    const d = descricaoSimulada();
    await expect(lerControlador(await responder({ leds: 60 }))).rejects.toThrow('não como um controlador');
    await expect(lerControlador(await responder({ ...d, luzes: [d.luzes[0], { ...d.luzes[1], canal: 2 }] }))).rejects.toThrow('batem');
    await expect(lerControlador('127.0.0.1:1')).rejects.toThrow('Não achei');
  });
});
