import { ler, type Origem } from '@mgb/protocolo';

export type InstrumentoMidi = Origem['instrumento'];
export type EventoMidi = { tipo: 'toque' | 'solta'; nota: number; t: number;
  /** Qual corda soou (1 é a mais fina). Só o captador do módulo sabe. */
  corda?: number };

/** Começo do nome do módulo de controle (e do simulador, apps/modulo) na lista de aparelhos MIDI. Sem o acento, que cada sistema grava de um jeito. */
const MODULO = 'MyGospelBand';
export const ehModulo = (nome: string | null | undefined) => !!nome?.includes(MODULO);
/** Hora mais velha que isto não é do toque: é de um relógio com outra base. */
const ATRASO_MAXIMO_MS = 1000;

/**
 * Lê uma mensagem MIDI. O módulo manda vários instrumentos no mesmo cabo, um por canal, e só passam os `aceitos`.
 * Teclado e bateria comuns usam o canal que quiserem, então deles passa tudo.
 */
export function lerEvento(dados: Uint8Array, aparelho: string, aceitos: InstrumentoMidi[], t: number): EventoMidi | null {
  if (ehModulo(aparelho)) {
    const m = ler(dados);
    if (m?.tipo !== 'toca' && m?.tipo !== 'solta') return null;
    if (!aceitos.includes(m.origem.instrumento)) return null;
    return { tipo: m.tipo === 'toca' ? 'toque' : 'solta', nota: m.nota, t, ...(m.origem.instrumento === 'corda' && { corda: m.origem.corda }) };
  }
  const [status = 0, nota = 0, forca = 0] = dados;
  const comando = status & 0xf0;
  if (comando === 0x90 && forca > 0) return { tipo: 'toque', nota, t };
  return comando === 0x80 || comando === 0x90 ? { tipo: 'solta', nota, t } : null;
}

/** O módulo conta quais placas tem ligadas. Nulo se a mensagem é outra. */
export function temCaptador(dados: Uint8Array): boolean | null {
  const m = ler(dados);
  return m?.tipo === 'comando' && m.nome === 'placas' ? m.dados.placas.some((p) => p.tipo === 'captador') : null;
}

/** Hora em que a nota chegou ao aparelho, mesmo que a tela tenha engasgado antes de tratá-la. Sem ela, vale agora. */
export const horaDoEvento = (carimbo: number | undefined, agora: number) =>
  carimbo && carimbo <= agora && agora - carimbo < ATRASO_MAXIMO_MS ? carimbo : agora;
