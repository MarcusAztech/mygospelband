import { describe, expect, it } from 'vitest';
import { ajusteDe, alturaDe } from './altura';
import { AFINACOES, batidasDosToques, criarSuavizador, golpeDoMetronomo, lerAfinacao, limitarBpm, BPM_MAXIMO, BPM_MINIMO } from './ferramentas';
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

describe('outras afinações', () => {
  const todas = [...AFINACOES.violao, ...AFINACOES.baixo];

  it('vão da corda mais grave para a mais aguda, e a primeira é a comum', () => {
    for (const a of todas) expect(a.notas).toEqual([...a.notas].sort((x, y) => x - y));
    expect(AFINACOES.violao[0]!.notas).toEqual(VIOLAO);
    expect(AFINACOES.baixo[0]!.notas).toEqual([28, 33, 38, 43]);
  });

  it('meio tom abaixo desce todas as cordas, e Ré na sexta desce só ela', () => {
    const notas = (valor: string) => AFINACOES.violao.find((a) => a.valor === valor)!.notas;
    expect(notas('meio')).toEqual(VIOLAO.map((n) => n - 1));
    expect(notas('re')).toEqual([38, ...VIOLAO.slice(1)]);
  });

  it('o microfone alcança cada corda, mesmo um tom e meio frouxa', () => {
    const taxa = 48000;
    for (const { valor, notas } of todas) {
      const hz = frequenciaDe(notas[0]! - 1.5);
      const som = Float32Array.from({ length: 8192 }, (_, i) => [1, 0.6, 0.4, 0.2].reduce((s, v, h) => s + 0.3 * v * Math.sin(2 * Math.PI * hz * (h + 1) * i / taxa), 0));
      const lida = alturaDe(som, taxa, ajusteDe(notas));
      expect([valor, lida && Math.abs(1200 * Math.log2(lida / hz)) < 10]).toEqual([valor, true]);
    }
  });
});

describe('metrônomo dividido', () => {
  it('sem dividir, só o primeiro pulso do compasso é forte', () => {
    expect([0, 1, 2, 3, 4].map((n) => golpeDoMetronomo(n, 4, 1).tipo)).toEqual(['forte', 'pulso', 'pulso', 'pulso', 'forte']);
  });

  it('dividido em dois, o que fica no meio soa mais fraco e a luz espera o próximo pulso', () => {
    const golpes = Array.from({ length: 7 }, (_, n) => golpeDoMetronomo(n, 3, 2));
    expect(golpes.map((g) => g.tipo)).toEqual(['forte', 'meio', 'pulso', 'meio', 'pulso', 'meio', 'forte']);
    expect(golpes.map((g) => g.pulso)).toEqual([0, 0, 1, 1, 2, 2, 0]);
  });
});
