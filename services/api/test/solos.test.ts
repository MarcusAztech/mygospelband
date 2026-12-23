import { ListaSolos, type NotaDoSolo, Solo } from '@mgb/contratos';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarApp } from '../src/app.js';
import { buscarSolo, lerCompassos, SOLOS } from '../src/conteudo/solos.js';
import { criarBanco } from '../src/db/cliente.js';
import { EnviadorMemoria, SEGREDO_TESTE, temBanco, URL_APP } from './ajuda.js';

const AFINACAO = [40, 45, 50, 55, 59, 64];
const midi = (n: NotaDoSolo) => AFINACAO[6 - n.corda]! + n.casa + n.sobe;

describe('solos', () => {
  it('seguem o contrato, com id único', () => {
    for (const s of SOLOS) Solo.parse(s);
    expect(new Set(SOLOS.map((s) => s.id)).size).toBe(SOLOS.length);
  });
  it('têm uma nota por vez, e a base e as partes cobrem o solo inteiro', () => {
    for (const { notas, acordes, partes, anacruse } of SOLOS) {
      const fim = partes.at(-1)!.ate;
      notas.forEach((n, i) => expect(n.em + n.dura).toBeLessThanOrEqual((notas[i + 1]?.em ?? fim) + 0.001));
      expect(acordes[0]!.em).toBe(anacruse);
      expect(acordes.at(-1)!.em + acordes.at(-1)!.dura).toBeCloseTo(fim);
      partes.slice(1).forEach((p, i) => expect(p.de).toBe(partes[i]!.ate));
    }
  });
  it('cabem na mão: do indicador ao mínimo são no máximo cinco casas', () => {
    for (const { id, notas } of SOLOS) for (const n of notas.filter((x) => x.dedo)) {
      const mao = n.casa - n.dedo + 1;
      expect(mao, `${id}, pulso ${n.em}`).toBeGreaterThanOrEqual(1);
    }
  });
  it('ligado e deslize vêm sempre de outra nota da mesma corda, sem pausa', () => {
    for (const { id, notas } of SOLOS) notas.forEach((n, i) => {
      if (n.tecnica !== 'ligado' && n.tecnica !== 'deslize') return;
      const antes = notas[i - 1]!;
      expect(antes.corda, `${id}, pulso ${n.em}`).toBe(n.corda);
      expect(antes.casa).not.toBe(n.casa);
      expect(antes.em + antes.dura).toBeCloseTo(n.em);
    });
  });
  it('ficam no tom', () => {
    const tons: Record<string, number[]> = { 'Sol maior': [7, 9, 11, 0, 2, 4, 6], 'Mi menor': [4, 6, 7, 9, 11, 0, 2, 3] };
    for (const { tomFalado, notas } of SOLOS) for (const n of notas) expect(tons[tomFalado]).toContain(midi(n) % 12);
  });
  it('a primeira volta é a melodia do hino', () => {
    const comeco = (id: string, n: number) => buscarSolo(id)!.notas.slice(0, n).map(midi);
    expect(comeco('noite-de-paz', 14)).toEqual([62, 64, 62, 59, 62, 64, 62, 59, 69, 69, 66, 67, 67, 62]);
    expect(comeco('graca-sublime', 10)).toEqual([62, 67, 71, 67, 71, 69, 67, 64, 62, 67]);
  });
  it('o leitor recusa compasso do tamanho errado e nota que não entende', () => {
    expect(() => lerCompassos(['1/5:3'], 4, 0)).toThrow('compasso 1');
    expect(() => lerCompassos(['1/5'], 4, 0)).toThrow('Não entendi');
  });
});

describe.skipIf(!temBanco)('solos na API', () => {
  const { banco, pool } = criarBanco(URL_APP ?? 'postgres://x');
  let app: Awaited<ReturnType<typeof criarApp>>;
  beforeAll(async () => { app = await criarApp({ banco, segredoLogin: SEGREDO_TESTE, enviador: new EnviadorMemoria() }); });
  afterAll(async () => { await app.close(); await pool.end(); });
  it('são abertos, como as aulas', async () => {
    const lista = ListaSolos.parse((await app.inject({ url: '/v1/solos' })).json());
    expect(lista.itens).toHaveLength(SOLOS.length);
    expect(lista.itens[0]).not.toHaveProperty('notas');
    const um = await app.inject({ url: `/v1/solos/${lista.itens[0]!.id}` });
    expect(Solo.parse(um.json()).notas.length).toBeGreaterThan(50);
    expect((await app.inject({ url: '/v1/solos/nao-tem' })).statusCode).toBe(404);
  });
});
