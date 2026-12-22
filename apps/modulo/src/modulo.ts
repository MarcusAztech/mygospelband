import { PULSOS_POR_TEMPO, SILENCIO_MS, VERSAO, VIDA_MS, type Alvo, type Comando, type EventoRoteiro, type Mensagem } from '@mgb/protocolo';

export const PLACAS = [
  { id: 1, tipo: 'captador', nome: 'Captador da guitarra' },
  { id: 2, tipo: 'caixinha', nome: 'Caixinhas da bateria' },
  { id: 3, tipo: 'fita', nome: 'Fita do teclado' },
  { id: 4, tipo: 'midi', nome: 'Teclado MIDI' },
] as const;

export interface Luz { alvo: Alvo; nota: number; forca: number }

/** Folga para o setTimeout, que nunca acorda na hora exata. */
const PASSO_MS = 2;

/**
 * O módulo de controle, sem placa: responde ao app, guarda as luzes acesas e é dono do relógio.
 * Não sabe nada de MIDI nem de portas; só troca mensagens.
 */
export class Modulo {
  readonly luzes = new Map<string, Luz>();
  andamento = { bpm: 90, tempos: 4, clique: 0.5, tocar: false };
  /** O app deu sinal de vida e não sumiu desde então. */
  comApp = false;
  roteiro: EventoRoteiro[] = [];

  private montando: EventoRoteiro[] = [];
  private partesRecebidas = 0;
  private ultimaVida = 0;
  private vida: NodeJS.Timeout;
  private relogio: NodeJS.Timeout | null = null;
  /** Hora e pulso em que o andamento atual começou a contar: o erro do temporizador não se acumula. */
  private base = { ms: 0, pulso: 0 };
  private pulso = 0;
  private proximo = 0;
  private apagar: { tempo: number; luz: Luz }[] = [];

  constructor(private readonly enviar: (m: Mensagem) => void, private readonly agora = () => performance.now()) {
    this.vida = setInterval(() => this.vigiar(), VIDA_MS);
  }

  /** Semínimas desde o começo da música. */
  get tempo() { return this.pulso / PULSOS_POR_TEMPO; }

  apresentar() {
    this.comando({ tipo: 'comando', nome: 'ola', dados: { papel: 'modulo', versao: VERSAO, serie: 'SIMULADO', firmware: '0.1.0' } });
    this.comando({ tipo: 'comando', nome: 'placas', dados: { placas: [...PLACAS] } });
  }

  receber(m: Mensagem) {
    if (m.tipo === 'acende') this.acender(m);
    else if (m.tipo === 'apaga') this.luzes.delete(`${m.alvo}/${m.nota}`);
    else if (m.tipo === 'apaga-tudo') { for (const [k, l] of this.luzes) if (l.alvo === m.alvo) this.luzes.delete(k); }
    else if (m.tipo === 'comando') this.obedecer(m);
  }

  private obedecer(c: Comando) {
    switch (c.nome) {
      case 'ola': this.marcarVida(); this.apresentar(); break;
      case 'vida': this.marcarVida(); break;
      case 'relogio': this.comando({ tipo: 'comando', nome: 'relogio', dados: { pedido: c.dados.pedido, modulo: this.agora() } }); break;
      case 'andamento': this.mudarAndamento(c.dados); break;
      case 'roteiro': this.guardarRoteiro(c.dados); break;
      default: break; // Calibração só tem efeito em placa de verdade.
    }
  }

  private guardarRoteiro({ parte, partes, eventos }: { parte: number; partes: number; eventos: EventoRoteiro[] }) {
    if (parte === 1) { this.montando = []; this.partesRecebidas = 0; }
    // Parte perdida ou fora de ordem: fica o roteiro de antes, em vez de um pela metade.
    if (parte !== this.partesRecebidas + 1) { this.partesRecebidas = -1; return; }
    this.partesRecebidas = parte;
    this.montando.push(...eventos);
    if (parte !== partes) return;
    this.roteiro = this.montando.sort((a, b) => a.tempo - b.tempo);
    this.montando = [];
    // Chegou no meio da música: o que já passou não acende atrasado.
    this.proximo = this.primeiroDepois(this.tempo);
  }

  private primeiroDepois(tempo: number) {
    const i = this.roteiro.findIndex((e) => e.tempo >= tempo);
    return i < 0 ? this.roteiro.length : i;
  }

  private mudarAndamento(novo: Modulo['andamento']) {
    const antes = this.andamento;
    this.andamento = { ...novo };
    if (novo.tocar && !antes.tocar) this.iniciar();
    else if (!novo.tocar && antes.tocar) this.parar();
    else if (novo.tocar && novo.bpm !== antes.bpm) this.base = { ms: this.agora(), pulso: this.pulso };
  }

  private iniciar() {
    this.pulso = 0;
    this.proximo = 0;
    this.base = { ms: this.agora(), pulso: 0 };
    this.enviar({ tipo: 'relogio', acao: 'inicio' });
    this.bater();
  }

  private parar() {
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = null;
    this.enviar({ tipo: 'relogio', acao: 'parada' });
    this.apagarTudo();
  }

  private bater() {
    const msPorPulso = 60_000 / this.andamento.bpm / PULSOS_POR_TEMPO;
    while (this.base.ms + (this.pulso - this.base.pulso) * msPorPulso <= this.agora()) {
      this.enviar({ tipo: 'relogio', acao: 'pulso' });
      this.iluminar();
      this.pulso++;
    }
    this.relogio = setTimeout(() => this.bater(), PASSO_MS);
  }

  private iluminar() {
    this.apagar = this.apagar.filter(({ tempo, luz }) => {
      if (tempo > this.tempo) return true;
      const chave = `${luz.alvo}/${luz.nota}`;
      if (this.luzes.get(chave) === luz) this.luzes.delete(chave);
      return false;
    });
    for (let e = this.roteiro[this.proximo]; e && e.tempo <= this.tempo; e = this.roteiro[++this.proximo]) {
      this.apagar.push({ tempo: e.tempo + e.duracao, luz: this.acender(e) });
    }
  }

  private acender({ alvo, nota, forca }: Luz) {
    const luz = { alvo, nota, forca };
    this.luzes.set(`${alvo}/${nota}`, luz);
    return luz;
  }

  private apagarTudo() { this.luzes.clear(); this.apagar = []; }

  private marcarVida() { this.ultimaVida = this.agora(); this.comApp = true; }

  private vigiar() {
    this.comando({ tipo: 'comando', nome: 'vida', dados: {} });
    if (!this.comApp || this.agora() - this.ultimaVida < SILENCIO_MS) return;
    this.comApp = false;
    // O relógio e o clique continuam: a banda pode estar tocando.
    this.roteiro = [];
    this.proximo = 0;
    this.apagarTudo();
  }

  private comando(c: Comando) { this.enviar(c); }

  fechar() {
    clearInterval(this.vida);
    if (this.relogio) clearTimeout(this.relogio);
    this.relogio = null;
  }
}
