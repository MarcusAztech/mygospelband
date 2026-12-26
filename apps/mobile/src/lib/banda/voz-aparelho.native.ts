import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { IDIOMA, type Idioma } from '../idioma';
import { emFrases, melhorVoz } from './escolher-voz';

/** A voz do sistema do celular. Android e iPhone usam nomes de idioma diferentes: "pt-BR" e "pt_BR". */
let vozes: Speech.Voice[] = [];

const vozDe = (idioma: Idioma, semRede = false) => melhorVoz(vozes.map((v) => (
  { id: v.identifier, idioma: v.language, nome: v.name, daRede: /network/i.test(v.identifier), melhorada: v.quality === Speech.VoiceQuality.Enhanced, voz: v })), idioma, semRede)?.voz ?? null;

function useTemVozDe(idioma: Idioma): boolean {
  const [tem, setTem] = useState(() => !!vozDe(idioma));
  useEffect(() => {
    let vivo = true;
    void Speech.getAvailableVoicesAsync().then((lista) => {
      vozes = lista;
      if (vivo) setTem(!!vozDe(idioma));
    }).catch(() => {});
    return () => { vivo = false; };
  }, [idioma]);
  return tem;
}

/** A faixa guia fala português: os nomes das partes são em português. */
export const useTemVoz = () => useTemVozDe('pt');
/** As explicações vêm no idioma do app. */
export const useTemVozDaExplicacao = () => useTemVozDe(IDIOMA);

export function falar(texto: string) {
  // Sem rede primeiro: o aviso não pode atrasar nem sumir com a internet da igreja.
  const voz = vozDe('pt', true) ?? vozDe('pt');
  if (!voz) return;
  void Speech.stop();
  Speech.speak(texto, { voice: voz.identifier, language: voz.language, rate: 1.15 });
}

/** Lê um texto em ritmo de explicação, no idioma do app. Devolve como parar. */
export function ler(partes: string[], aoTerminar: () => void): () => void {
  let voz = vozDe(IDIOMA);
  const frases = emFrases(partes);
  if (!voz || !frases.length) { aoTerminar(); return () => {}; }
  // Cada tentativa tem um número: os avisos de uma fala já abandonada não valem.
  let vez = 0;
  const dizer = (de: number) => {
    const minha = ++vez;
    const { identifier, language } = voz!;
    const acabou = () => { if (vez === minha) aoTerminar(); };
    void Speech.stop();
    frases.slice(de).forEach((frase, i) => Speech.speak(frase, {
      voice: identifier, language, rate: 0.95, onStopped: acabou,
      // Sem internet, a voz da rede falha: segue com a do aparelho.
      onError: () => {
        const local = vozDe(IDIOMA, true);
        if (vez === minha && /network/i.test(identifier) && local) { voz = local; dizer(de + i); } else acabou();
      },
      ...(de + i === frases.length - 1 && { onDone: acabou }),
    }));
  };
  dizer(0);
  return () => { vez++; void Speech.stop(); };
}

export const calar = () => { void Speech.stop(); };
export const liberarVoz = () => {};
