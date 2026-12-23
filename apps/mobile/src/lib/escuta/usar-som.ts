import { emMono, gravarWav, HERTZ_DA_GRAVACAO, INSTRUMENTOS, type Instrumento } from '@mgb/escuta';
import { useEffect, useRef, useState } from 'react';
import { type Batida, CABECA, comClique, somar } from './mistura';
import { cabecaNoTom } from './outro-tom';
import type { Faixas } from './ouvinte';

/** A música, um instrumento sozinho ou a música sem ele. */
export type Som = 'tudo' | `so-${Instrumento}` | `sem-${Instrumento}`;

/** O que tocar. Enquanto a mistura não fica pronta, `preparando`. */
export function useSom(gravacao: Blob, faixas: Faixas | null, som: Som): { blob: Blob; preparando: boolean; falhou: boolean } {
  const [mistura, setMistura] = useState<{ som: Som; de: Faixas; blob: Blob | null } | null>(null);
  const fora = som.startsWith('sem-') ? (som.slice(4) as Instrumento) : null;
  useEffect(() => {
    if (!fora || !faixas) return;
    let vale = true;
    Promise.all(INSTRUMENTOS.filter((k) => k !== fora).map((k) => faixas[k].arrayBuffer()))
      .then((f) => vale && setMistura({ som, de: faixas, blob: new Blob([somar(f)], { type: 'audio/wav' }) }))
      .catch(() => vale && setMistura({ som, de: faixas, blob: null }));
    return () => { vale = false; };
  }, [som, fora, faixas]);
  if (!faixas || som === 'tudo') return { blob: gravacao, preparando: false, falhou: false };
  if (!fora) return { blob: faixas[som.slice(3) as Instrumento], preparando: false, falhou: false };
  const pronta = mistura?.som === som && mistura.de === faixas ? mistura : null;
  return { blob: pronta?.blob ?? gravacao, preparando: !pronta, falhou: pronta?.blob === null };
}

/** A gravação chega em MP3 e outros formatos. Vira um WAV como o das faixas, num canal só. */
async function abrirEmWav(gravacao: Blob): Promise<Blob> {
  const som = await new OfflineAudioContext(1, 1, HERTZ_DA_GRAVACAO).decodeAudioData(await gravacao.arrayBuffer());
  const canais = Array.from({ length: som.numberOfChannels }, (_, c) => som.getChannelData(c));
  return new Blob([gravarWav(emMono(canais), HERTZ_DA_GRAVACAO)], { type: 'audio/wav' });
}

/** O som em outro tom, com ou sem clique. Enquanto não fica pronto, toca como foi gravado, e `semitons` é o do que está tocando. `batidas` precisa ser sempre a mesma lista enquanto não muda. */
export function useAjustado(som: Blob, gravacao: Blob, semitons: number, batidas: Batida[] | null): { blob: Blob; razao: number; semitons: number; preparando: boolean; falhou: boolean } {
  const aberta = useRef<{ de: Blob; wav: Promise<Blob> } | null>(null);
  const clicada = useRef<{ de: Blob; batidas: Batida[]; wav: Promise<Blob> } | null>(null);
  const [pronto, setPronto] = useState<{ de: Blob; semitons: number; batidas: Batida[] | null; blob: Blob | null; razao: number } | null>(null);
  const muda = semitons !== 0 || batidas !== null;
  useEffect(() => {
    if (!muda) return;
    let vale = true;
    const abrir = () => {
      if (som !== gravacao) return Promise.resolve(som);
      if (aberta.current?.de !== som) aberta.current = { de: som, wav: abrirEmWav(som) };
      return aberta.current.wav;
    };
    const comBatidas = () => {
      if (!batidas) return abrir();
      if (clicada.current?.de !== som || clicada.current.batidas !== batidas) {
        clicada.current = { de: som, batidas, wav: abrir().then(async (w) => new Blob([comClique(await w.arrayBuffer(), batidas, HERTZ_DA_GRAVACAO)], { type: 'audio/wav' })) };
      }
      return clicada.current.wav;
    };
    void (async () => {
      const wav = await comBatidas();
      const { cabeca, razao } = cabecaNoTom(await wav.slice(0, CABECA).arrayBuffer(), semitons);
      if (vale) setPronto({ de: som, semitons, batidas, razao, blob: new Blob([cabeca, wav.slice(CABECA)], { type: 'audio/wav' }) });
    })().catch(() => {
      aberta.current = null;
      clicada.current = null;
      if (vale) setPronto({ de: som, semitons, batidas, razao: 1, blob: null });
    });
    return () => { vale = false; };
  }, [som, gravacao, semitons, batidas, muda]);
  const este = muda && pronto?.de === som && pronto.semitons === semitons && pronto.batidas === batidas ? pronto : null;
  if (este?.blob) return { blob: este.blob, razao: este.razao, semitons, preparando: false, falhou: false };
  return { blob: som, razao: 1, semitons: 0, preparando: muda && !este, falhou: !!este };
}
