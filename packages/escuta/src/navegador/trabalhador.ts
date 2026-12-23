import * as ort from 'onnxruntime-web/wasm';
import { montar, ouvir, reabrir, type Modelos, type Ouvida } from '../analisar.js';
import { HERTZ_DA_GRAVACAO, PASTA_DA_ESCUTA, type DoTrabalhador, type ParaOTrabalhador } from '../conversa.js';
import { pelaMetade } from '../cqt.js';
import { INSTRUMENTOS, type Instrumento } from '../partes.js';
import type { ModeloDePiano } from '../piano.js';
import { separar } from '../separar.js';
import { transcrever } from '../transcrever.js';
import { emMono, gravarWav, lerWav } from '../wav.js';

/** Roda dentro do navegador da pessoa. O áudio não sai do aparelho: daqui só se baixam os modelos, do próprio servidor do app. */

const avisar = (r: DoTrabalhador, leva: Transferable[] = []) => { (self as unknown as { postMessage: (r: DoTrabalhador, leva: Transferable[]) => void }).postMessage(r, leva); };

ort.env.wasm.wasmPaths = PASTA_DA_ESCUTA;
// Mais de uma linha de trabalho só funciona com a página isolada (cabeçalhos em protecoes.ts). Sobra uma para a tela.
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)) : 1;

async function abrir(nome: string): Promise<ort.InferenceSession> {
  const r = await fetch(`${PASTA_DA_ESCUTA}${nome}`);
  // Arquivo que falta responde a página do app no lugar.
  if (!r.ok || r.headers.get('content-type')?.includes('text/html')) throw new Error('Não consegui baixar o que o app precisa para ouvir. Tente de novo daqui a pouco.');
  return ort.InferenceSession.create(new Uint8Array(await r.arrayBuffer()), { executionProviders: ['wasm'] });
}
const numeros = (d: Float32Array, dims: number[]) => new ort.Tensor('float32', d, dims);

async function abrirNotas(): Promise<Pick<Modelos, 'notas'>> {
  const notas = await abrir('notas.onnx');
  return {
    notas: async (d, dims) => {
      const r = await notas.run({ 'serving_default_input_2:0': numeros(d, dims) });
      return { soando: r['StatefulPartitionedCall:1']!.data as Float32Array, comecando: r['StatefulPartitionedCall:2']!.data as Float32Array };
    },
  };
}
async function abrirModelos(): Promise<Modelos> {
  const [acordes, notas] = await Promise.all([abrir('acordes.onnx'), abrirNotas()]);
  return { ...notas, acordes: async (d, dims) => (await acordes.run({ retrato: numeros(d, dims) })).chances!.data as Float32Array };
}
async function abrirPiano(): Promise<ModeloDePiano> {
  const [ouvido, notas] = await Promise.all([abrir('piano.onnx'), abrir('piano-notas.onnx')]);
  return {
    contexto: async (d, dims) => (await ouvido.run({ retrato: numeros(d, dims) })).contexto!.data as Float32Array,
    notas: async (c, dc, p, dp) => {
      const r = await notas.run({ contexto: numeros(c, dc), pontas: numeros(p, dp) });
      return { pares: r.pares!.data as Float32Array, sozinhas: r.sozinhas!.data as Float32Array, ajuste: r.ajuste!.data as Float32Array };
    },
  };
}

const porInstrumento = <T>(f: (k: Instrumento) => T) => Object.fromEntries(INSTRUMENTOS.map((k) => [k, f(k)])) as Record<Instrumento, T>;

let ouvida: Ouvida | null = null;
let modelos: Promise<Modelos> | null = null;

async function atender(p: ParaOTrabalhador): Promise<void> {
  if (p.tipo === 'transcrever') {
    avisar({ tipo: 'andou', etapa: 'baixar', feito: 0 });
    const dePiano = p.como === 'piano' || p.como === 'violao';
    const [notas, piano] = await Promise.all([dePiano || p.como === 'bateria' ? null : abrirNotas(), dePiano ? abrirPiano() : null]);
    avisar({ tipo: 'andou', etapa: 'ouvir', feito: 0 });
    avisar({ tipo: 'notas', notas: await transcrever(p.canais, p.como, { notas, piano }, (feito) => avisar({ tipo: 'andou', etapa: 'ouvir', feito })) });
    return;
  }
  if (p.tipo === 'montar') {
    if (!ouvida) throw new Error('A música precisa ser ouvida de novo.');
    avisar({ tipo: 'pronto', analise: montar(ouvida, p.pedido), faixas: null });
    return;
  }
  if (p.tipo === 'reabrir') {
    const { faixas } = p;
    ouvida = reabrir(pelaMetade(emMono(p.canais)), faixas && porInstrumento((k) => pelaMetade(lerWav(faixas[k]))), p.antes);
    avisar({ tipo: 'pronto', analise: montar(ouvida, p.pedido), faixas: null });
    return;
  }
  avisar({ tipo: 'andou', etapa: 'baixar', feito: 0 });
  modelos ??= abrirModelos();
  const prontos = await modelos.catch((e: unknown) => { modelos = null; throw e; });
  const inteiras = p.separar ? await separar(p.canais, {
    weights: `${self.location.origin}${PASTA_DA_ESCUTA}`, wasmPaths: PASTA_DA_ESCUTA,
    progress: ({ chunk, totalChunks }) => avisar({ tipo: 'andou', etapa: 'separar', feito: (chunk - 1) / totalChunks }),
  }) : null;
  avisar({ tipo: 'andou', etapa: 'ouvir', feito: 0 });
  const separados = inteiras && porInstrumento((k) => pelaMetade(inteiras[k]));
  ouvida = await ouvir(pelaMetade(emMono(p.canais)), separados, prontos, (feito) => avisar({ tipo: 'andou', etapa: 'ouvir', feito }));
  const faixas = inteiras && porInstrumento((k) => gravarWav(inteiras[k], HERTZ_DA_GRAVACAO));
  avisar({ tipo: 'pronto', analise: montar(ouvida, p.pedido), faixas }, faixas ? Object.values(faixas) : []);
}

self.onmessage = (e: MessageEvent<ParaOTrabalhador>) => {
  atender(e.data).catch((erro: unknown) => {
    const texto = erro instanceof Error ? erro.message : String(erro);
    // Os erros do cálculo vêm em inglês e não ajudam quem está na tela.
    console.error(erro);
    const memoria = /memory|allocation|RangeError|bad_alloc/i.test(texto);
    avisar({ tipo: 'erro', mensagem: memoria ? 'Faltou memória neste aparelho. Feche outros programas ou tente num computador com mais memória.'
      : /^(Não|A música|O modelo)/.test(texto) ? texto : 'Não consegui terminar de ouvir esta música.' });
  });
};
