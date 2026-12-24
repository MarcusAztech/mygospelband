import { describe, expect, it } from 'vitest';
import { acharBateria, type PecaDaBateria } from '../src/bateria.js';
import { HZ } from './ajuda.js';

/** Número é tambor, na altura dele em hertz. Bateria de mentira: um grave que cai, um corpo com chiado e um chiado só agudo. */
function tocar(toques: [PecaDaBateria | number, number][], segundos: number, chimbalCai = 45): Float32Array {
  const som = new Float32Array(Math.ceil(segundos * HZ));
  toques.forEach(([peca, em], k) => {
    const de = Math.round(em * HZ);
    let semente = 7 + k;
    let [a, b] = [0, 0];
    for (let i = 0; i < HZ && de + i < som.length; i += 1) {
      semente = (semente * 16807) % 2147483647;
      const ruido = (semente / 2147483647) * 2 - 1;
      const agudo = ruido - 2 * a + b;
      [a, b] = [ruido, a];
      const t = i / HZ;
      if (typeof peca === 'number') som[de + i]! += (0.35 * Math.sin(2 * Math.PI * peca * t) + 0.03 * ruido) * Math.exp(-t * 9);
      else if (peca === 'bumbo') som[de + i]! += 0.6 * Math.sin(2 * Math.PI * (55 * t + 2 * (1 - Math.exp(-t * 40)))) * Math.exp(-t * 14);
      else if (peca === 'caixa') som[de + i]! += (0.25 * Math.sin(2 * Math.PI * 200 * t) + 0.2 * ruido) * Math.exp(-t * 18);
      else som[de + i]! += 0.03 * agudo * Math.exp(-t * (peca === 'prato' ? 2.5 : chimbalCai));
    }
  });
  return som;
}

const T = 0.6;
/** Bumbo no 1 e no 3, caixa no 2 e no 4, chimbal em colcheias. */
const levada = (compassos: number): [PecaDaBateria, number][] => Array.from({ length: compassos * 8 }, (_, i): [PecaDaBateria, number][] => {
  const em = 0.5 + (i * T) / 2;
  return [['chimbal', em], ...(i % 4 === 0 ? [['bumbo', em] as [PecaDaBateria, number]] : []), ...(i % 4 === 2 ? [['caixa', em] as [PecaDaBateria, number]] : [])];
}).flat();

const so = (r: ReturnType<typeof acharBateria>, peca: PecaDaBateria) => r.filter((t) => t.peca === peca).map((t) => t.em);
const conferir = (achados: number[], certos: number[]) => {
  expect(achados).toHaveLength(certos.length);
  achados.forEach((em, i) => expect(Math.abs(em - certos[i]!)).toBeLessThan(0.03));
};

describe('ouvir a bateria', () => {
  const certos = levada(8);
  const certo = (peca: PecaDaBateria) => certos.filter(([p]) => p === peca).map(([, em]) => em);

  it('acha bumbo, caixa e chimbal, cada um na sua hora, mesmo batendo juntos', () => {
    const r = acharBateria(tocar(certos, 21));
    conferir(so(r, 'bumbo'), certo('bumbo'));
    conferir(so(r, 'caixa'), certo('caixa'));
    // O primeiro bate junto do bumbo, sem outro antes para dizer que ele estava lá.
    conferir(so(r, 'chimbal').filter((em) => em > 0.6), certo('chimbal').slice(1));
    expect(so(r, 'prato')).toEqual([]);
    expect(r.map((t) => t.em)).toEqual(r.map((t) => t.em).sort((a, b) => a - b));
    expect(r.every((t) => t.forca > 0 && t.forca <= 1)).toBe(true);
  });

  it('o som que fica soando é prato, não chimbal', () => {
    const r = acharBateria(tocar([...certos.filter(([p, em]) => !(p === 'chimbal' && em === 0.5)), ['prato', 0.5]], 21));
    conferir(so(r, 'prato'), [0.5]);
  });

  it('diz qual tambor bateu, do mais agudo ao surdo, e não confunde com bumbo nem com caixa', () => {
    // No último compasso, dois toques em cada um de quatro lugares: caixa, 160, 125 e 90 Hz.
    const antes = certos.filter(([, em]) => em < 0.5 + 28 * (T / 2) - 0.01);
    const vira = [200, 160, 125, 90].flatMap((hz, k) => [0, 1].map((n): [PecaDaBateria | number, number] => [hz === 200 ? 'caixa' : hz, 0.5 + 28 * (T / 2) + (2 * k + n) * (T / 4)]));
    const r = acharBateria(tocar([...antes, ...vira], 21));
    const tambores = r.filter((t) => t.tom);
    expect(tambores.map((t) => t.tom)).toEqual(['agudo', 'agudo', 'medio', 'medio', 'surdo', 'surdo']);
    conferir(tambores.map((t) => t.em), vira.slice(2).map(([, em]) => em));
    conferir(so(r.filter((t) => !t.tom), 'caixa'), [...antes, ...vira].filter(([p]) => p === 'caixa').map(([, em]) => em));
    conferir(so(r.filter((t) => !t.tom), 'bumbo'), antes.filter(([p]) => p === 'bumbo').map(([, em]) => em));
  });

  it('sem tambor, nenhum toque diz que é', () => {
    expect(acharBateria(tocar(certos, 21)).some((t) => t.tom)).toBe(false);
  });

  it('diz quanto o chimbal fica soando: fechado cala, aberto continua', () => {
    const soam = (cai: number) => acharBateria(tocar(certos, 21, cai)).filter((t) => t.peca === 'chimbal' && t.soa !== undefined).map((t) => t.soa!);
    // Ouvir é a parte demorada: uma vez para cada chimbal, senão o teste estoura o tempo numa máquina lenta.
    const [fechado, aberto] = [soam(45), soam(5)];
    expect(fechado.length).toBeGreaterThan(10);
    expect(Math.max(...fechado)).toBeLessThan(0.2);
    expect(aberto.length).toBeGreaterThan(10);
    expect(aberto.sort((a, b) => a - b)[Math.floor(aberto.length / 2)]).toBeGreaterThan(0.5);
  });

  it('silêncio e som curto não têm bateria', () => {
    expect(acharBateria(new Float32Array(HZ * 5))).toEqual([]);
    expect(acharBateria(new Float32Array(10))).toEqual([]);
    expect(acharBateria(new Float32Array(HZ * 5).map((_, i) => 1e-4 * Math.sin(i)))).toEqual([]);
  });
});
