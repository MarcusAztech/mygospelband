import type { DedoDaMaoDireita } from '@mgb/contratos';
import * as THREE from 'three';
import type { Alterna } from './alterna';
import type { Dedilha } from './dedilha';
import type { Medidas } from './medidas';
import { ligar } from './palco-3d';

/* A mão que toca com os dedos: dedilhando sobre a boca do violão, ou com dois dedos se revezando no contrabaixo.
   O braço vem do lado de quem toca e a mão fica parada: só os dedos mexem. */

const V = THREE.Vector3;
const DEDOS: DedoDaMaoDireita[] = ['P', 'I', 'M', 'A'];
/** Onde os dedos tocam, a contar da pestana. O polegar fica mais perto do braço do instrumento, para não bater no indicador. */
const ONDE = { dedilha: 18.9, alterna: 28.4 };
const ALTURA_CORDA = 0.17, PONTA = 0.19;
/** Quanto dura o puxão e até onde a ponta vai. */
const PUXAO_MS = 280, PUXAO = 0.55;
/** No contrabaixo o polegar apoia no captador, logo depois da corda mais grossa, e o dedo que tocou descansa quase na corda ao lado. */
const APOIO = 4.5, DESCANSO = 0.8;
/** O anelar não toca no contrabaixo: fica no ar. */
const NO_AR = 0.4;

/** O que a cena empresta para montar as peças. */
export interface Oficina {
  osso: (raioA: number, raioB: number, material: 'pele' | 'manga') => THREE.Mesh;
  esfera: (raio: number) => THREE.Mesh;
  placa: (texto: string) => THREE.Sprite;
  palheta: () => THREE.Object3D;
}
/** O que a cena pede de qualquer mão que toca. */
export interface OutraMaoNaCena<T> {
  readonly grupo: THREE.Group;
  /** Para onde a câmera olha, a contar da pestana. */
  readonly x: number;
  /** O golpe de agora acabou de soar. */
  tocar(pose: T, agora: number): void;
  /** Verdadeiro enquanto ainda anda. */
  mover(pose: T, suave: number, agora: number): boolean;
}
interface Dedo { ossos: THREE.Mesh[]; juntas: THREE.Mesh[]; letra: THREE.Sprite; tamanho: number; corda: number; puxou: number }

export class MaoQueDedilha implements OutraMaoNaCena<Dedilha | Alterna> {
  readonly grupo = new THREE.Group();
  readonly x: number;
  private readonly onde: number;
  private readonly dedos = {} as Record<DedoDaMaoDireita, Dedo>;

  constructor(private readonly m: Medidas, oficina: Oficina, private readonly jeito: 'dedilha' | 'alterna') {
    const X = this.onde = ONDE[jeito];
    this.x = X - 0.3;
    const por = <T extends THREE.Object3D>(o: T) => { this.grupo.add(o); return o; };
    for (const d of DEDOS) {
      const k = d === 'P' ? 1.12 : 1;
      const letra = por(oficina.placa(d));
      this.dedos[d] = {
        ossos: [[0.29, 0.26], [0.26, 0.22], [0.22, PONTA]].map(([a, b]) => por(oficina.osso(a! * k, b! * k, 'pele'))),
        juntas: [0.29, 0.26, 0.22, PONTA].map((r) => por(oficina.esfera(r * k))),
        letra, tamanho: letra.scale.x, corda: { P: jeito === 'alterna' ? APOIO : 6, I: 3, M: 2, A: 1 }[d], puxou: -Infinity,
      };
    }
    const costas = por(oficina.esfera(1));
    costas.scale.set(1.02, 0.46, 1.2);
    costas.position.set(X + 0.55, 1.98, 2.1);
    costas.rotation.x = 0.12;
    // O mindinho não toca: fica dobrado ao lado do anelar.
    const minimo = [new V(X + 1.45, 1.95, 1.35), new V(X + 1.5, 1.95, 0.35), new V(X + 1.35, 1.25, -0.2), new V(X + 1.2, 0.75, 0.1)];
    minimo.forEach((p, i) => por(oficina.esfera(0.24 - i * 0.015)).position.copy(p));
    minimo.slice(1).forEach((p, i) => ligar(por(oficina.osso(0.24 - i * 0.015, 0.225 - i * 0.015, 'pele')), minimo[i]!, p));
    const pulso = new V(X + 1, 1.95, 3.1), meio = new V(X + 2.4, 2, 6), cotovelo = new V(X + 5.5, 2, 12);
    ligar(por(oficina.osso(0.78, 0.68, 'pele')), meio, pulso);
    ligar(por(oficina.osso(1.2, 0.92, 'manga')), cotovelo, meio);
  }

  tocar({ vez, cordas: daPose }: Dedilha | Alterna, agora: number) {
    const cordas: Partial<Record<DedoDaMaoDireita, number>> = daPose;
    if (!vez) return;
    // Com apoio, o dedo sai da corda que soa e vai descansar na do lado; no dedilhado, puxa e volta.
    if (this.jeito === 'alterna') this.dedos[vez].corda = cordas[vez]!;
    else this.dedos[vez].puxou = agora;
  }

  mover({ cordas: daPose, vez }: Dedilha | Alterna, suave: number, agora: number): boolean {
    const cordas: Partial<Record<DedoDaMaoDireita, number>> = daPose;
    const descansa = this.jeito === 'alterna' ? DESCANSO : 0;
    let andando = false;
    DEDOS.forEach((d, i) => {
      const dedo = this.dedos[d];
      const alvo = cordas[d] === undefined ? dedo.corda : cordas[d] + (vez === d ? descansa : 0);
      if (Math.abs(alvo - dedo.corda) > 0.01) andando = true;
      dedo.corda += (alvo - dedo.corda) * suave;
      const parte = (agora - dedo.puxou) / PUXAO_MS;
      // Sai rápido e volta com calma para a corda.
      const puxa = parte >= 0 && parte < 1 ? Math.sin(Math.PI * parte ** 0.6) : 0;
      if (puxa) andando = true;
      const pontos = d === 'P' ? this.polegar(dedo.corda, puxa) : this.outro(i, dedo.corda, puxa);
      dedo.ossos.forEach((o, j) => ligar(o, pontos[j]!, pontos[j + 1]!));
      dedo.juntas.forEach((j, n) => j.position.copy(pontos[n]!));
      const daVez = vez === d;
      dedo.letra.visible = cordas[d] !== undefined;
      dedo.letra.scale.setScalar(dedo.tamanho * (daVez ? 1.5 : 1));
      dedo.letra.position.lerpVectors(pontos[2]!, pontos[3]!, 0.35);
    });
    return andando;
  }

  /** O polegar empurra a corda para baixo, na direção das finas. */
  private polegar(corda: number, puxa: number) {
    const X = this.onde, x = X - 1.35;
    const ponta = new V(x, ALTURA_CORDA + PONTA * 0.8 + puxa * 0.2, this.m.zDaCorda(corda, x) + 0.12 - puxa * PUXAO * 0.6);
    return [new V(X + 0.2, 1.75, 2.35), new V(X - 0.75, 1.65, 1.9), new V(x + 0.15, 1.05, ponta.z + 0.55), ponta];
  }

  /** Os outros três puxam para dentro da palma e um pouco para cima. */
  private outro(i: number, corda: number, puxa: number) {
    const X = this.onde, x = X - 0.6 + (i - 1) * 0.62;
    const alto = this.jeito === 'alterna' && DEDOS[i] === 'A' ? NO_AR : 0;
    const z = this.m.zDaCorda(corda, x);
    const ponta = new V(x, ALTURA_CORDA + PONTA * 0.8 + alto + puxa * 0.3, z - 0.1 + puxa * PUXAO);
    const no = new V(X - 0.25 + (i - 1) * 0.62, 2.1, 1.15);
    return [no, new V((no.x + x) / 2, 2.15 - puxa * 0.1, Math.min(z + 0.35, no.z - 0.8)), new V(x, 1.05 + alto * 0.6 + puxa * 0.15, z - 0.28 + puxa * 0.35), ponta];
  }
}
