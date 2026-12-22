import { useCallback, useEffect, useRef, useState } from 'react';
import { somDoExercicio } from './confianca';
import { abrirEntrada, type AoQuadro } from './entrada-microfone';
import { reduzir } from './ouvido';

/*
 * Afinador pelo microfone. Detecta a altura por autocorrelação, sem serviço externo:
 * o áudio não sai do aparelho.
 */

function volumeDe(buf: Float32Array) {
  let soma = 0;
  for (const v of buf) soma += v * v;
  return Math.sqrt(soma / buf.length);
}

/** Quanto o trecho se parece com ele mesmo `lag` amostras depois. `passo` 2 compara uma amostra sim, outra não. */
function semelhancaEm(buf: Float32Array, lag: number, passo = 1) {
  let soma = 0;
  for (let i = 0, fim = buf.length - lag; i < fim; i += passo) soma += buf[i]! * buf[i + lag]!;
  return soma;
}

/** Amostras por ciclo da nota mais aguda, na busca grosseira. */
const POR_CICLO = 12;
/** Picos quase tão fortes quanto o maior merecem ser conferidos no som inteiro. */
const QUASE_IGUAL = 0.8;
const CANDIDATOS = 4;

/**
 * Frequência fundamental de um trecho de áudio, ou null se for silêncio/ruído. O padrão cobre a voz humana.
 * Procura primeiro num som reduzido e confere os melhores picos no som inteiro: o celular não dá conta de
 * testar cada distância no som inteiro 50 vezes por segundo.
 */
export function detectarFrequencia(buf: Float32Array, taxa: number, minHz = 70, maxHz = 1100): number | null {
  if (volumeDe(buf) < 0.01) return null;
  const fator = Math.max(1, Math.round(taxa / (maxHz * POR_CICLO)));
  const curto = fator === 1 ? buf : reduzir(buf, fator);
  const minCurto = Math.max(1, Math.floor(taxa / fator / maxHz));
  const maxCurto = Math.min(Math.ceil(taxa / fator / minHz), curto.length - 2);
  const corr = new Float32Array(maxCurto + 2);
  for (let lag = minCurto - 1; lag <= maxCurto + 1; lag++) corr[lag] = semelhancaEm(curto, lag, 2);

  // Só vale pico depois que a semelhança cai (evita pegar a oitava de cima).
  let caiu = false;
  const picos: number[] = [];
  for (let lag = minCurto; lag <= maxCurto; lag++) {
    if (!caiu && corr[lag]! < corr[minCurto]! * 0.5) caiu = true;
    if (caiu && corr[lag]! > 0 && corr[lag]! >= corr[lag - 1]! && corr[lag]! >= corr[lag + 1]!) picos.push(lag);
  }
  const maior = picos.reduce((m, lag) => Math.max(m, corr[lag]!), 0);
  const candidatos = picos.filter((lag) => corr[lag]! >= maior * QUASE_IGUAL).slice(0, CANDIDATOS);

  const minLag = Math.floor(taxa / maxHz);
  const maxLag = Math.min(Math.floor(taxa / minHz), buf.length - 2);
  let melhor = 0;
  let achada: number | null = null;
  for (const lagCurto of candidatos) {
    // Sobe até o topo do pico no som inteiro.
    let lag = Math.min(maxLag, Math.max(minLag, Math.round((lagCurto + pontaDoPico(corr[lagCurto - 1]!, corr[lagCurto]!, corr[lagCurto + 1]!)) * fator)));
    let a = semelhancaEm(buf, lag - 1), b = semelhancaEm(buf, lag), c = semelhancaEm(buf, lag + 1);
    while (a > b && lag > minLag) { lag--; c = b; b = a; a = semelhancaEm(buf, lag - 1); }
    while (c > b && lag < maxLag) { lag++; a = b; b = c; c = semelhancaEm(buf, lag + 1); }
    if (b > melhor) { melhor = b; achada = taxa / (lag + pontaDoPico(a, b, c)); }
  }
  return melhor < semelhancaEm(buf, minLag) * 0.3 ? null : achada;
}

/** Interpolação parabólica: onde fica o topo entre as amostras, a partir da do meio. */
const pontaDoPico = (a: number, b: number, c: number) => (a - c) / (2 * (a - 2 * b + c) || 1);

/**
 * Liga o microfone sem filtros de voz e entrega o trecho mais recente a cada quadro (cerca de 50 por segundo).
 * `tamanho` é o número de amostras do trecho (potência de 2); `t` é a hora do fim do trecho em performance.now().
 */
const abrirMicrofone = (tamanho: number, aoQuadro: AoQuadro) =>
  abrirEntrada(tamanho, (buf, taxa, t) => { somDoExercicio.quadro(volumeDe(buf)); aoQuadro(buf, taxa, t); });

/** Escuta um instrumento: cada quadro vai para `aoQuadro`. Desliga sozinho ao sair da tela. */
export function useEscuta(tamanho: number, aoQuadro: AoQuadro) {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const ref = useRef(aoQuadro);
  ref.current = aoQuadro;
  const parar = useRef<(() => void) | null>(null);
  const vivo = useRef(true);

  const ligar = useCallback(async () => {
    if (parar.current) return true;
    const r = await abrirMicrofone(tamanho, (buf, taxa, t) => ref.current(buf, taxa, t));
    if ('erro' in r) { setErro(r.erro); return false; }
    if (!vivo.current) { r.parar(); return false; } // saiu da tela enquanto o navegador pedia a permissão
    parar.current = r.parar;
    setLigado(true);
    setErro(null);
    return true;
  }, [tamanho]);

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; parar.current?.(); parar.current = null; };
  }, []);

  return { ligado, erro, ligar };
}

export function useMicrofone() {
  const [ligado, setLigado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [frequencia, setFrequencia] = useState<number | null>(null);
  const parar = useRef<(() => void) | null>(null);
  const ouvinte = useRef<((f: number | null) => void) | null>(null);

  const ligar = useCallback(async () => {
    const r = await abrirMicrofone(2048, (buf, taxa) => {
      const f = detectarFrequencia(buf, taxa);
      setFrequencia(f);
      ouvinte.current?.(f);
    });
    if ('erro' in r) { setErro(r.erro); return false; }
    parar.current = r.parar;
    setLigado(true);
    setErro(null);
    return true;
  }, []);

  useEffect(() => () => parar.current?.(), []);

  /** Recebe cada leitura (cerca de 50 por segundo) enquanto estiver ligado. */
  const ouvir = useCallback((f: ((freq: number | null) => void) | null) => { ouvinte.current = f; }, []);

  return { ligado, erro, frequencia, ligar, ouvir };
}
