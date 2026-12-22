import { describe, expect, it } from 'vitest';
import { detectarFrequencia } from './microfone';
import { brilho, cromaDe, OuvinteAtaques, OuvinteNotas, reconhecerAcorde, reduzir, volume } from './ouvido';

const TAXA = 48_000;
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Corda dedilhada sintética (Karplus-Strong): ataque, harmônicos e decaimento, como violão. */
function corda(midi: number, segundos: number, semente = midi): Float32Array {
  const periodo = TAXA / hz(midi);
  const n = Math.floor(periodo - 0.5); // a média de duas amostras atrasa meia amostra
  const frac = periodo - n - 0.5;
  let s = semente * 7919 + 1;
  const ruido = () => { s = (s * 16807) % 2147483647; return s / 1073741824 - 1; };
  // Corda puxada a 1/5 do comprimento (triângulo), com um pouco de ruído do dedo.
  const pico = (n + 2) / 5;
  const linha = Array.from({ length: n + 2 }, (_, i) => (i < pico ? i / pico : (n + 2 - i) / (n + 2 - pico)) * 2 - 1 + 0.2 * ruido());
  const saida = new Float32Array(Math.floor(segundos * TAXA));
  for (let i = 0; i < saida.length; i++) {
    const k = i < linha.length ? linha[i]! : 0;
    if (i < linha.length) { saida[i] = k; continue; }
    const a = saida[i - n]!, b = saida[i - n - 1]!, c = saida[i - n - 2] ?? 0;
    const m0 = 0.5 * (a + b), m1 = 0.5 * (b + c);
    saida[i] = 0.997 * (m0 * (1 - frac) + m1 * frac);
  }
  return saida.map((v) => v * 0.25);
}
const soma = (partes: Float32Array[]) => partes[0]!.map((_, i) => partes.reduce((t, p) => t + p[i]!, 0));
const acorde = (notas: number[]) => soma(notas.map((n) => corda(n, 1))).slice(TAXA * 0.1, TAXA * 0.1 + 16_384);

describe('altura das cordas', () => {
  it.each([28, 33, 38, 43])('baixo: acha a nota MIDI %i', (midi) => {
    const buf = reduzir(corda(midi, 0.5).slice(9600, 9600 + 8192), 4);
    const f = detectarFrequencia(buf, TAXA / 4, 35, 420)!;
    expect(Math.abs(1200 * Math.log2(f / hz(midi)))).toBeLessThan(25);
  });
  it.each([40, 45, 50, 55, 59, 64, 72])('violão: acha a nota MIDI %i', (midi) => {
    const buf = reduzir(corda(midi, 0.5).slice(4800, 4800 + 4096), 2);
    const f = detectarFrequencia(buf, TAXA / 2)!;
    expect(Math.abs(1200 * Math.log2(f / hz(midi)))).toBeLessThan(25);
  });
});

/** Passa um áudio inteiro pelo ouvinte, em quadros de 16 ms, como o navegador faz. */
function ouvir(audio: Float32Array) {
  const ouvinte = new OuvinteNotas();
  const notas: number[] = [];
  for (let fim = 4096; fim <= audio.length; fim += 800) {
    const janela = audio.slice(fim - 4096, fim);
    const f = detectarFrequencia(reduzir(janela, 2), TAXA / 2);
    const nota = ouvinte.quadro(fim / 48, f, volume(janela.slice(-1024)), brilho(janela.slice(-1024)));
    if (nota !== null) notas.push(nota);
  }
  return notas;
}
const seguidas = (...partes: Float32Array[]) => {
  const total = new Float32Array(4096 + partes.reduce((t, p) => t + p.length, 0));
  let i = 4096;
  for (const p of partes) { total.set(p, i); i += p.length; }
  return total;
};

describe('ouvinte de notas', () => {
  it('cada nota tocada aparece uma vez só', () => {
    expect(ouvir(seguidas(corda(40, 0.7), corda(48, 0.7), corda(55, 0.7)))).toEqual([40, 48, 55]);
  });
  it('a mesma nota tocada duas vezes conta duas vezes', () => {
    expect(ouvir(seguidas(corda(45, 0.7, 3), corda(45, 0.7, 5)))).toEqual([45, 45]);
  });
  it('silêncio não gera nota', () => {
    expect(ouvir(new Float32Array(TAXA))).toEqual([]);
  });
});

const FORMAS: Record<string, number[]> = {
  C: [48, 52, 55, 60, 64], G: [43, 47, 50, 55, 59, 67], D: [50, 57, 62, 66], Em: [40, 47, 52, 55, 59, 64],
  Am: [45, 52, 57, 60, 64], A: [45, 52, 57, 61, 64], E: [40, 47, 52, 56, 59, 64], Dm: [50, 57, 62, 65],
  F: [41, 48, 53, 57, 60, 65], Bm: [47, 54, 59, 62, 66],
};

describe('reconhecer acorde', () => {
  it.each(Object.entries(FORMAS))('%s é reconhecido como ele mesmo', (nome, notas) => {
    expect(reconhecerAcorde(cromaDe(acorde(notas), TAXA), notas)).toMatchObject({ certo: true, nome });
  });
  // Formas do módulo "No culto": notas a mais ou trocadas, acorde pequeno, capotraste e baixo invertido.
  const DO_CULTO: [string, number[]][] = [
    ['Em7', [40, 47, 52, 55, 62, 67]], ['Cadd9', [48, 52, 55, 62, 67]], ['Dsus4', [50, 57, 62, 67]], ['G', [43, 47, 50, 55, 62, 67]],
    ['D/F#', [42, 50, 57, 62, 66]], ['G/B', [47, 50, 55, 59, 67]], ['F#m', [42, 49, 54, 57, 61, 66]],
    ['G', [59, 62, 67]], ['D', [57, 62, 66]], ['Em', [59, 64, 67]], ['C', [60, 64, 67]],
  ];
  it.each(DO_CULTO)('%s do módulo "No culto" passa', (nome, notas) => {
    expect(reconhecerAcorde(cromaDe(acorde(notas), TAXA), notas, nome).certo).toBe(true);
  });
  // Formas do módulo "Com a banda": sétimas, pestana de F#m e os acordes pequenos de Lá.
  const COM_A_BANDA: [string, number[]][] = [
    ['D7', [50, 57, 60, 66]], ['G7', [43, 47, 50, 55, 59, 65]], ['E7', [40, 47, 50, 56, 59, 64]],
    ['A', [57, 61, 64]], ['E', [56, 59, 64]], ['F#m', [57, 61, 66]],
  ];
  it.each(COM_A_BANDA)('%s do módulo "Com a banda" passa', (nome, notas) => {
    expect(reconhecerAcorde(cromaDe(acorde(notas), TAXA), notas, nome).certo).toBe(true);
  });
  it('sem a sétima, o acorde com 7 não passa', () => {
    const [d7, g7, e7] = COM_A_BANDA.map((d) => d[1]) as [number[], number[], number[]];
    for (const [simples, pedido, nome] of [[FORMAS.D!, d7, 'D7'], [FORMAS.G!, g7, 'G7'], [FORMAS.E!, e7, 'E7']] as const) {
      expect([nome, reconhecerAcorde(cromaDe(acorde(simples), TAXA), pedido, nome).certo]).toEqual([nome, false]);
    }
  });
  it('o acorde simples não passa no lugar do acorde com nota a mais ou trocada', () => {
    const [em7, cadd9, dsus4] = DO_CULTO.map((d) => d[1]) as [number[], number[], number[]];
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.Em!), TAXA), em7, 'Em7')).toMatchObject({ certo: false, nome: 'Em' });
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.G!), TAXA), em7, 'Em7')).toMatchObject({ certo: false, nome: 'G' });
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.C!), TAXA), cadd9, 'Cadd9')).toMatchObject({ certo: false, nome: 'C' });
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.D!), TAXA), dsus4, 'Dsus4')).toMatchObject({ certo: false, nome: 'D' });
  });
  it('tocar G quando se pede C não passa', () => {
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.G!), TAXA), FORMAS.C!)).toMatchObject({ certo: false, nome: 'G' });
  });
  it('Em no lugar de E não passa', () => {
    expect(reconhecerAcorde(cromaDe(acorde(FORMAS.Em!), TAXA), FORMAS.E!)).toMatchObject({ certo: false, nome: 'Em' });
  });
  it('power chord é comparado com power chords', () => {
    expect(reconhecerAcorde(cromaDe(acorde([43, 50, 55]), TAXA), [43, 50, 55])).toMatchObject({ certo: true, nome: 'G5' });
    expect(reconhecerAcorde(cromaDe(acorde([45, 52, 57]), TAXA), [43, 50, 55])).toMatchObject({ certo: false, nome: 'A5' });
  });
  it('uma corda sozinha não vale como acorde', () => {
    expect(reconhecerAcorde(cromaDe(acorde([48]), TAXA), FORMAS.C!).certo).toBe(false);
  });
});

describe('ouvinte de ataques', () => {
  const contar = (audio: Float32Array) => {
    const ouvinte = new OuvinteAtaques();
    let n = 0;
    for (let fim = 1024; fim <= audio.length; fim += 800) {
      const fatia = audio.slice(fim - 1024, fim);
      if (ouvinte.quadro(fim / 48, volume(fatia), brilho(fatia))) n++;
    }
    return n;
  };
  const batidas = (notas: number[], vezes: number, intervalo: number) => {
    const total = new Float32Array(TAXA * (vezes * intervalo + 1));
    // As cordas batem com 12 ms de diferença, e a batida anterior continua soando por baixo.
    for (let v = 0; v < vezes; v++) notas.forEach((n, k) => {
      const inicio = Math.floor(TAXA * (0.1 + v * intervalo + k * 0.012));
      corda(n, 0.9, n + v * 13).forEach((x, i) => { total[inicio + i]! += x; });
    });
    return total;
  };
  it.each([0.86, 0.43, 0.33, 0.2])('conta cada batida do acorde, a cada %s s', (intervalo) => {
    expect(contar(batidas(FORMAS.Em!, 8, intervalo))).toBe(8);
  });
});
