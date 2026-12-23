import type { PecaBateria } from '@mgb/contratos';
import * as THREE from 'three';
import { NOME_PECA } from '../bateria';
import type { Mao } from '../rudimentos';
import type { PoseNaBateria } from './baquetas';
import { COR_DEDO, COR_NOTA, ligar, Palco3D } from './palco-3d';

/* A bateria em 3D, do banco de quem toca, com as baquetas e o pedal. Uma unidade são uns dez centímetros. */

const V = THREE.Vector3;
const CHAO = -5.4;
const BAQUETA = 4;
/** Onde a mão segura, a contar da ponta. */
const PEGADA = 3;
/** Quanto a ponta espera acima da peça, e quanto tempo leva para subir de volta depois do toque. */
const ESPERA = { alta: 2.2, media: 1.1, baixa: 0.5 }, SUBIDA_MS = 200;
const BRILHO_MS = 260;

/** Centro do lugar em que a baqueta bate, já na altura da pele ou do prato. */
const ALVO: Record<Exclude<PecaBateria, 'bumbo'>, THREE.Vector3> = {
  caixa: new V(-0.5, 0, 1.6),
  chimbal: new V(-4.7, 1.5, 0.5),
  prato: new V(4.7, 2.4, -0.9),
};
/** Mão parada, ao lado da caixa. */
const DESCANSO = { D: new V(2.3, 0.6, 2.4), E: new V(-2.9, 0.4, 3.4) };
const OMBRO = { D: new V(4, 3, 11), E: new V(-1.5, 3, 11) };
const BUMBO = { x: 2, y: -2.5, z: -3.2, raio: 2.8, fundo: 3.4 };

interface NaMao { mao: Mao; baqueta: THREE.Group; punho: THREE.Group; antebraco: THREE.Mesh; manga: THREE.Mesh; letra: THREE.Sprite; alvo: THREE.Vector3; espera: number; bateu: number }
interface Peca { material: THREE.MeshPhysicalMaterial; cor: number; balanca?: THREE.Object3D }

export interface OpcoesDaBateria { cor: string; pose: PoseNaBateria; naCaixa?: boolean; aoTocar: (peca: PecaBateria) => void }

export class CenaDaBateria extends Palco3D {
  private readonly kit = new THREE.Group();
  private readonly pecas: Partial<Record<PecaBateria, Peca>> = {};
  private readonly acesaDesde: Partial<Record<PecaBateria, number>> = {};
  private readonly maos: NaMao[] = [];
  private readonly batedor = new THREE.Group();
  private readonly pedal = new THREE.Group();
  private peBateu = -Infinity;
  private comMao = true;
  private pose: PoseNaBateria;

  constructor(caixa: HTMLElement, private readonly opcoes: OpcoesDaBateria) {
    super(caixa);
    this.pose = opcoes.pose;
    this.iluminar(0);
    this.cena.add(this.kit);
    this.montarTambores();
    if (!opcoes.naCaixa) {
      this.montarBumbo();
      this.montarPratos();
      this.montarPedal();
    }
    this.maos.push(this.novaMao('D'), this.novaMao('E'));
    this.comecar();
  }

  /** Um passo novo: quem bate, bate agora. */
  mudarPose(pose: PoseNaBateria) {
    this.pose = pose;
    const agora = performance.now();
    for (const m of this.maos) if (pose[m.mao]?.bate) m.bateu = agora;
    if (pose.pe) this.peBateu = agora;
    this.acender(pose.acesas, agora);
  }
  mostrarMao(sim: boolean) { this.comMao = sim; this.sujo = true; }

  private acender(pecas: PecaBateria[], agora: number) { for (const p of pecas) this.acesaDesde[p] = agora; this.sujo = true; }

  // ---------- Montagem ----------

  /** Tudo o que for desta peça responde ao toque. */
  private daPeca<T extends THREE.Object3D>(peca: PecaBateria, objeto: T): T { objeto.userData.peca = peca; return objeto; }

  private tambor(peca: PecaBateria, raio: number, fundo: number) {
    const g = new THREE.Group();
    const casco = this.peca(new THREE.CylinderGeometry(raio, raio, fundo, 48, 1, true), this.verniz(this.opcoes.cor), 0, -fundo / 2, 0, g);
    (casco.material as THREE.Material).side = THREE.DoubleSide;
    const pele = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.55 });
    this.peca(new THREE.CylinderGeometry(raio * 0.985, raio * 0.985, 0.04, 48), pele, 0, 0, 0, g);
    for (const y of [0.02, -fundo]) this.peca(new THREE.TorusGeometry(raio, 0.1, 12, 64), this.metal, 0, y, 0, g).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 4;
      this.peca(new THREE.CylinderGeometry(0.06, 0.06, fundo * 0.96, 10), this.metal, Math.cos(a) * (raio + 0.09), -fundo / 2, Math.sin(a) * (raio + 0.09), g);
    }
    g.traverse((o) => this.daPeca(peca, o));
    this.pecas[peca] = { material: pele, cor: 0xf4f1ea };
    this.kit.add(g);
    return g;
  }

  private haste(x: number, z: number, topo: number) {
    this.peca(new THREE.CylinderGeometry(0.09, 0.12, topo - CHAO, 16), this.metal, x, (topo + CHAO) / 2, z, this.kit);
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.5;
      ligar(this.peca(new THREE.CylinderGeometry(0.07, 0.07, 1, 10), this.metal, 0, 0, 0, this.kit), new V(x, CHAO + 1.4, z), new V(x + Math.cos(a) * 1.5, CHAO + 0.05, z + Math.sin(a) * 1.5));
    }
  }

  private montarTambores() {
    const caixa = this.tambor('caixa', 1.8, 1.3);
    caixa.position.copy(ALVO.caixa);
    this.haste(ALVO.caixa.x, ALVO.caixa.z, -1.4);
    const chao = new THREE.Mesh(new THREE.CircleGeometry(11, 64), new THREE.MeshStandardMaterial({ color: 0x1d1a30, roughness: 0.95 }));
    chao.rotation.x = -Math.PI / 2;
    chao.position.y = CHAO;
    chao.receiveShadow = true;
    this.kit.add(chao);
    this.nome('caixa', ALVO.caixa.x + 0.9, 0.15, ALVO.caixa.z - 2.3);
  }

  private nome(p: PecaBateria, x: number, y: number, z: number) {
    const s = this.placa(NOME_PECA[p], COR_NOTA, 0.72);
    s.position.set(x, y, z);
    this.kit.add(s);
  }

  /** Deitado, com a pele de quem toca virada para cá. */
  private montarBumbo() {
    const bumbo = this.tambor('bumbo', BUMBO.raio, BUMBO.fundo);
    bumbo.position.set(BUMBO.x, BUMBO.y, BUMBO.z + BUMBO.fundo / 2);
    bumbo.rotation.x = Math.PI / 2;
    this.nome('bumbo', BUMBO.x, BUMBO.y + BUMBO.raio + 0.55, BUMBO.z);
  }

  private montarPratos() {
    const COR = 0xd6a848;
    // Perfil do prato: a cúpula no meio e a aba que desce até a borda.
    const perfil = (raio: number) => new THREE.LatheGeometry([[0, 0.36], [0.22, 0.34], [0.42, 0.24], [0.5, 0.16], [raio * 0.6, 0.08], [raio, -0.02], [raio, -0.06], [0.45, 0.1], [0, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)), 72);
    const prato = (peca: 'chimbal' | 'prato', raio: number, inclina: number) => {
      const material = new THREE.MeshPhysicalMaterial({ color: COR, roughness: 0.32, metalness: 0.9, side: THREE.DoubleSide });
      const eixo = new THREE.Group();
      eixo.position.copy(ALVO[peca]);
      eixo.rotation.x = inclina;
      this.peca(perfil(raio), material, 0, 0, 0, eixo);
      this.peca(new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12), this.preto, 0, 0.45, 0, eixo);
      eixo.traverse((o) => this.daPeca(peca, o));
      this.kit.add(eixo);
      this.pecas[peca] = { material, cor: COR, balanca: eixo };
      this.haste(ALVO[peca].x, ALVO[peca].z, ALVO[peca].y);
    };
    prato('chimbal', 1.75, 0);
    prato('prato', 2.4, 0.28);
    const debaixo = this.peca(perfil(1.75), this.pecas.chimbal!.material, ALVO.chimbal.x, ALVO.chimbal.y - 0.16, ALVO.chimbal.z, this.kit);
    debaixo.rotation.x = Math.PI;
    this.daPeca('chimbal', debaixo);
    this.nome('chimbal', ALVO.chimbal.x, ALVO.chimbal.y + 0.4, ALVO.chimbal.z - 2.3);
    this.nome('prato', ALVO.prato.x, ALVO.prato.y + 0.5, ALVO.prato.z - 2.7);
  }

  private montarPedal() {
    const z = BUMBO.z + BUMBO.fundo / 2 + 0.9;
    this.batedor.position.set(BUMBO.x, CHAO + 1.1, z);
    this.peca(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 10), this.metal, 0, 1.15, 0, this.batedor);
    this.peca(new THREE.SphereGeometry(0.34, 20, 16), this.marfim, 0, 2.35, 0, this.batedor);
    this.pedal.position.set(BUMBO.x, CHAO + 0.12, z + 2.6);
    this.peca(new THREE.BoxGeometry(0.95, 0.1, 2.5), this.metal, 0, 0, -1.25, this.pedal);
    for (const g of [this.batedor, this.pedal]) { g.traverse((o) => this.daPeca('bumbo', o)); this.kit.add(g); }
  }

  private novaMao(mao: Mao): NaMao {
    const { pele } = this;
    const lado = mao === 'D' ? 1 : -1;
    const madeira = this.fosco(0xe3bd84, 0.5);
    // A baqueta aponta para +z a partir da mão.
    const baqueta = new THREE.Group();
    const corpo = this.peca(new THREE.CylinderGeometry(0.075, 0.1, BAQUETA - 0.3, 14), madeira, 0, 0, PEGADA - BAQUETA / 2 - 0.15, baqueta);
    corpo.rotation.x = Math.PI / 2;
    this.peca(new THREE.SphereGeometry(0.12, 14, 12), madeira, 0, 0, PEGADA - 0.12, baqueta).scale.z = 1.7;
    const punho = new THREE.Group();
    const esfera = (r: number, x: number, y: number, z: number) => this.peca(new THREE.SphereGeometry(r, 24, 18), pele, x, y, z, punho);
    esfera(1, 0, 0.3, -0.35).scale.set(0.58, 0.36, 0.78);
    const dedo = (raio: number, pontos: THREE.Vector3[]) => {
      pontos.forEach((p) => esfera(raio, p.x, p.y, p.z));
      pontos.slice(1).forEach((p, i) => ligar(this.osso(raio, raio, pele, punho), pontos[i]!, p));
    };
    // Os quatro dedos dão a volta por fora e fecham por baixo; o polegar acompanha a baqueta por dentro.
    for (let i = 0; i < 4; i++) {
      const z = 0.36 - i * 0.33;
      dedo(0.17 - i * 0.008, [new V(lado * 0.38, 0.32, z), new V(lado * 0.5, 0, z + 0.04), new V(lado * 0.28, -0.27, z + 0.05), new V(-lado * 0.05, -0.24, z + 0.04)]);
    }
    dedo(0.18, [new V(-lado * 0.42, 0.22, -0.55), new V(-lado * 0.36, 0.1, 0), new V(-lado * 0.2, 0.06, 0.45)]);
    const grupo = this.osso(0.42, 0.34, pele, this.cena), manga = this.osso(0.62, 0.52, this.manga, this.cena);
    const letra = this.placa(mao, COR_DEDO, 0.8);
    this.cena.add(baqueta, punho, letra);
    return { mao, baqueta, punho, antebraco: grupo, manga, letra, alvo: this.lugar(mao).clone(), espera: ESPERA.media, bateu: -Infinity };
  }

  // ---------- Toques ----------

  protected tocarEm(raio: THREE.Raycaster) {
    const peca = raio.intersectObject(this.kit, true).find((i) => i.object.userData.peca)?.object.userData.peca as PecaBateria | undefined;
    if (!peca) return;
    this.acender([peca], performance.now());
    this.opcoes.aoTocar(peca);
  }

  // ---------- Cada quadro ----------

  private lugar(mao: Mao) {
    const peca = this.pose[mao]?.peca;
    if (!peca || peca === 'bumbo') return DESCANSO[mao];
    // As duas mãos na mesma pele não batem no mesmo ponto; no prato, a baqueta pega a aba, não a cúpula.
    const { x, y, z } = ALVO[peca];
    return new V(x + (mao === 'D' ? 0.35 : -0.35), y + 0.12, z + (peca === 'caixa' ? 0.1 : 1));
  }

  protected mover(passou: number, agora: number): boolean {
    const andou = [...this.maos.map((m) => this.moverMao(m, passou, agora)), this.moverPe(agora), this.porBrilho(agora), this.moverCamera(passou)];
    return andou.some(Boolean);
  }

  /** De 1, no instante do toque, até 0. */
  private quanto(desde: number, agora: number, dura: number) { return Math.max(0, 1 - Math.max(0, agora - desde) / dura); }

  private moverMao(m: NaMao, passou: number, agora: number): boolean {
    const pose = this.pose[m.mao];
    const aparece = this.comMao && !!pose;
    for (const o of [m.baqueta, m.punho, m.antebraco, m.manga, m.letra]) o.visible = aparece;
    if (!aparece) return false;
    const alvo = this.lugar(m.mao);
    const bate = this.quanto(m.bateu, agora, SUBIDA_MS);
    // Na hora do toque a mão já tem de estar lá; depois vai com calma para a próxima peça.
    m.alvo.lerp(alvo, this.primeira ? 1 : 1 - Math.exp(-passou * (bate > 0.5 ? 60 : 11)));
    const espera = ESPERA[pose.altura ?? 'media'];
    m.espera += (espera - m.espera) * (this.primeira ? 1 : 1 - Math.exp(-passou * 14));
    const altura = pose.peca ? m.espera * (1 - bate * bate) : 0.3;
    const ombro = OMBRO[m.mao];
    const rumo = new V().subVectors(ombro, m.alvo).setY(0).normalize();
    // O punho gira: a mão desce pouco e a ponta desce muito.
    const punho = m.alvo.clone().addScaledVector(rumo, PEGADA * 0.95).add(new V(0, 0.75 + altura * 0.25, 0));
    const ponta = m.alvo.clone().add(new V(0, altura, 0));
    for (const g of [m.baqueta, m.punho]) { g.position.copy(punho); g.lookAt(ponta); }
    const cotovelo = punho.clone().addScaledVector(rumo, 7).add(new V(m.mao === 'D' ? 0.9 : -0.9, -0.3, 0));
    const pulso = punho.clone().addScaledVector(rumo, 0.9).add(new V(0, 0.34, 0));
    const meio = new V().lerpVectors(pulso, cotovelo, 0.3);
    ligar(m.antebraco, meio, pulso);
    ligar(m.manga, cotovelo, meio);
    m.letra.position.copy(punho).add(new V(0, 0.95, 0));
    return bate > 0 || Math.abs(espera - m.espera) > 0.01 || m.alvo.distanceTo(alvo) > 0.01;
  }

  private moverPe(agora: number): boolean {
    const bate = this.quanto(this.peBateu, agora, SUBIDA_MS);
    this.batedor.rotation.x = 0.55 - bate * 0.8;
    this.pedal.rotation.x = 0.28 - bate * 0.24;
    return bate > 0;
  }

  private porBrilho(agora: number): boolean {
    let acesa = false;
    for (const [nome, p] of Object.entries(this.pecas) as [PecaBateria, Peca][]) {
      const desde = this.acesaDesde[nome] ?? -Infinity;
      const forca = this.quanto(desde, agora, BRILHO_MS);
      if (forca > 0) acesa = true;
      p.material.color.set(p.cor).lerp(new THREE.Color(COR_DEDO), Math.min(1, forca * 1.6));
      p.material.emissive.set(COR_DEDO).multiplyScalar(forca * 0.55);
      // Nunca tocada, `desde` é infinito: a conta só vale com o prato soando.
      if (p.balanca) p.balanca.rotation.z = !forca ? 0 : Math.sin((agora - desde) / 28) * forca * (nome === 'prato' ? 0.12 : 0.03);
    }
    return acesa;
  }

  private moverCamera(passou: number): boolean {
    if (this.opcoes.naCaixa) {
      // Um pouco de lado: por trás, a mão esconde a ponta da baqueta e não se vê a altura.
      return this.vista === 'cima' ? this.levarCamera(passou, new V(-0.2, 0.3, 2.6), 8, 8, 1.4) : this.levarCamera(passou, new V(-0.2, 0.7, 2.4), 7, 7, 0.6, -0.75);
    }
    const mira = { perto: new V(0.1, 0.1, 0.9), cima: new V(0.1, 0, 0.9), inteira: new V(0, -1.4, 0) }[this.vista];
    return this.levarCamera(passou, mira, { perto: 15, cima: 15.5, inteira: 20 }[this.vista], 10, { perto: 0.82, cima: 1.4, inteira: 0.42 }[this.vista]);
  }
}
