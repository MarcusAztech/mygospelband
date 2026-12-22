import { comecarAndamento, irParaParte, segurarParte, type Andamento } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { comecosNoArquivo, decidirFaixa, ganhoDe, nomeDaFaixa, type Corrida } from './faixas';

// 120 BPM em 4/4: compasso de 2 s. Verso 0–8 s, refrão 8–12 s, ponte 12–16 s. O arquivo tem 500 ms antes do primeiro tempo.
const versao = { bpm: 120, compasso: '4/4', mapa: [{ parte: 'Verso', vezes: 1, compassos: 4 }, { parte: 'Refrão', vezes: 1, compassos: 2 }, { parte: 'Ponte', vezes: 1, compassos: 2 }] } as never;
const plano: Andamento = { ...comecarAndamento({ ordem: 1, titulo: 'X', versao }, 0, 0)!, inicio: 10_000 };
const COMECO = 500;

/** Anda de 20 em 20 ms, como o relógio do som, e guarda o que foi decidido. */
function rodar(planoEm: (t: number) => Andamento, de: number, ate: number) {
  const feitos: { t: number; em: number; pos: number | null }[] = [];
  let corrida: Corrida | null = null;
  for (let t = de; t < ate; t += 20) {
    const d = decidirFaixa(planoEm(t), t, 250, COMECO, corrida);
    if (d.fazer === 'tocar') { corrida = d.corrida; feitos.push({ t, em: d.corrida.em, pos: d.corrida.pos }); }
    if (d.fazer === 'parar') { corrida = null; feitos.push({ t, em: d.em, pos: null }); }
  }
  return feitos.map(({ em, pos }) => [em, pos]);
}

describe('faixas separadas no andamento', () => {
  it('sabe onde cada parte está no arquivo', () => {
    expect(comecosNoArquivo(plano, COMECO)).toEqual([500, 8500, 12_500]);
    expect(comecosNoArquivo({ ...plano, partes: [{ nome: 'Livre', compassos: null }] }, 0)).toBeNull();
  });

  it('na ordem do mapa toca direto, sem corte, do primeiro tempo ao fim', () => {
    expect(rodar(() => plano, 8000, 30_000)).toEqual([[10_000, 500], [26_000, null]]);
  });

  it('repetir o refrão volta o arquivo no primeiro tempo', () => {
    const repetido = irParaParte(plano, 1, 20_000)!;
    expect(rodar((t) => (t < 20_000 ? plano : repetido), 8000, 40_000)).toEqual([[10_000, 500], [22_000, 8500], [30_000, null]]);
  });

  it('segurar volta a cada passada e, ao soltar, segue', () => {
    const preso = segurarParte(plano, true, 19_000)!;
    const solto = segurarParte(preso, false, 23_000)!;
    expect(rodar((t) => (t < 19_000 ? plano : t < 23_000 ? preso : solto), 8000, 40_000)).toEqual([[10_000, 500], [22_000, 8500], [30_000, null]]);
  });

  it('comando em cima da hora não muda o que já foi marcado', () => {
    // O pedido chega 100 ms antes da ponte: ela já está marcada, e o verso vem depois dela.
    const novo = irParaParte(plano, 0, 21_900)!;
    expect(rodar((t) => (t < 21_900 ? plano : novo), 8000, 27_000)).toEqual([[10_000, 500], [26_000, 500]]);
  });

  it('quem entra no meio pega o ponto certo, e acertar o começo refaz na hora', () => {
    const [entrada] = rodar(() => plano, 13_000, 13_100);
    expect(entrada![1]! - entrada![0]!).toBe(500 - 10_000);
    const d = decidirFaixa(plano, 14_000, 250, 510, { em: 10_000, pos: 500, comeco: 500 });
    expect(d).toMatchObject({ fazer: 'tocar', corrida: { em: 14_030, pos: 4540 } });
  });

  it('relógio que variou pouco não corta o som', () => {
    expect(decidirFaixa({ ...plano, inicio: 10_015 }, 14_000, 250, COMECO, { em: 10_000, pos: 500, comeco: COMECO })).toEqual({ fazer: 'nada' });
    expect(decidirFaixa({ ...plano, inicio: 10_060 }, 14_000, 250, COMECO, { em: 10_000, pos: 500, comeco: COMECO }).fazer).toBe('tocar');
  });

  it('volume e nome', () => {
    expect([0, 5, 10, 99].map(ganhoDe)).toEqual([0, 0.25, 1, 1]);
    expect(['01_Baixo-final.wav', 'Coro.mp3', '.mp3'].map(nomeDaFaixa)).toEqual(['Baixo final', 'Coro', 'Faixa']);
  });
});
