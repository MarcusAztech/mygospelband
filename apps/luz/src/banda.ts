import { medir, Relogio, type Andamento } from '@mgb/contratos';
import type { Nuvem } from './nuvem.js';

const BASE = Date.now() - performance.now();
/** Não volta quando alguém acerta a hora do computador no meio do culto. */
const local = () => BASE + performance.now();
const esperar = (ms: number, sinal: AbortSignal) => new Promise<void>((r) => {
  if (sinal.aborted) { r(); return; }
  const t = setTimeout(r, ms);
  sinal.addEventListener('abort', () => { clearTimeout(t); r(); }, { once: true });
});

/** O andamento que alguém comanda pela faixa guia do app, no relógio do servidor. Sem internet, segue no último plano. */
export class Banda {
  andamento: Andamento | null = null;
  private readonly relogio = new Relogio(local, 0);
  private culto: string | null = null;
  private vez: AbortController | null = null;

  constructor(private readonly nuvem: Pick<Nuvem, 'hora' | 'banda'>, private readonly igrejaId: string) {}

  /** Hora do servidor. O andamento só aparece depois da primeira medida. */
  agora() { return this.relogio.agora(); }

  acompanhar(cultoId: string | null) {
    if (cultoId === this.culto) return;
    this.parar();
    this.culto = cultoId;
    if (!cultoId) return;
    this.vez = new AbortController();
    void this.manterRelogio(this.vez.signal);
    void this.ouvir(cultoId, this.vez.signal);
  }

  parar() { this.vez?.abort(); this.vez = null; this.culto = null; this.andamento = null; }

  private async manterRelogio(sinal: AbortSignal) {
    for (let vezes = 8; !sinal.aborted; vezes = 3) {
      try {
        for (let i = 0; i < vezes && !sinal.aborted; i += 1) {
          const antes = local();
          const agora = await this.nuvem.hora(sinal);
          this.relogio.guardar(medir(antes, agora, local()));
          await esperar(60, sinal);
        }
      } catch { /* sem internet: vale a última conta */ }
      await esperar(this.relogio.erro() === null ? 2000 : 20_000, sinal);
    }
  }

  private async ouvir(cultoId: string, sinal: AbortSignal) {
    let vista: string | undefined;
    while (!sinal.aborted) {
      try {
        const e = await this.nuvem.banda(this.igrejaId, cultoId, vista, sinal);
        if (sinal.aborted) return;
        // Um plano só serve com o relógio certo.
        while (this.relogio.erro() === null && !sinal.aborted) await esperar(50, sinal);
        // "0" = o servidor reiniciou e não sabe de nada: a banda continua tocando.
        if (e.versao !== '0' && !sinal.aborted) this.andamento = e.andamento;
        vista = e.versao;
      } catch {
        vista = undefined;
        await esperar(2000, sinal);
      }
    }
  }
}
