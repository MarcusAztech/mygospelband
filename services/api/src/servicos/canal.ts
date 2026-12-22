const VALIDADE_MS = 3 * 60 * 60 * 1000;
/** Projetor, banda e coral, cada um no seu aparelho. */
const ESPERAS_POR_CULTO = 60;

/**
 * O último estado de cada culto, só na memória, e quem espera a próxima mudança.
 * Vale para uma API só; com mais de uma, isto precisa ir para o Postgres (LISTEN/NOTIFY).
 */
export class Canal<T extends { versao: string }> {
  private estados = new Map<string, { estado: T; em: number }>();
  private esperas = new Map<string, Set<() => void>>();
  /** Começa na hora de agora para não repetir número depois de reiniciar. */
  private contador = Date.now();

  /** `vazio`: o que responder de um culto sobre o qual ninguém mandou nada. */
  constructor(private readonly vazio: T, private readonly esperaMs = 25_000) {}

  ver(cultoId: string): T {
    const e = this.estados.get(cultoId);
    return !e || Date.now() - e.em > VALIDADE_MS ? this.vazio : e.estado;
  }

  protected mudar(cultoId: string, novo: (versao: string) => T): T {
    const agora = Date.now();
    for (const [id, e] of this.estados) if (agora - e.em > VALIDADE_MS) this.estados.delete(id);
    this.contador += 1;
    const estado = novo(String(this.contador));
    this.estados.set(cultoId, { estado, em: agora });
    this.soltar(cultoId);
    return estado;
  }

  /** Responde na hora se já mudou; senão segura até mudar, o tempo acabar ou quem pediu desistir. Nulo = gente demais esperando. */
  async esperar(cultoId: string, vista: string | undefined, desistiu: AbortSignal): Promise<T | null> {
    const atual = this.ver(cultoId);
    if (atual.versao !== vista || desistiu.aborted) return atual;
    const fila = this.esperas.get(cultoId) ?? new Set();
    if (fila.size >= ESPERAS_POR_CULTO) return null;
    this.esperas.set(cultoId, fila);
    await new Promise<void>((resolver) => {
      const fim = () => {
        clearTimeout(relogio);
        desistiu.removeEventListener('abort', fim);
        fila.delete(fim);
        if (fila.size === 0 && this.esperas.get(cultoId) === fila) this.esperas.delete(cultoId);
        resolver();
      };
      const relogio = setTimeout(fim, this.esperaMs);
      desistiu.addEventListener('abort', fim);
      fila.add(fim);
    });
    return this.ver(cultoId);
  }

  /** Para a API desligar sem esperar os 25 segundos. */
  fechar() { for (const id of [...this.esperas.keys()]) this.soltar(id); }

  private soltar(cultoId: string) { for (const fim of [...(this.esperas.get(cultoId) ?? [])]) fim(); }
}
