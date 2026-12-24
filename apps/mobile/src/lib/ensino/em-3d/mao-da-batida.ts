import { tr } from '@/lib/idioma';
import * as THREE from 'three';
import type { Batida, Golpe } from './batida-na-mao';
import type { Oficina, OutraMaoNaCena } from './mao-que-toca';
import type { Medidas } from './medidas';
import { ligar } from './palco-3d';

/* A mão que segura a palheta. Ela inteira atravessa as cordas e já volta para o lado do próximo golpe. */

const V = THREE.Vector3;
/** Onde a palheta passa, a contar da pestana: entre a boca e a ponte. */
const X = 19.6;
const NA_CORDA = 0.12;
/** Altura da mão quando volta sem tocar, e quanto ela passa da última corda. */
const VOLTA = 0.55, PASSA = 0.5;
/** Numa corda só, a palheta para antes da vizinha. */
const PASSA_NUMA_CORDA = 0.2;
const GOLPE_MS = 130;

export class MaoDaBatida implements OutraMaoNaCena<Batida> {
  readonly grupo = new THREE.Group();
  readonly x = X - 1;
  private readonly letras: Record<Golpe['sentido'], THREE.Sprite>;
  private golpe: { em: number; de: number; ate: number } | null = null;
  private z: number | null = null;
  private y = VOLTA;

  constructor(private readonly m: Medidas, oficina: Oficina) {
    const por = <T extends THREE.Object3D>(o: T) => { this.grupo.add(o); return o; };
    // Tudo é medido a partir da ponta da palheta.
    const palheta = por(oficina.palheta());
    palheta.position.set(0, 0.42, 0);
    const dedo = (raio: number, pontos: [number, number, number][]) => {
      const p = pontos.map(([x, y, z]) => new V(x, y, z));
      p.forEach((q, i) => por(oficina.esfera(raio - i * 0.02)).position.copy(q));
      p.slice(1).forEach((q, i) => ligar(por(oficina.osso(raio - i * 0.02, raio - (i + 1) * 0.02, 'pele')), p[i]!, q));
    };
    dedo(0.31, [[0.75, 1.55, 1.75], [0.25, 1.25, 1.05], [0.02, 0.82, 0.3]]);
    dedo(0.28, [[0.35, 1.95, 1.05], [-0.4, 1.75, 0.25], [-0.35, 1.05, -0.3], [0.08, 0.8, -0.24]]);
    // Os outros três ficam fechados, sem apertar.
    for (let i = 0; i < 3; i++) {
      const x = 0.8 + i * 0.5;
      dedo(0.27 - i * 0.015, [[x, 1.95 - i * 0.04, 1], [x + 0.05, 1.75 - i * 0.04, 0.02], [x + 0.1, 1.05, 0.1], [x + 0.1, 1, 0.75]]);
    }
    const costas = por(oficina.esfera(1));
    costas.scale.set(1, 0.48, 1.15);
    costas.position.set(1.1, 1.8, 1.9);
    const pulso = new V(1.5, 1.85, 2.9), meio = new V(2.9, 2, 6), cotovelo = new V(6, 2.2, 12);
    ligar(por(oficina.osso(0.76, 0.66, 'pele')), meio, pulso);
    ligar(por(oficina.osso(1.2, 0.9, 'manga')), cotovelo, meio);
    this.letras = { baixo: por(oficina.placa(tr('Descendo'))), cima: por(oficina.placa(tr('Subindo'))) };
    for (const l of Object.values(this.letras)) l.position.set(-1.5, 1.1, 0.3);
  }

  /** De que lado das cordas o golpe começa e de que lado termina. */
  private caminho({ sentido, cordas: [grossa, fina] }: Golpe) {
    const passa = grossa === fina ? PASSA_NUMA_CORDA : PASSA;
    const cedo = this.m.zDaCorda(grossa, X) + passa, tarde = this.m.zDaCorda(fina, X) - passa;
    return sentido === 'baixo' ? { de: cedo, ate: tarde } : { de: tarde, ate: cedo };
  }

  tocar({ vez }: Batida, agora: number) { if (vez) this.golpe = { em: agora, ...this.caminho(vez) }; }

  mover({ vez, proxima }: Batida, suave: number, agora: number): boolean {
    const espera = this.caminho(proxima).de;
    this.z ??= espera;
    const parte = this.golpe ? (agora - this.golpe.em) / GOLPE_MS : 1;
    if (this.golpe && parte < 1) {
      this.z = THREE.MathUtils.lerp(this.golpe.de, this.golpe.ate, Math.max(0, parte));
      this.y = NA_CORDA;
    } else {
      this.golpe = null;
      this.z += (espera - this.z) * suave;
      this.y += (VOLTA - this.y) * suave;
    }
    this.grupo.position.set(X, this.y, this.z);
    // O punho gira um pouco com o golpe, em vez de a mão andar reta.
    this.grupo.rotation.x = -this.z * 0.09;
    this.letras.baixo.visible = vez?.sentido === 'baixo';
    this.letras.cima.visible = vez?.sentido === 'cima';
    return !!this.golpe || Math.abs(espera - this.z) > 0.01 || Math.abs(VOLTA - this.y) > 0.01;
  }
}
