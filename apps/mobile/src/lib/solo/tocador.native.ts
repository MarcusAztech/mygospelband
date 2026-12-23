import type { Solo } from '@mgb/contratos';
import { notaDaCorda } from '../ensino/avaliacao';
import { audio, tocarNota, tocarSons } from '../ensino/som';
import type { Tocador, Trecho } from './tocador';

export type { Tocador, Trecho } from './tocador';

/** No celular o motor interpreta o código e a síntese da corda levaria muitos segundos: aqui o solo soa com a nota simples do app. */
export function criarTocador(solo: Solo): Tocador {
  let tocando: { calar: () => void; inicio: number; trecho: Trecho; porPulso: number; relogio: ReturnType<typeof setTimeout> } | null = null;
  const parar = () => { if (tocando) { clearTimeout(tocando.relogio); tocando.calar(); } tocando = null; };
  const tocador: Tocador = {
    comTimbre: false,
    async tocar(trecho, velocidade, aoFim) {
      parar();
      const ctx = audio();
      const porPulso = 60 / (solo.pulsosPorMinuto * velocidade);
      const notas = solo.notas.filter((n) => n.em >= trecho.de && n.em < trecho.ate);
      const calar = tocarSons(notas.map((n) => ({
        nota: notaDaCorda(solo.afinacao, n.corda, n.casa) + n.sobe, em: (n.em - trecho.de) * porPulso, dura: Math.max(0.12, n.dura * porPulso),
      })));
      if (!ctx || !calar) return false;
      const relogio = setTimeout(() => { if (trecho.repetir) void tocador.tocar(trecho, velocidade, aoFim); else { tocando = null; aoFim(); } }, (trecho.ate - trecho.de) * porPulso * 1000);
      tocando = { calar, inicio: ctx.currentTime + 0.05, trecho, porPulso, relogio };
      return true;
    },
    parar,
    onde() {
      const ctx = audio();
      return tocando && ctx ? Math.min(tocando.trecho.ate, tocando.trecho.de + Math.max(0, ctx.currentTime - tocando.inicio) / tocando.porPulso) : null;
    },
    ajustar() {},
    nota: (midi) => { tocarNota(midi, 1.2); },
    fechar: parar,
  };
  return tocador;
}
