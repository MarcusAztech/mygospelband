import type { CompassoExercicio, PecaBateria } from '@mgb/contratos';
import { dividirRoteiro, escrever, VERSAO, VIDA_MS, type Alvo, type EventoRoteiro, type Mensagem } from '@mgb/protocolo';
import { notaDaPeca } from './bateria';
import { medida } from './compasso';

/** O que o app manda ao módulo de controle: as luzes de cada nota e o andamento da aula. */

const FORCA = 100;
const DO_CENTRAL = 60;
/** Nos acordes das aulas, a nota mais grave até este Mi é a fundamental da mão esquerda. */
const GRAVE_DO_ACORDE = 52;
/** Quanto a luz da caixinha fica acesa, e o respiro que separa dois acordes iguais. Em semínimas. */
const PISCADA = 0.2;
const RESPIRO = 0.1;

/** `tempo` conta o pulso da aula, como no exercício. */
export interface LuzDaAula { tempo: number; duracao: number; alvo: Alvo; nota: number }

export function luzesDasTeclas(notas: number[]): { alvo: Alvo; nota: number }[] {
  const ateOnde = notas.length > 1 ? GRAVE_DO_ACORDE : DO_CENTRAL - 1;
  return notas.map((nota) => ({ nota, alvo: nota <= ateOnde ? 'mao-esquerda' : 'mao-direita' }));
}

/** Cada acorde fica aceso até o próximo. */
export const luzesDosAcordes = (acordes: { notas: number[]; tempo: number }[], tempos: number): LuzDaAula[] =>
  acordes.flatMap((a, i) => luzesDasTeclas(a.notas).map((l) => ({ ...l, tempo: a.tempo, duracao: (acordes[i + 1]?.tempo ?? tempos) - a.tempo - RESPIRO })));

export const luzesDosGolpes = (golpes: { tempo: number; peca?: PecaBateria }[]): LuzDaAula[] =>
  golpes.flatMap((g) => (g.peca ? [{ tempo: g.tempo, duracao: PISCADA, alvo: 'caixinha', nota: notaDaPeca(g.peca) }] : []));

export interface Aula {
  bpm: number;
  compasso?: CompassoExercicio;
  luzes: LuzDaAula[];
  /** Hora do primeiro tempo, depois da contagem, no relógio de performance.now(). */
  inicio: number;
}

export class LigacaoModulo {
  private acesas = new Map<string, { alvo: Alvo; nota: number }>();
  private vida: ReturnType<typeof setInterval>;
  private espera: ReturnType<typeof setTimeout> | null = null;
  private andamento: { bpm: number; tempos: number } | null = null;

  constructor(private readonly enviarBytes: (b: Uint8Array) => void) {
    this.enviar({ tipo: 'comando', nome: 'ola', dados: { papel: 'app', versao: VERSAO } });
    // Sem este sinal o módulo apaga as luzes: assim nada fica aceso se o app fechar de repente.
    this.vida = setInterval(() => this.enviar({ tipo: 'comando', nome: 'vida', dados: {} }), VIDA_MS);
  }

  /** Deixa acesas só estas teclas, para as aulas em que a pessoa anda no próprio tempo. */
  acender(notas: number[]) {
    const novas = new Map(luzesDasTeclas(notas).map((l) => [`${l.alvo}/${l.nota}`, l]));
    for (const [k, l] of this.acesas) if (!novas.has(k)) this.enviar({ tipo: 'apaga', ...l });
    for (const [k, l] of novas) if (!this.acesas.has(k)) this.enviar({ tipo: 'acende', ...l, forca: FORCA });
    this.acesas = novas;
  }

  /** Manda as luzes já e dá a partida no `inicio`. O clique fica com o app, que já toca o dele. */
  tocar({ bpm, compasso, luzes, inicio }: Aula) {
    this.parar();
    const m = medida(compasso);
    // O passo da grade é sempre uma colcheia; o módulo conta em semínimas, como o relógio MIDI.
    const seminimas = m.passosPorTempo / 2;
    const eventos: EventoRoteiro[] = luzes.map((l) => ({ alvo: l.alvo, nota: l.nota, forca: FORCA, tempo: l.tempo * seminimas, duracao: l.duracao * seminimas }));
    dividirRoteiro(eventos).forEach((c) => this.enviar(c));
    this.espera = setTimeout(() => {
      this.espera = null;
      this.andamento = { bpm: bpm * seminimas, tempos: m.passosPorCompasso / 2 };
      this.mandarAndamento(true);
    }, inicio - performance.now());
  }

  parar() {
    if (this.espera) clearTimeout(this.espera);
    this.espera = null;
    if (this.andamento) this.mandarAndamento(false);
    this.andamento = null;
  }

  fechar() {
    this.parar();
    this.acender([]);
    clearInterval(this.vida);
  }

  private mandarAndamento(tocar: boolean) {
    this.enviar({ tipo: 'comando', nome: 'andamento', dados: { ...this.andamento!, clique: 0, tocar } });
  }

  private enviar(m: Mensagem) {
    // O cabo pode sair no meio da aula: ela segue sem as luzes.
    try { this.enviarBytes(escrever(m)); } catch { /* módulo desligado */ }
  }
}
