import { useEffect, useState } from 'react';

/** A voz do navegador. No app do celular vale voz-aparelho.native.ts, com a mesma interface. */

const sintese = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
const vozEmPortugues = () => {
  const vozes = sintese()?.getVoices() ?? [];
  return vozes.find((v) => /^pt[-_]BR/i.test(v.lang)) ?? vozes.find((v) => /^pt/i.test(v.lang)) ?? null;
};

/** Se o aparelho tem voz em português. O navegador carrega a lista aos poucos. */
export function useTemVoz(): boolean {
  const [tem, setTem] = useState(() => !!vozEmPortugues());
  useEffect(() => {
    const s = sintese();
    if (!s) return;
    const ver = () => setTem(!!vozEmPortugues());
    ver();
    s.addEventListener?.('voiceschanged', ver);
    return () => s.removeEventListener?.('voiceschanged', ver);
  }, []);
  return tem;
}

export function falar(texto: string) {
  const s = sintese();
  const voz = vozEmPortugues();
  if (!s || !voz) return;
  const fala = new SpeechSynthesisUtterance(texto);
  fala.voice = voz;
  fala.lang = voz.lang;
  fala.rate = 1.15;
  s.cancel();
  s.speak(fala);
}

/** Lê um texto por partes, em ritmo de explicação: o Chrome corta sozinho uma fala longa. Devolve como parar. */
export function ler(partes: string[], aoTerminar: () => void): () => void {
  const s = sintese();
  const voz = vozEmPortugues();
  if (!s || !voz || !partes.length) { aoTerminar(); return () => {}; }
  s.cancel();
  const falas = partes.map((parte) => Object.assign(new SpeechSynthesisUtterance(parte), { voice: voz, lang: voz.lang, rate: 0.95 }));
  // Se outra fala cortar esta, a última nunca chega ao fim: o erro também encerra.
  falas.forEach((fala) => { fala.onerror = aoTerminar; });
  falas.at(-1)!.onend = aoTerminar;
  falas.forEach((fala) => s.speak(fala));
  return () => { falas.forEach((fala) => { fala.onend = null; fala.onerror = null; }); s.cancel(); };
}

export const calar = () => sintese()?.cancel();

/** O iPhone só deixa a voz começar depois se ela já falou dentro de um toque da pessoa. */
export function liberarVoz() {
  const s = sintese();
  if (s && !s.speaking) { const nada = new SpeechSynthesisUtterance(' '); nada.volume = 0; s.speak(nada); }
}
