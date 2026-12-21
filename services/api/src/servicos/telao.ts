import type { ComandarTelao, EstadoTelao } from '@mgb/contratos';

const VALIDADE_MS = 3 * 60 * 60 * 1000;
/** Projetor, banda e coral, cada um no seu aparelho. */
const ESPERAS_POR_CULTO = 60;
const PARADO: EstadoTelao = { versao: '0', ativo: false, tela: null };

/**
 * O que está em cada telão, só na memória: a letra passa por aqui e não fica guardada.
 * Vale para uma API só; com mais de uma, isto precisa ir para o Postgres (LISTEN/NOTIFY).
 */
export class Teloes {
  private estados = new Map<string, EstadoTelao & { em: number }>();
  private esperas = new Map<string, Set<() => void>>();
  /** Começa na hora de agora para não repetir número depois de reiniciar. */
  private contador = Date.now();

  constructor(private readonly esperaMs = 25_000) {}

  ver(cultoId: string): EstadoTelao {
    const e = this.estados.get(cultoId);
    if (!e || Date.now() - e.em > VALIDADE_MS) return PARADO;
    return { versao: e.versao, ativo: e.ativo, tela: e.tela };
  }

  comandar(cultoId: string, c: ComandarTelao): EstadoTelao {
    const agora = Date.now();
    for (const [id, e] of this.estados) if (agora - e.em > VALIDADE_MS) this.estados.delete(id);
    this.contador += 1;
    this.estados.set(cultoId, { versao: String(this.contador), ativo: c.ativo, tela: c.ativo ? c.tela : null, em: agora });
    this.soltar(cultoId);
    return this.ver(cultoId);
  }

  /** Responde na hora se já mudou; senão segura até mudar, o tempo acabar ou quem pediu desistir. Nulo = gente demais esperando. */
  async esperar(cultoId: string, vista: string | undefined, desistiu: AbortSignal): Promise<EstadoTelao | null> {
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
