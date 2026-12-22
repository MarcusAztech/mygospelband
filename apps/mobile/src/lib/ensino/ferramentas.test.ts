import { describe, expect, it } from 'vitest';
import { batidasDosToques, criarSuavizador, lerAfinacao, limitarBpm, BPM_MAXIMO, BPM_MINIMO } from './ferramentas';
import { frequenciaDe } from './som';

const VIOLAO = [40, 45, 50, 55, 59, 64];
const desafinada = (nota: number, cents: number) => frequenciaDe(nota) * 2 ** (cents / 1200);

describe('afinador avulso', () => {
  it('cromático: acha a nota mais perto e quanto falta', () => {
    const r = lerAfinacao(desafinada(61, -20), null);
    expect(r.nota).toBe(61);
    expect(r.cents).toBeCloseTo(-20, 5);
  });

  it('no violão, aponta a corda mais perto mesmo quando já virou outra nota', () => {
    // Lá solta dois semitons frouxa soa Sol, que não é corda nenhuma ali perto.
    const r = lerAfinacao(frequenciaDe(43), VIOLAO);
    expect(r.nota).toBe(45);
    expect(r.cents).toBeCloseTo(-200, 5);
  });

  it('separa as duas cordas Mi pela oitava', () => {
    expect(lerAfinacao(frequenciaDe(40), VIOLAO).nota).toBe(40);
    expect(lerAfinacao(frequenciaDe(64), VIOLAO).nota).toBe(64);
  });
});

describe('leitura firme do afinador', () => {
  it('um salto isolado de oitava não aparece', () => {
    const s = criarSuavizador();
    for (let i = 0; i < 5; i++) s(i * 16, 110);
    expect(s(80, 220)).toBe(110);
  });

  it('mudar de corda aparece logo', () => {
    const s = criarSuavizador();
    for (let i = 0; i < 5; i++) s(i * 16, 110);
    let ultimo: number | null = null;
    for (let i = 5; i < 10; i++) ultimo = s(i * 16, 147);
    expect(ultimo).toBe(147);
  });

  it('segura a leitura num silêncio curto e apaga depois de um segundo', () => {
    const s = criarSuavizador();
    for (let i = 0; i < 5; i++) s(i * 16, 110);
    expect(s(500, null)).toBe(110);
    expect(s(1200, null)).toBeNull();
    // Depois de apagar, a nota velha não volta misturada com a nova.
    expect(s(1216, 200)).toBe(200);
  });
});

describe('andamento pelo toque', () => {
  it('um toque só ainda não diz o andamento', () => {
    expect(batidasDosToques([1000])).toBeNull();
  });

  it('toques a cada meio segundo dão 120', () => {
    expect(batidasDosToques([0, 500, 1000, 1500])).toBe(120);
  });

  it('uma pausa longa recomeça a conta', () => {
    expect(batidasDosToques([0, 500, 1000, 5000, 5600, 6200])).toBe(100);
  });

  it('vale o andamento recente, não o do começo', () => {
    const lentos = [0, 1000, 2000], rapidos = Array.from({ length: 8 }, (_, i) => 2500 + i * 500);
    expect(batidasDosToques([...lentos, ...rapidos])).toBe(120);
  });

  it('fica nos limites do metrônomo', () => {
    expect(batidasDosToques([0, 100, 200])).toBe(BPM_MAXIMO);
    expect(limitarBpm(10)).toBe(BPM_MINIMO);
    expect(limitarBpm(92.4)).toBe(92);
  });
});
