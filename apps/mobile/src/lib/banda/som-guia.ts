import { avisoDaVoz, msDoPulsoDe, pulsosEntre, type Andamento } from '@mgb/contratos';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { audio, clique } from '../ensino/som';
import type { Relogio } from './relogio';
import { emPerformance } from './usar-banda';

/*
 * O som da faixa guia: cliques e a voz do próprio aparelho dizendo a próxima parte. Só no navegador, por enquanto.
 */

export interface PrefsGuia { clique: boolean; voz: boolean; /** Ouve este tanto antes, em ms, para compensar fone sem fio. */ adianta: number;
  /** Clique só no lado esquerdo, para a mesa separar do que vai às caixas. A voz não dá para separar, então cala. */ dividir: boolean }
const PADRAO: PrefsGuia = { clique: true, voz: true, adianta: 0, dividir: false };
export const ADIANTA_MAXIMO = 400;
const CHAVE = 'mgb.guia';
const ouvintes = new Set<() => void>();
let prefs: PrefsGuia | null = null;

function lerPrefs(): PrefsGuia {
  if (prefs) return prefs;
  let lidas: Partial<PrefsGuia> = {};
  try { lidas = JSON.parse(globalThis.localStorage?.getItem(CHAVE) ?? '{}') as Partial<PrefsGuia>; } catch { /* bloqueado ou estragado: vale o padrão */ }
  const adianta = Number(lidas.adianta);
  return (prefs = {
    clique: lidas.clique !== false, voz: lidas.voz !== false, dividir: lidas.dividir === true,
    adianta: Number.isFinite(adianta) ? Math.max(-ADIANTA_MAXIMO, Math.min(ADIANTA_MAXIMO, adianta)) : 0,
  });
}
const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };

/** O que cada um quer ouvir fica no aparelho e vale em todas as telas. */
export function usePrefsGuia(): [PrefsGuia, (p: Partial<PrefsGuia>) => void] {
  const atuais = useSyncExternalStore(ouvir, lerPrefs, () => PADRAO);
  return [atuais, (p) => {
    prefs = { ...lerPrefs(), ...p };
    try { globalThis.localStorage?.setItem(CHAVE, JSON.stringify(prefs)); } catch { /* vale só agora */ }
    ouvintes.forEach((f) => f());
  }];
}

const sintese = () => (Platform.OS === 'web' && typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null);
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

function falar(texto: string) {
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

/** Chamar dentro do toque da pessoa: sem isso, o iPhone não deixa o som nem a voz começarem depois. */
export function liberarSom() {
  audio();
  const s = sintese();
  if (s && !s.speaking) { const nada = new SpeechSynthesisUtterance(' '); nada.volume = 0; s.speak(nada); }
}

/** Os sons são marcados com esta folga, para não balançarem com a tela ocupada nem com fone que atrasa. */
const FOLGA_MS = 600;
/** Aba escondida só acorda uma vez por segundo. */
const FOLGA_ESCONDIDA_MS = 1800;
/** Tempo que a voz leva para sair depois de pedida, em média. */
const VOZ_DEMORA_MS = 120;

/**
 * Diferença entre o relógio do som e o do aparelho, já com a demora até o alto-falante quando o navegador a informa.
 * A medida treme um pouco: vale a do meio das últimas.
 */
export class RelogioDoSom {
  private medidas: number[] = [];
  /** Hora do AudioContext para um som ser OUVIDO em `perf` (performance.now()). */
  para(ctx: AudioContext, perf: number): number {
    const semDemora = ctx.currentTime - performance.now() / 1000;
    const t = ctx.getOutputTimestamp?.();
    const comDemora = t?.performanceTime ? t.contextTime! - t.performanceTime / 1000 : null;
    const demora = comDemora === null ? 0 : semDemora - comDemora;
    // Fora disso é erro do navegador, e não demora de fone.
    this.medidas = [...this.medidas.slice(-14), demora >= 0 && demora < 0.5 ? comDemora ?? semDemora : semDemora];
    const meio = [...this.medidas].sort((a, b) => a - b)[Math.floor(this.medidas.length / 2)]!;
    return perf / 1000 + meio;
  }
}

const saidas = new Map<string, StereoPannerNode>();
/** Por onde o som sai: um lado só ou os dois. */
export function saidaDe(ctx: AudioContext, lado: 'esquerda' | 'direita' | 'ambos'): AudioNode {
  if (lado === 'ambos') return ctx.destination;
  let no = saidas.get(lado);
  if (no?.context !== ctx) {
    no = new StereoPannerNode(ctx, { pan: lado === 'esquerda' ? -1 : 1 });
    no.connect(ctx.destination);
    saidas.set(lado, no);
  }
  return no;
}

/** Toca a faixa guia no ritmo do plano. Trocar de plano não corta o clique, porque a grade é a mesma. */
export function useSomGuia(andamento: Andamento | null, relogio: Relogio, ligado: boolean) {
  const [p] = usePrefsGuia();
  const marcadoAte = useRef(0);
  const dita = useRef('');
  useEffect(() => {
    if (Platform.OS !== 'web' || !ligado || !andamento) return;
    const som = new RelogioDoSom();
    const marcar = () => {
      const agora = relogio.agora();
      const ctx = p.clique ? audio() : null;
      if (ctx?.state === 'running') {
        const ate = agora + p.adianta + (document.hidden ? FOLGA_ESCONDIDA_MS : FOLGA_MS);
        // Relógio acertado para trás não repete clique; plano de outra música não herda o que já passou.
        const de = Math.max(marcadoAte.current > ate + 5000 ? 0 : marcadoAte.current, agora);
        for (const { em, forte } of pulsosEntre(andamento, de, ate)) {
          const quando = som.para(ctx, emPerformance(relogio, em) - p.adianta);
          if (quando > ctx.currentTime) clique(quando, forte, saidaDe(ctx, p.dividir ? 'esquerda' : 'ambos'));
        }
        marcadoAte.current = Math.max(de, ate);
      }
      const aviso = p.voz && !p.dividir ? avisoDaVoz(andamento, agora) : null;
      if (aviso && aviso.chave !== dita.current && agora >= aviso.em - VOZ_DEMORA_MS - p.adianta && aviso.ate - agora > msDoPulsoDe(andamento)) {
        dita.current = aviso.chave;
        falar(aviso.texto);
      }
    };
    marcar();
    const t = setInterval(marcar, 50);
    return () => clearInterval(t);
  }, [andamento, relogio, ligado, p]);
  useEffect(() => {
    if (!ligado || !andamento) sintese()?.cancel();
  }, [ligado, andamento]);
  useEffect(() => () => { sintese()?.cancel(); }, []);
}
