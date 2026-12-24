import { tr } from '@/lib/idioma';
import { HERTZ_DA_GRAVACAO, PASTA_DA_ESCUTA, type Analise, type DoTrabalhador, type Etapa, type Instrumento, type NotaOuvida, type OuvirComo, type ParaOTrabalhador, type Pedido } from '@mgb/escuta';

export type Faixas = Record<Instrumento, Blob>;
export interface Resultado { analise: Analise; faixas: Faixas | null }

/** Dá para ouvir neste aparelho? Precisa do navegador, com WebAssembly. */
export const daParaOuvir = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && typeof OfflineAudioContext !== 'undefined';

/** Separar pede uns 3 GB de memória livre. Celular e tablet não dão conta: a aba fecha no meio. */
export function daParaSeparar(): boolean {
  if (!daParaOuvir() || !window.matchMedia?.('(pointer: fine)').matches) return false;
  const memoria = (navigator as { deviceMemory?: number }).deviceMemory;
  return memoria === undefined || memoria >= 8;
}

const MAIOR = 300 * 1024 * 1024;
/** Mais do que isto não é uma música, e a conta não caberia na memória. */
const MAIS_LONGA = 12 * 60;

async function abrir(arquivo: Blob): Promise<Float32Array[]> {
  if (arquivo.size > MAIOR) throw new Error(tr('Este arquivo é grande demais. Escolha um de até 300 MB.'));
  const som = await new OfflineAudioContext(2, 1, HERTZ_DA_GRAVACAO).decodeAudioData(await arquivo.arrayBuffer())
    .catch(() => { throw new Error(tr('Não consegui abrir este arquivo. Use MP3, M4A, WAV ou OGG.')); });
  if (som.duration < 15) throw new Error(tr('A gravação é curta demais. Escolha uma com pelo menos 15 segundos.'));
  if (som.duration > MAIS_LONGA) throw new Error(tr('A gravação passa de 12 minutos. Escolha uma música só.'));
  return Array.from({ length: Math.min(2, som.numberOfChannels) }, (_, c) => som.getChannelData(c).slice());
}

/**
 * Quem ouve a música, num trabalhador à parte para a tela não travar. O áudio fica no aparelho (ADR 0011).
 * Um por tela: `fechar` devolve a memória.
 */
export function criarOuvinte(aoAndar: (etapa: Etapa, feito: number) => void) {
  let trabalhador: Worker | null = null;
  let recusarAtual: ((e: Error) => void) | null = null;

  const pedir = (p: ParaOTrabalhador, leva: Transferable[] = []) => new Promise<Resultado>((resolver, recusar) => {
    recusarAtual = recusar;
    trabalhador ??= new Worker(`${PASTA_DA_ESCUTA}trabalhador.js`, { type: 'module' });
    trabalhador.onmessage = ({ data }: MessageEvent<DoTrabalhador>) => {
      if (data.tipo === 'andou') { aoAndar(data.etapa, data.feito); return; }
      if (data.tipo === 'erro') { recusar(new Error(data.mensagem)); return; }
      if (data.tipo === 'notas') return;
      const f = data.faixas;
      resolver({ analise: data.analise, faixas: f && (Object.fromEntries(Object.entries(f).map(([k, v]) => [k, new Blob([v], { type: 'audio/wav' })])) as Faixas) });
    };
    trabalhador.onerror = () => { fechar(); recusar(new Error(NAO_ABRIU)); };
    trabalhador.postMessage(p, leva);
  });

  function fechar() {
    trabalhador?.terminate();
    trabalhador = null;
  }
  return {
    ouvir: async (arquivo: Blob, separar: boolean, pedido: Pedido) => {
      const canais = await abrir(arquivo);
      return pedir({ tipo: 'ouvir', canais, separar, pedido }, canais.map((c) => c.buffer));
    },
    /** Refaz andamento, compassos e partes. Só depois de `ouvir` ou `reabrir`, com o mesmo trabalhador. */
    montar: (pedido: Pedido) => pedir({ tipo: 'montar', pedido }),
    /** Uma escuta guardada de outro dia: depois disto, `montar` também funciona. */
    reabrir: async (gravacao: Blob, faixas: Faixas | null, antes: Analise, pedido: Pedido) => {
      const canais = await abrir(gravacao);
      const wavs = faixas && (Object.fromEntries(await Promise.all(Object.entries(faixas).map(async ([k, b]) => [k, await b.arrayBuffer()]))) as Record<Instrumento, ArrayBuffer>);
      return pedir({ tipo: 'reabrir', canais, faixas: wavs, antes, pedido }, [...canais.map((c) => c.buffer), ...(wavs ? Object.values(wavs) : [])]);
    },
    podeMontar: () => trabalhador !== null,
    parar: () => { fechar(); recusarAtual?.(new Error(PAROU)); },
    fechar,
  };
}
export const PAROU = 'parou';
const NAO_ABRIU = tr('Não consegui ouvir a música neste navegador. Atualize a página e tente de novo.');

/** Ouve um instrumento sozinho, nota por nota. Um trabalhador para cada vez: os modelos são grandes e não ficam na memória. */
export function criarTranscritor(aoAndar: (feito: number) => void) {
  let parar = () => undefined as void;
  return {
    ouvir: async (som: Blob, como: OuvirComo): Promise<NotaOuvida[]> => {
      let parou = false;
      parar = () => { parou = true; };
      const canais = await abrir(som);
      if (parou) throw new Error(PAROU);
      const trabalhador = new Worker(`${PASTA_DA_ESCUTA}trabalhador.js`, { type: 'module' });
      try {
        return await new Promise<NotaOuvida[]>((resolver, recusar) => {
          parar = () => recusar(new Error(PAROU));
          trabalhador.onmessage = ({ data }: MessageEvent<DoTrabalhador>) => {
            if (data.tipo === 'andou') aoAndar(data.feito);
            else if (data.tipo === 'erro') recusar(new Error(data.mensagem));
            else if (data.tipo === 'notas') resolver(data.notas);
          };
          trabalhador.onerror = () => recusar(new Error(NAO_ABRIU));
          trabalhador.postMessage({ tipo: 'transcrever', canais, como } satisfies ParaOTrabalhador, canais.map((c) => c.buffer));
        });
      } finally { trabalhador.terminate(); }
    },
    parar: () => parar(),
  };
}
export type Ouvinte = ReturnType<typeof criarOuvinte>;
