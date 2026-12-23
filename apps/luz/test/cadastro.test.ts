import { createSocket } from 'node:dgram';
import { mkdtemp } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CORES_LUZ } from '@mgb/contratos';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { corNoDisco, erroNoRefletor, escrever, lerCanais, type Refletor } from '../src/artnet.js';
import { Cadastro, type ComandoCadastro } from '../src/cadastro.js';
import { gravarConfig, lerConfig, lerPalco } from '../src/guarda.js';
import { acharModelo, buscarModelos, MODELOS } from '../src/modelos.js';
import { Motor } from '../src/motor.js';
import { Palco } from '../src/palco.js';
import { lerResposta, procurar, resposta } from '../src/rede.js';
import { criarServidor } from '../src/servidor.js';
import { abrirSimulado } from '../src/simulado.js';

const fechar: (() => void)[] = [];
afterEach(() => { fechar.splice(0).reverse().forEach((f) => f()); });

const refletorDe = (id: string, n = 0): Refletor => {
  const m = acharModelo(id)!;
  const modo = m.modos[n]!;
  return { ip: '127.0.0.1', universo: 0, canal: 1, canais: modo.canais, trechos: modo.trechos, disco: modo.disco === undefined ? undefined : m.discos![modo.disco] };
};

describe('modelos', () => {
  it('todo modo da lista é um cadastro que o programa aceita', () => {
    expect(MODELOS.length).toBeGreaterThan(500);
    const errados = MODELOS.flatMap((m) => m.modos.map((modo) => ({ m: `${m.id} ${modo.nome}`, erro: erroNoRefletor({ ip: '127.0.0.1', universo: 0, canal: 1, canais: modo.canais, trechos: modo.trechos, disco: modo.disco === undefined ? undefined : m.discos?.[modo.disco] }) }))).filter((x) => x.erro);
    expect(errados).toEqual([]);
    expect(new Set(MODELOS.map((m) => m.id)).size).toBe(MODELOS.length);
  });

  it('acha por marca e modelo em qualquer ordem, e sem busca mostra os genéricos', () => {
    expect(buscarModelos('230 BEAM').modelos.map((m) => m.id)).toContain('lite-tek/beam-230');
    expect(buscarModelos('genérico moving').modelos.every((m) => m.marca === 'Genérico' && m.tipo === 'moving')).toBe(true);
    expect(buscarModelos('').modelos.every((m) => m.marca === 'Genérico')).toBe(true);
    expect(buscarModelos('', 'scanner').modelos.length).toBeGreaterThan(3);
    expect(buscarModelos('não existe isso').total).toBe(0);
  });

  it('beam 230: abre o obturador, deixa o desenho livre, acha a cor no disco e apaga pelo dimmer', () => {
    const beam = refletorDe('lite-tek/beam-230');
    const dmx = new Uint8Array(512);
    const daCor = (hex: string) => beam.disco!.find((c) => c.valor === corNoDisco(beam.disco!, [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]))!.cor;
    expect(daCor(CORES_LUZ.branco)).toBe('#ffffff');
    expect(daCor(CORES_LUZ.vermelho)).toBe('#e50015');
    expect(daCor(CORES_LUZ.azul)).toBe('#0c1397');
    expect(daCor(CORES_LUZ.verde)).toBe('#00993f');
    expect(daCor(CORES_LUZ.branco_quente)).toBe('#fea94e');
    const panther = refletorDe('beamz/panther-7r').disco!;
    // Rosa forte fica entre o vermelho e o magenta do disco; o que não pode é virar pêssego ou branco.
    expect(panther.find((c) => c.valor === corNoDisco(panther, [255, 79, 163]))!.cor).toMatch(/#ff0000|#ff00ff/);
    escrever(dmx, beam, [255, 0, 0], 50);
    // Disco no vermelho, obturador em "aberto", metade do brilho e desenho na primeira posição, que é a livre.
    expect([...dmx.subarray(0, 4)]).toEqual([10, 255, 128, 1]);
    escrever(dmx, beam, [0, 0, 0], 100);
    expect(dmx[2]).toBe(0);
    // No meio da troca o disco já está na cor final: não passeia pelas outras.
    escrever(dmx, beam, [128, 0, 128], 100, 0, undefined, [255, 0, 0]);
    expect(dmx[0]).toBe(10);
  });

  it('canais novos: filtros, âmbar, ultravioleta e dimmer que divide o canal com o estrobo', () => {
    const dmx = new Uint8Array(512);
    const r = (canais: string): Refletor => ({ ip: '127.0.0.1', universo: 0, canal: 1, canais });
    escrever(dmx, r('dcmy'), [255, 0, 0], 100);
    expect([...dmx.subarray(0, 4)]).toEqual([255, 0, 255, 255]);
    escrever(dmx, r('drgbau'), [255, 191, 0], 100);
    expect([...dmx.subarray(4, 6)]).toEqual([255, 0]);
    escrever(dmx, r('drgbau'), [255, 0, 255], 100);
    expect([...dmx.subarray(4, 6)]).toEqual([0, 255]);
    escrever(dmx, r('d(8-134)'), [255, 255, 255], 100);
    expect(dmx[0]).toBe(134);
    escrever(dmx, r('d(8-134)'), [255, 255, 255], 0);
    expect(dmx[0]).toBe(8);
    expect(lerCanais('pPt[255o]d(8-134)-').map((c) => [c.letra, c.de, c.ate])).toEqual([['p', 0, 255], ['P', 0, 255], ['t', 0, 255], ['fixo', 255, 255], ['d', 8, 134], ['-', 0, 0]]);
    for (const canais of ['cmy', 'dC', 'drg', 'd(0-300)', 'dz']) expect(erroNoRefletor(r(canais))).not.toBeNull();
  });
});

async function montar(config = {}) {
  const pasta = await mkdtemp(join(tmpdir(), 'mgb-cadastro-'));
  await gravarConfig({ ...(await lerConfig(pasta)), ...config }, pasta);
  const udp = createSocket('udp4');
  let dmx: Uint8Array = new Uint8Array(512);
  const universo1: Uint8Array[] = [];
  udp.on('message', (m) => { if (m.readUInt16LE(14) === 0) dmx = m.subarray(18); else universo1.push(m.subarray(18)); });
  await new Promise<void>((r) => { udp.bind(0, '127.0.0.1', r); });
  const motor = new Motor([]);
  const palco = new Palco([], motor, pasta);
  await palco.abrir();
  const cadastro = new Cadastro(motor, palco, pasta, (udp.address() as AddressInfo).port);
  await cadastro.abrir();
  fechar.push(() => { motor.parar(); cadastro.mesas.forEach((m) => m.fechar()); udp.close(); });
  return { pasta, palco, cadastro, motor, dmx: () => dmx, universo1 };
}
const PAR = { modelo: 'generico/par-rgb', modo: '4 canais: brilho, vermelho, verde, azul' };
const luz = (x = {}) => ({ nome: 'PAR', ip: '127.0.0.1', universo: 0, canal: 1, aparelho: PAR, ...x });
const acrescentar = (quantos: number, x = {}): ComandoCadastro => ({ acao: 'acrescentar', quantos, luz: luz(x) });

describe('cadastro pela página', () => {
  it('cadastra oito iguais em canais seguidos, acende uma para testar e guarda no arquivo', async () => {
    const { pasta, cadastro, dmx } = await montar();
    expect(await cadastro.comandar(acrescentar(8))).toBeNull();
    const { luzes } = cadastro.estado();
    expect(luzes.map((l) => [l.nome, l.canal])).toEqual(Array.from({ length: 8 }, (_, i) => [`PAR ${i + 1}`, 1 + i * 4]));
    expect(luzes[0]!.modelo!.nome).toBe('Genérico PAR de LED RGB');
    expect(await cadastro.comandar({ acao: 'testar', id: luzes[2]!.id, cor: '#00FF00' })).toBeNull();
    await vi.waitFor(() => expect([...dmx().subarray(8, 12)]).toEqual([255, 0, 255, 0]), 2000);
    expect([...dmx().subarray(4, 8)].slice(1)).toEqual([0, 0, 0]);
    expect((await lerConfig(pasta)).refletores).toHaveLength(8);
  });

  it('recusa canal ocupado, falta de espaço, IP errado e modelo que não existe, sem mudar nada', async () => {
    const { cadastro } = await montar();
    await cadastro.comandar(acrescentar(1));
    expect(await cadastro.comandar(acrescentar(1, { canal: 4 }))).toContain('batem com PAR');
    expect(await cadastro.comandar(acrescentar(3, { canal: 505 }))).toContain('Só cabem 2');
    expect(await cadastro.comandar(acrescentar(1, { canal: 9, ip: 'igreja.local' }))).toContain('IP');
    expect(await cadastro.comandar(acrescentar(1, { canal: 9, aparelho: { modelo: 'x', modo: 'y' } }))).toContain('modelo');
    expect(cadastro.estado().luzes).toHaveLength(1);
  });

  it('mudar de canal leva a marca da foto e a mira junto; tirar apaga as duas', async () => {
    const { pasta, cadastro, palco } = await montar();
    const moving = { aparelho: { modelo: 'lite-tek/beam-230', modo: '16-channel' }, nome: 'Moving' };
    await cadastro.comandar(acrescentar(1, moving));
    const { id } = cadastro.estado().luzes[0]!;
    await palco.comandar({ acao: 'marcar', luz: id, marcas: [{ x: 0.5, y: 0.8 }] });
    await palco.comandar({ acao: 'mirar', luz: id, pan: 0.6, tilt: 0.4, guardar: 'palco' });
    expect(await cadastro.comandar({ acao: 'mudar', id, luz: luz({ ...moving, canal: 100 }) })).toBeNull();
    const novo = cadastro.estado().luzes[0]!.id;
    expect(novo).not.toBe(id);
    expect(await lerPalco(pasta)).toMatchObject({ marcas: { [novo]: [{ x: 0.5, y: 0.8 }] }, miras: { [novo]: { palco: { pan: 0.6, tilt: 0.4 } } } });
    await cadastro.comandar({ acao: 'tirar', id: novo });
    expect(await lerPalco(pasta)).toEqual({ foto: null, marcas: {}, miras: {} });
    expect(cadastro.mesas).toEqual([]);
  });

  it('mexer numa luz não refaz o outro universo, e universo sem luz é apagado', async () => {
    const { cadastro, universo1 } = await montar();
    await cadastro.comandar(acrescentar(1));
    const [zero] = cadastro.mesas;
    await cadastro.comandar(acrescentar(1, { universo: 1 }));
    expect(cadastro.mesas[0]).toBe(zero);
    await vi.waitFor(() => expect(universo1.at(-1)?.[0]).toBeGreaterThan(0), 3000);
    await cadastro.comandar({ acao: 'tirar', id: cadastro.estado().luzes[1]!.id });
    await vi.waitFor(() => expect(universo1.at(-1)!.every((v) => v === 0)).toBe(true));
  });

  it('dois pedidos ao mesmo tempo não se atropelam', async () => {
    const { pasta, cadastro } = await montar();
    await Promise.all([1, 11, 21].map((canal) => cadastro.comandar(acrescentar(1, { canal, nome: `L${canal}` }))));
    expect((await lerConfig(pasta)).refletores.map((r) => r.nome)).toEqual(['L1', 'L11', 'L21']);
  });

  it('as rotas pedem a senha e recusam pedido torto', async () => {
    const { cadastro, palco } = await montar();
    const s = criarServidor({ senha: '123456', estado: () => ({}), comandar: () => undefined, palco, cadastro });
    await new Promise<void>((r) => { s.listen(0, '127.0.0.1', r); });
    fechar.push(() => s.close());
    const pedir = (caminho: string, corpo?: unknown, senha = '123456') => fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}${caminho}`, { method: corpo ? 'POST' : 'GET', headers: { 'x-senha': senha }, ...(corpo ? { body: JSON.stringify(corpo) } : {}) });
    expect((await pedir('/luzes')).headers.get('content-type')).toContain('html');
    expect((await pedir('/luzes/estado', undefined, '000000')).status).toBe(401);
    expect((await (await pedir('/luzes/modelos?busca=beam')).json() as { total: number }).total).toBeGreaterThan(3);
    expect((await (await pedir('/luzes/modelo?id=lite-tek/beam-230')).json() as { modos: { explicado: string[] }[] }).modos[0]!.explicado.slice(0, 3)).toEqual(['disco de cores', 'obturador aberto (255)', 'dimmer (brilho geral)']);
    expect((await pedir('/luzes/modelo?id=nada')).status).toBe(404);
    expect((await pedir('/luzes/comando', { acao: 'acrescentar' })).status).toBe(400);
    expect((await pedir('/luzes/comando', acrescentar(2))).status).toBe(200);
  });
});

describe('conversores na rede', () => {
  it('monta e lê a resposta do ArtPoll', () => {
    const c = { ip: '192.168.0.60', nome: 'Luz da igreja', universos: [0x123, 0x124] };
    const p = resposta(c);
    expect([p.length, p.readUInt16LE(8), p.readUInt16LE(14)]).toEqual([239, 0x2100, 6454]);
    expect(lerResposta(p)).toEqual(c);
    expect(lerResposta(p.subarray(0, 100))).toBeNull();
    expect(lerResposta(Buffer.from('outra coisa qualquer'))).toBeNull();
  });
  it('acha o palco simulado', async () => {
    const simulado = await abrirSimulado(0, 0);
    fechar.push(simulado.fechar);
    expect(await procurar(300, ['127.0.0.1'], simulado.portaArtnet)).toEqual([{ ip: '127.0.0.1', nome: 'Palco simulado', universos: [0] }]);
  });
});
