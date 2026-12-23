import type { Duracao } from './banda';

/** Quanto dura cada acorde, por parte, do jeito que a pessoa acertou na banda de apoio. Fica no aparelho, por música. */
const chave = (musicaId: string) => `mgb.banda.${musicaId}`;

export function lerDuracoes(musicaId: string): Record<string, Duracao> {
  try { return JSON.parse(globalThis.localStorage?.getItem(chave(musicaId)) ?? '{}') as Record<string, Duracao>; } catch { return {}; }
}

export function guardarDuracoes(musicaId: string, duracoes: Record<string, Duracao>) {
  try { globalThis.localStorage?.setItem(chave(musicaId), JSON.stringify(duracoes)); } catch { /* sem espaço ou bloqueado: vale só agora */ }
}
