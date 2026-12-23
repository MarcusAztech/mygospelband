import { readFileSync } from 'node:fs';
import * as ort from 'onnxruntime-web';
import type { Instrumento, Modelos } from '../src/index.js';
import type { ModeloDePiano } from '../src/piano.js';

/** Banda de mentira para os testes: sons simples, com a resposta certa conhecida. */
export const HZ = 22_050;
const hertz = (nota: number) => 440 * 2 ** ((nota - 69) / 12);

export function tocar(som: Float32Array, nota: number, em: number, dura: number, forca: number, harmonicos = 6, hz = HZ): void {
  const de = Math.round(em * hz);
  const n = Math.round(dura * hz);
  for (let h = 1; h <= harmonicos; h += 1) {
    const w = (2 * Math.PI * hertz(nota) * h) / hz;
    if (w > Math.PI * 0.9) break;
    for (let i = 0; i < n && de + i < som.length; i += 1) {
      som[de + i]! += (forca / h ** 2) * Math.sin(w * i) * Math.min(1, i / 120) * Math.min(1, (n - i) / 400) * Math.exp((-2 * i) / hz);
    }
  }
}
/** Ruído curto e sempre igual, para o teste não depender de sorte. */
function bater(som: Float32Array, em: number, forca: number, grave: boolean): void {
  const de = Math.round(em * HZ);
  let semente = 7;
  for (let i = 0; i < 2200 && de + i < som.length; i += 1) {
    semente = (semente * 16807) % 2147483647;
    const x = grave ? Math.sin((2 * Math.PI * 60 * i) / HZ) : (semente / 2147483647) * 2 - 1;
    som[de + i]! += forca * x * Math.exp(-i / (grave ? 700 : 250));
  }
}

const ACORDES: Record<string, number[]> = { G: [43, 55, 59, 62, 67], D: [38, 54, 57, 62, 66], Em: [40, 55, 59, 64, 67], C: [36, 55, 60, 64, 67] };
export interface ParteDeMentira { acordes: string[]; canta?: boolean; sola?: boolean; bate?: boolean }
/** Toda acima dos acordes: nota de solo na mesma altura da batida se confunde com ela, e isso o app ainda erra. */
export const MELODIA = [81, 83, 86, 88, 86, 83, 84, 81];

/** Um acorde por compasso de 4. Devolve o som inteiro e cada instrumento. */
export function banda(bpm: number, comeco: number, partes: ParteDeMentira[]): { som: Float32Array; separados: Record<Instrumento, Float32Array>; solo: { nota: number; em: number }[] } {
  const t = 60 / bpm;
  const total = Math.ceil((comeco + partes.reduce((s, p) => s + p.acordes.length, 0) * 4 * t + 0.5) * HZ);
  const novo = () => new Float32Array(total);
  const separados = { voz: novo(), bateria: novo(), baixo: novo(), outros: novo() };
  const solo: { nota: number; em: number }[] = [];
  let em = comeco;
  for (const p of partes) {
    for (const nome of p.acordes) {
      const [grave, ...notas] = ACORDES[nome]!;
      for (let b = 0; b < 4; b += 1) {
        tocar(separados.baixo, grave!, em + b * t, t * 0.9, 0.25, 4);
        for (const n of notas) tocar(separados.outros, n, em + b * t, t * 0.9, 0.08);
        if (p.bate) bater(separados.bateria, em + b * t, 0.35, b % 2 === 0);
        if (p.canta) tocar(separados.voz, notas[b % notas.length]!, em + b * t, t * 0.95, 0.3, 10);
      }
      if (p.sola) MELODIA.forEach((nota, i) => { tocar(separados.outros, nota, em + (i * t) / 2, (t / 2) * 0.95, 0.3); solo.push({ nota, em: em + (i * t) / 2 }); });
      em += 4 * t;
    }
  }
  const som = novo();
  for (const x of Object.values(separados)) for (let i = 0; i < total; i += 1) som[i]! += x[i]!;
  return { som, separados, solo };
}

let abertos: Promise<Modelos> | null = null;
/** Os mesmos para todos os testes: abrir demora. */
export const modelos = () => (abertos ??= abrirModelos());

const abrir = (nome: string) => ort.InferenceSession.create(new Uint8Array(readFileSync(new URL(`../modelos/${nome}`, import.meta.url))), { executionProviders: ['wasm'] });

export async function modeloDePiano(): Promise<ModeloDePiano> {
  const [ouvido, notas] = await Promise.all([abrir('piano.onnx'), abrir('piano-notas.onnx')]);
  return {
    contexto: async (d, dims) => (await ouvido.run({ retrato: new ort.Tensor('float32', d, dims) })).contexto!.data as Float32Array,
    notas: async (c, dc, p, dp) => {
      const r = await notas.run({ contexto: new ort.Tensor('float32', c, dc), pontas: new ort.Tensor('float32', p, dp) });
      return { pares: r.pares!.data as Float32Array, sozinhas: r.sozinhas!.data as Float32Array, ajuste: r.ajuste!.data as Float32Array };
    },
  };
}

async function abrirModelos(): Promise<Modelos> {
  const [acordes, notas] = await Promise.all([abrir('acordes.onnx'), abrir('notas.onnx')]);
  return {
    acordes: async (d, dims) => (await acordes.run({ retrato: new ort.Tensor('float32', d, dims) })).chances!.data as Float32Array,
    notas: async (d, dims) => {
      const r = await notas.run({ 'serving_default_input_2:0': new ort.Tensor('float32', d, dims) });
      return { soando: r['StatefulPartitionedCall:1']!.data as Float32Array, comecando: r['StatefulPartitionedCall:2']!.data as Float32Array };
    },
  };
}
