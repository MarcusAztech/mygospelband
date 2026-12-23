import type { PontoPalco } from '@mgb/contratos';
import type { Aparelho, Quadro } from './motor.js';

/**
 * Fita LED com WLED, pela API JSON dele (https://kno.wled.ge/interfaces/json-api/).
 * O movimento é feito daqui, só com brilho, para o limite de piscadas valer sempre.
 */

export interface Estado { on?: boolean; bri?: number; tt?: number; seg?: object[] }

const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
/** O WLED conta a transição em décimos de segundo. */
const decimos = (ms: number) => Math.max(0, Math.round(ms / 100));

/** Brilho de 1 a 255; o WLED pede para apagar com on:false, não com brilho 0. */
export function brilho(porcento: number, ms: number): Estado {
  const p = Math.min(100, Math.max(0, porcento));
  return p === 0 ? { on: false, tt: decimos(ms) } : { on: true, bri: Math.max(1, Math.round(p * 2.55)), tt: decimos(ms) };
}

/** Oito trechos, como os refletores da prévia do app. */
export const TRECHOS = 8;
/** O ESP8266 aceita até 16 trechos; os que sobrarem de um uso anterior são apagados. */
const MAXIMO_DE_TRECHOS = 16;

/**
 * Estado completo da fita: uma cor para cada trecho.
 * Os trechos são sempre os mesmos: assim o WLED só troca a cor, e a passagem fica suave.
 */
export function estadoDoQuadro({ cores, intensidade }: Quadro, leds: number, ms: number): Estado {
  const n = Math.min(TRECHOS, leds);
  const seg = Array.from({ length: MAXIMO_DE_TRECHOS }, (_, id) => id >= n ? { id, stop: 0 } : {
    id, start: Math.floor((id * leds) / n), stop: Math.floor(((id + 1) * leds) / n), grp: 1, spc: 0, of: 0,
    on: true, bri: 255, fx: 0, pal: 0, col: [rgb(cores[Math.floor((id * cores.length) / n)]!)],
  });
  return { ...brilho(intensidade, ms), seg };
}

export class Fita implements Aparelho {
  pontos: (PontoPalco | null)[] = Array.from({ length: TRECHOS }, () => null);
  leds: number | null = null;
  ligada = false;
  private quadro: Quadro | null = null;
  private atual = 0;
  /** A fita perdeu alguma ordem: a próxima precisa levar a cena inteira. */
  private atrasada = true;
  private proxima: { inteira: boolean; porcento: number; ms: number } | null = null;
  private enviando = false;
  private conferirDepois = false;
  private ligadaHa = 0;

  constructor(readonly endereco: string, private readonly esperaMs = 1500) {}

  aplicar(quadro: Quadro, ms: number) {
    this.quadro = quadro;
    this.por(true, quadro.intensidade, ms);
  }

  /** O WLED tem um brilho só para a fita: ela respira inteira, no passo do trecho do meio. */
  brilhar(porcento: number, ms: number, anel?: number) {
    if (anel === undefined || this.quadro?.aneis[TRECHOS / 2] === anel) this.por(false, porcento, ms);
  }

  /** Chamado de tempos em tempos: a fita que caiu ou reiniciou recebe de novo a cena da vez. */
  vigiar() {
    this.conferirDepois = true;
    if (!this.enviando) void this.enviar();
  }

  /** O WLED pede um pedido por vez. Se chegarem vários durante um envio, vale o último. */
  private por(inteira: boolean, porcento: number, ms: number) {
    this.atual = porcento;
    this.proxima = { inteira: inteira || !!this.proxima?.inteira, porcento, ms };
    if (!this.enviando) void this.enviar();
  }

  private async enviar() {
    this.enviando = true;
    while (this.quadro && (this.proxima || this.conferirDepois)) {
      const p = this.proxima;
      this.proxima = null;
      try {
        if (!p) {
          this.conferirDepois = false;
          await this.conferir();
          this.ligada = true;
          if (this.atrasada) this.proxima ??= { inteira: true, porcento: this.atual, ms: 300 };
          continue;
        }
        if (this.leds === null) await this.conferir();
        const inteira = p.inteira || this.atrasada;
        const estado = inteira ? { ...estadoDoQuadro(this.quadro, this.leds!, p.ms), ...brilho(p.porcento, p.ms) } : brilho(p.porcento, p.ms);
        await this.pedir('/json/state', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(estado) });
        this.atrasada = false;
        this.ligada = true;
      } catch {
        this.atrasada = true;
        this.ligada = false;
      }
    }
    this.enviando = false;
  }

  /** Confere se o endereço é mesmo de um WLED, quantos LEDs tem e se ele reiniciou desde a última vez. */
  async conferir(): Promise<number> {
    const info = await (await this.pedir('/json/info')).json() as { leds?: { count?: number }; uptime?: number };
    const leds = info.leds?.count;
    if (!leds || leds < 1) throw new Error('Este aparelho não respondeu como um WLED.');
    const ligadaHa = info.uptime ?? 0;
    if (ligadaHa < this.ligadaHa || leds !== this.leds) this.atrasada = true;
    this.ligadaHa = ligadaHa;
    return (this.leds = leds);
  }

  private async pedir(caminho: string, opcoes: RequestInit = {}) {
    const r = await fetch(this.endereco + caminho, { ...opcoes, signal: AbortSignal.timeout(this.esperaMs), redirect: 'error' });
    if (!r.ok) throw new Error(`A fita respondeu ${r.status}.`);
    return r;
  }
}
