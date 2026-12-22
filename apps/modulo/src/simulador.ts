import type { Mensagem } from '@mgb/protocolo';
import { Modulo } from './modulo.js';
import { tocar, type Demonstracao } from './musico.js';
import type { Acao } from './servidor.js';

const GUARDADAS = 100;

/** Junta o módulo, o músico de mentira e o registro que a página mostra. */
export class Simulador {
  /** Texto da página sobre a porta MIDI. */
  porta = 'Abrindo a porta MIDI…';
  tocando: Demonstracao | null = null;
  readonly modulo: Modulo;
  private registro: { n: number; texto: string }[] = [];
  private n = 0;
  private parar: (() => void) | null = null;

  constructor(private readonly paraOApp: (m: Mensagem) => void) {
    this.modulo = new Modulo((m) => this.enviar(m));
  }

  receber(m: Mensagem) { this.anotar('app →', m); this.modulo.receber(m); }

  private enviar(m: Mensagem) { this.anotar('→ app', m); this.paraOApp(m); }

  agir(a: Acao) {
    if (a.acao === 'nota') {
      const origem = a.instrumento === 'corda' ? { instrumento: a.instrumento, corda: a.corda } : { instrumento: a.instrumento };
      this.enviar(a.ligada ? { tipo: 'toca', origem, nota: a.nota, forca: 100 } : { tipo: 'solta', origem, nota: a.nota });
      return;
    }
    this.parar?.();
    this.parar = a.acao === 'tocar' ? tocar(a.quem, a.bpm, a.erroMs, (m) => this.enviar(m)) : null;
    this.tocando = a.acao === 'tocar' ? a.quem : null;
  }

  estado() {
    return {
      porta: this.porta, tocando: this.tocando, comApp: this.modulo.comApp, andamento: this.modulo.andamento,
      luzes: [...this.modulo.luzes.values()], registro: this.registro,
    };
  }

  private anotar(sentido: string, m: Mensagem) {
    // Passam o tempo todo e esconderiam o resto.
    if ((m.tipo === 'relogio' && m.acao === 'pulso') || (m.tipo === 'comando' && m.nome === 'vida')) return;
    const { tipo, ...resto } = m;
    this.registro = [...this.registro.slice(1 - GUARDADAS), { n: ++this.n, texto: `${sentido} ${tipo} ${JSON.stringify(resto)}` }];
  }

  fechar() { this.parar?.(); this.modulo.fechar(); }
}
