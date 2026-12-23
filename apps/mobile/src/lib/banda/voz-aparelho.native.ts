import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';

/** A voz do sistema do celular. Android e iPhone usam nomes de idioma diferentes: "pt-BR" e "pt_BR". */
let voz: Speech.Voice | null = null;

export function useTemVoz(): boolean {
  const [tem, setTem] = useState(!!voz);
  useEffect(() => {
    let vivo = true;
    void Speech.getAvailableVoicesAsync().then((vozes) => {
      voz = vozes.find((v) => /^pt[-_]BR/i.test(v.language)) ?? vozes.find((v) => /^pt/i.test(v.language)) ?? null;
      if (vivo) setTem(!!voz);
    }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  return tem;
}

export function falar(texto: string) {
  if (!voz) return;
  void Speech.stop();
  Speech.speak(texto, { voice: voz.identifier, language: voz.language, rate: 1.15 });
}

/** Lê um texto por partes, em ritmo de explicação. Devolve como parar. */
export function ler(partes: string[], aoTerminar: () => void): () => void {
  if (!voz || !partes.length) { aoTerminar(); return () => {}; }
  const { identifier, language } = voz;
  let vale = true;
  const acabou = () => { if (vale) aoTerminar(); };
  void Speech.stop();
  partes.forEach((parte, i) => Speech.speak(parte, { voice: identifier, language, rate: 0.95, onError: acabou, onStopped: acabou, ...(i === partes.length - 1 && { onDone: acabou }) }));
  return () => { vale = false; void Speech.stop(); };
}

export const calar = () => { void Speech.stop(); };
export const liberarVoz = () => {};
