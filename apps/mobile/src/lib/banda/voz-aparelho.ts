import { useEffect, useState } from 'react';
import { IDIOMA, type Idioma } from '../idioma';
import { emFrases, melhorVoz } from './escolher-voz';

/** A voz do navegador. No app do celular vale voz-aparelho.native.ts, com a mesma interface. */

const sintese = () => (typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
const vozDe = (idioma: Idioma, semRede = false) => melhorVoz((sintese()?.getVoices() ?? []).map((v) => (
  { id: v.voiceURI, idioma: v.lang, nome: v.name, daRede: !v.localService, melhorada: false, voz: v })), idioma, semRede)?.voz ?? null;

/** Se o aparelho tem voz no idioma. O navegador carrega a lista aos poucos. */
function useTemVozDe(idioma: Idioma): boolean {
  const [tem, setTem] = useState(() => !!vozDe(idioma));
  useEffect(() => {
    const s = sintese();
    if (!s) return;
    const ver = () => setTem(!!vozDe(idioma));
    ver();
    s.addEventListener?.('voiceschanged', ver);
    return () => s.removeEventListener?.('voiceschanged', ver);
  }, [idioma]);
  return tem;
}

/** A faixa guia fala português: os nomes das partes são em português. */
export const useTemVoz = () => useTemVozDe('pt');
/** As explicações vêm no idioma do app. */
export const useTemVozDaExplicacao = () => useTemVozDe(IDIOMA);

export function falar(texto: string) {
  const s = sintese();
  // Sem rede primeiro: o aviso não pode atrasar nem sumir com a internet da igreja.
  const voz = vozDe('pt', true) ?? vozDe('pt');
  if (!s || !voz) return;
  const fala = new SpeechSynthesisUtterance(texto);
  fala.voice = voz;
  fala.lang = voz.lang;
  fala.rate = 1.15;
  s.cancel();
  s.speak(fala);
}

/** Lê um texto em ritmo de explicação, no idioma do app. Devolve como parar. */
export function ler(partes: string[], aoTerminar: () => void): () => void {
  const s = sintese();
  let voz = vozDe(IDIOMA);
  const frases = emFrases(partes);
  if (!s || !voz || !frases.length) { aoTerminar(); return () => {}; }
  let falas: SpeechSynthesisUtterance[] = [];
  const soltar = () => falas.forEach((fala) => { fala.onend = null; fala.onerror = null; });
  const dizer = (de: number) => {
    soltar();
    s.cancel();
    falas = frases.slice(de).map((frase) => Object.assign(new SpeechSynthesisUtterance(frase), { voice: voz, lang: voz!.lang, rate: 0.95 }));
    // Se outra fala cortar esta, a última nunca chega ao fim: o erro também encerra.
    falas.forEach((fala, i) => {
      fala.onerror = (e) => {
        const local = vozDe(IDIOMA, true);
        // Sem internet, a voz da rede falha: segue com a do aparelho.
        if (!voz!.localService && local && e.error !== 'interrupted' && e.error !== 'canceled') { voz = local; dizer(de + i); } else aoTerminar();
      };
    });
    falas.at(-1)!.onend = aoTerminar;
    falas.forEach((fala) => s.speak(fala));
  };
  dizer(0);
  return () => { soltar(); s.cancel(); };
}

export const calar = () => sintese()?.cancel();

/** O iPhone só deixa a voz começar depois se ela já falou dentro de um toque da pessoa. */
export function liberarVoz() {
  const s = sintese();
  if (s && !s.speaking) { const nada = new SpeechSynthesisUtterance(' '); nada.volume = 0; s.speak(nada); }
}
