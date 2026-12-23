import * as THREE from 'three';
import { MaoDaBatida } from './mao-da-batida';
import { MaoQueDedilha, type Oficina, type OutraMaoNaCena } from './mao-que-toca';
import { type Instrumento3D, type Medidas, medidasDe } from './medidas';
import { CIMA, COR_DEDO, COR_NOTA, dobra, ligar, Palco3D } from './palco-3d';
import type { Pose } from './pose';
import type { OutraMao } from './tipos';

/*
 * Violão, guitarra e contrabaixo em 3D com a mão que faz as notas, só com formas nossas: nenhum modelo pronto nem marca
 * de fábrica. A cena recebe a posição pedida e leva os dedos até lá.
 */

export interface OpcoesDaCena {
  instrumento: Instrumento3D;
  cor: string;
  /** Espelha tudo, como a pessoa canhota vê o próprio braço. */
  canhoto: boolean;
  pose: Pose;
  /** A mão que toca. Uma cena é sempre de um jeito só: dedilhado ou batida. */
  outraMao?: OutraMao | null;
  aoTocar: (corda: number, casa: number) => void;
}

const V = THREE.Vector3;
const ALTURA_CORDA = 0.17;
const ALTURA_APERTADA = 0.08;
const PONTA = 0.21;
/** O dedo da pestana fica deitado sobre as cordas. */
const ALTURA_DEITADO = ALTURA_APERTADA + 0.22;
const TOQUE_MS = 900;
const COR_MUDA = '#FF8A80';
/** Quanto o dedo levanta da corda no descanso e no caminho para outra casa. */
const DESCANSO = 0.75;
const NO_CAMINHO = 0.45;

interface DedoNaCena { casa: number; corda: number; altura: number; deitado: number }

export class Cena extends Palco3D {
  private readonly m: Medidas;
  private readonly cordas: { antes: THREE.Mesh; depois: THREE.Mesh; borrao: THREE.Mesh; ate: number }[] = [];
  private readonly mao = new THREE.Group();
  private readonly palma = new THREE.Group();
  private readonly ossos: { ossos: THREE.Mesh[]; juntas: THREE.Mesh[]; numero: THREE.Sprite }[] = [];
  private readonly dedos: DedoNaCena[] = [];
  private readonly marcas = new THREE.Group();
  private readonly marcaToque: THREE.Mesh;
  private pose: Pose;
  private posicao: number;
  private comMao = true;
  private readonly outraMao: OutraMaoNaCena<OutraMao> | null = null;
  private poseDaOutra: OutraMao | null;
  private naOutraMao = false;
  private toque: { corda: number; casa: number; ate: number } | null = null;

  constructor(caixa: HTMLElement, private readonly opcoes: OpcoesDaCena) {
    super(caixa, opcoes.canhoto);
    this.m = medidasDe(opcoes.instrumento);
    this.pose = opcoes.pose;
    this.posicao = opcoes.pose.posicao;
    this.iluminar();
    this.montarBraco();
    this.montarCorpo();
    this.montarMao();
    this.poseDaOutra = opcoes.outraMao ?? null;
    if (this.poseDaOutra) {
      const oficina: Oficina = {
        osso: (a, b, material) => this.osso(a, b, this[material], this.cena),
        esfera: (r) => this.peca(new THREE.SphereGeometry(r, 28, 20), this.pele),
        placa: (texto) => this.placa(texto, COR_DEDO, 0.5),
        palheta: () => this.palheta(),
      };
      this.outraMao = this.poseDaOutra.jeito === 'batida' ? new MaoDaBatida(this.m, oficina) : new MaoQueDedilha(this.m, oficina, this.poseDaOutra.jeito);
      this.cena.add(this.outraMao.grupo);
    }
    this.cena.add(this.marcas);
    this.marcaToque = this.anel(COR_NOTA);
    this.cena.add(this.marcaToque);
    this.dedos.push(...[1, 2, 3, 4].map((d) => this.alvoDoDedo(d)));
    this.porMarcas();

    this.comecar();
  }

  mudarPose(pose: Pose) { this.pose = pose; this.porMarcas(); this.sujo = true; }
  mostrarMao(sim: boolean) { this.comMao = sim; this.sujo = true; }
  mudarOutraMao(pose: OutraMao | null) { this.poseDaOutra = pose; this.sujo = true; }
  olharOutraMao(sim: boolean) { this.naOutraMao = sim && !!this.outraMao; this.sujo = true; }
  /** Faz vibrar as cordas que a posição toca, ou só uma delas. */
  soar(so?: number) {
    const ate = performance.now() + TOQUE_MS;
    const { dedos, marcas } = this.pose;
    if (this.poseDaOutra) this.outraMao?.tocar(this.poseDaOutra, performance.now());
    this.cordas.forEach((c, i) => {
      if (so !== undefined && so !== i + 1) return;
      if (marcas.some((n) => n.corda === i + 1) || dedos?.some((d) => i + 1 <= d.corda && i + 1 >= (d.ate ?? d.corda))) c.ate = ate;
    });
    this.sujo = true;
  }

  // ---------- Montagem ----------

  private readonly madeira = { escura: 0x3a2318, clara: 0xc99a62, tampo: 0xe0b06a, lado: 0x7a4424 };

  private montarBraco() {
    const { xDoTraste, meiaLargura, zDaCorda, casas, cordas, escala } = this.m;
    const violao = this.opcoes.instrumento === 'violao';
    const pintura = violao ? this.verniz(this.madeira.lado) : this.verniz(this.opcoes.cor);
    const fim = xDoTraste(casas) + 0.35;
    const borda = 0.16;
    const trapezio = (de: number, ate: number, folga: number) => {
      const s = new THREE.Shape();
      s.moveTo(de, -meiaLargura(de) - folga); s.lineTo(ate, -meiaLargura(ate) - folga);
      s.lineTo(ate, meiaLargura(ate) + folga); s.lineTo(de, meiaLargura(de) + folga); s.closePath();
      return s;
    };
    this.chapa(trapezio(0, fim, borda), this.fosco(this.madeira.escura), 0, 0.24);
    this.chapa(trapezio(-0.2, violao ? xDoTraste(14) : fim - 0.6, borda - 0.12), this.fosco(this.madeira.clara, 0.5), -0.24, 0.8, 0.16);
    for (let i = 1; i <= casas; i++) {
      const x = xDoTraste(i);
      const g = new THREE.CapsuleGeometry(0.045, meiaLargura(x) * 2 + borda * 1.6, 4, 8);
      g.rotateX(Math.PI / 2);
      this.peca(g, this.metal, x, 0.012, 0);
    }
    this.peca(new THREE.BoxGeometry(0.2, 0.34, meiaLargura(0) * 2 + borda * 2), this.marfim, -0.08, 0, 0);
    const bolinha = new THREE.CylinderGeometry(0.13, 0.13, 0.02, 24);
    for (const casa of [3, 5, 7, 9, 12, 15, 17, 19].filter((c) => c <= casas)) {
      const x = (xDoTraste(casa - 1) + xDoTraste(casa)) / 2;
      for (const z of casa === 12 ? [-0.48, 0.48] : [0]) this.peca(bolinha, this.marfim, x, 0.001, z);
    }

    // Mão do instrumento: no violão, tarraxas dos dois lados; nos elétricos, todas do lado de cá.
    const cabeca = new THREE.Shape();
    if (violao) {
      cabeca.moveTo(0, -1); cabeca.lineTo(-1, -1.35); cabeca.lineTo(-6.4, -1.5); cabeca.quadraticCurveTo(-7, 0, -6.4, 1.5);
      cabeca.lineTo(-1, 1.35); cabeca.lineTo(0, 1);
    } else {
      cabeca.moveTo(0, -0.95); cabeca.bezierCurveTo(-1.2, -1, -1.4, -1.9, -2.4, -1.9); cabeca.lineTo(-6.6, -1.25);
      cabeca.bezierCurveTo(-7.6, -1, -7.5, 0.4, -6.6, 0.6); cabeca.bezierCurveTo(-4, 1, -2, 1.1, 0, 0.95);
    }
    cabeca.closePath();
    this.chapa(cabeca, pintura, -0.12, 0.6, 0.06);
    const fuste = new THREE.CylinderGeometry(0.1, 0.13, 0.4, 16), botao = new THREE.SphereGeometry(0.28, 16, 12);
    const tarraxa = (corda: number) => {
      if (!violao) { const n = cordas - corda; return { x: -1.5 - n * (4.75 / (cordas - 1)), z: 0.95 - n * (0.65 / (cordas - 1)), para: 1.2 }; }
      return corda > 3 ? { x: -1.7 - (6 - corda) * 1.7, z: 0.8, para: 1.05 } : { x: -1.7 - (corda - 1) * 1.7, z: -0.8, para: -1.05 };
    };

    const lente = new THREE.Shape();
    lente.moveTo(-0.5, 0);
    for (let i = 1; i <= 24; i++) lente.lineTo(-0.5 + i / 24, Math.sin((Math.PI * i) / 24));
    for (let i = 23; i >= 1; i--) lente.lineTo(-0.5 + i / 24, -Math.sin((Math.PI * i) / 24));
    const bronze = new THREE.MeshStandardMaterial({ color: 0xb9a27e, roughness: 0.35, metalness: 1 });
    for (let corda = 1; corda <= cordas; corda++) {
      const { x, z, para } = tarraxa(corda);
      this.peca(fuste, this.metal, x, 0.05, z);
      this.peca(botao, this.metal, x, -0.4, z + para).scale.set(1, 0.5, 1.2);
      const grossa = cordas === 4 ? 0.036 + corda * 0.008 : 0.016 + corda * 0.0045;
      const fio = () => this.peca(new THREE.CylinderGeometry(grossa, grossa, 1, 8), cordas === 6 && corda > 3 ? bronze : this.metal);
      const forma = new THREE.ShapeGeometry(lente);
      forma.rotateX(-Math.PI / 2);
      const borrao = new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
      this.cena.add(borrao);
      this.cordas.push({ antes: fio(), depois: fio(), borrao, ate: 0 });
      ligar(fio(), new V(x, 0.15, z), new V(-0.05, ALTURA_CORDA, zDaCorda(corda, 0)));
      if (!violao) this.peca(new THREE.BoxGeometry(0.8, 0.24, cordas === 4 ? 0.5 : 0.32), this.metal, escala + 0.3, 0, zDaCorda(corda, escala));
    }
  }

  private montarCorpo() {
    const { escala, zDaCorda, cordas } = this.m;
    const contorno = (pontos: number[][], dx = 0) => new THREE.Shape(new THREE.CatmullRomCurve3(pontos.map(([x, y]) => new V(x! + dx, y, 0)), true)
      .getPoints(160).map((p) => new THREE.Vector2(p.x, p.y)));
    if (this.opcoes.instrumento === 'violao') {
      const metade = [[14.2, 1.6], [14.7, 4], [16.9, 5.6], [19.4, 5.3], [21.4, 4.7], [23.6, 5.4], [26.8, 7.4], [30.6, 7.2], [33.2, 4]];
      const forma = contorno([[14.2, 0], ...metade, [33.9, 0], ...metade.toReversed().map(([x, y]) => [x!, -y!])]);
      this.chapa(forma, this.verniz(this.madeira.lado), -0.42, 3.6, 0.12);
      this.chapa(forma, this.verniz(this.madeira.tampo), -0.25, 0.18, 0.05);
      const disco = (raio: number, material: THREE.Material, y: number) => this.peca(new THREE.CylinderGeometry(raio, raio, 0.02, 64), material, 19.2, y, 0);
      disco(2.35, this.fosco(this.madeira.escura), -0.245);
      disco(2.2, this.fosco(this.madeira.clara), -0.24);
      disco(2, new THREE.MeshBasicMaterial({ color: 0x120c0a }), -0.235);
      this.peca(new THREE.BoxGeometry(1.2, 0.3, 6), this.fosco(this.madeira.escura), escala + 0.35, -0.12, 0);
      this.peca(new THREE.BoxGeometry(0.14, 0.4, 2.8), this.marfim, escala, 0, 0);
      return;
    }
    const baixo = this.opcoes.instrumento === 'baixo';
    this.chapa(contorno([
      [18.2, -1.5], [16.6, -3.1], [14.4, -4.3], [15, -5.8], [18.4, -6], [21.8, -5.2], [25.6, -5.9], [30.6, -6.8], [34.2, -4.3], [35, 0],
      [34.2, 4.4], [30.4, 7], [25.2, 6.1], [21.9, 5.1], [19.3, 5.7], [16.9, 5.4], [16.7, 3.9], [18.2, 1.9],
    ], baixo ? 5.6 : 0), this.verniz(this.opcoes.cor), -0.3, 1.7, 0.3);
    for (const x of baixo ? [27, 30.4] : [19.7, 23.4]) {
      this.peca(new THREE.BoxGeometry(1.35, 0.36, 3), this.preto, x, -0.2, 0);
      for (let corda = 1; corda <= cordas; corda++) for (const lado of [-0.3, 0.3]) this.peca(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), this.metal, x + lado, -0.01, zDaCorda(corda, x));
    }
    this.peca(new THREE.BoxGeometry(1.5, 0.22, 3.2), this.metal, escala + 0.5, -0.2, 0);
    for (const [x, z] of [[2.1, -3.7], [4.3, -4.4]] as const) {
      this.peca(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 28), this.preto, escala + x, -0.05, z);
      this.peca(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 28), this.metal, escala + x, 0.21, z);
    }
  }

  private montarMao() {
    const { pele, manga } = this;
    const esfera = (r: number, pai: THREE.Object3D) => this.peca(new THREE.SphereGeometry(r, 32, 24), pele, 0, 0, 0, pai);
    for (let d = 0; d < 4; d++) {
      const k = d === 3 ? 0.88 : 1;
      const numero = this.placa(String(d + 1), COR_DEDO, 0.42);
      this.cena.add(numero); // fora da mão: escondida ela, o número continua dizendo onde apertar
      this.ossos.push({
        ossos: [this.osso(0.31 * k, 0.27 * k, pele, this.mao), this.osso(0.27 * k, 0.24 * k, pele, this.mao), this.osso(0.24 * k, PONTA * k, pele, this.mao)],
        juntas: [0.31, 0.27, 0.24, PONTA].map((r) => esfera(r * k, this.mao)), numero,
      });
    }
    const palma = esfera(1, this.palma);
    palma.scale.set(1.5, 0.75, 1.15);
    palma.position.set(0, -0.85, -0.75);
    ligar(this.osso(0.72, 0.85, pele, this.palma), new V(0.5, -2.2, -3.6), new V(0.1, -1, -1));
    ligar(this.osso(1.15, 0.95, manga, this.palma), new V(1.3, -4.2, -8), new V(0.45, -2, -3.2));
    // O polegar passa por trás do braço e aparece do lado de cá.
    const base = new V(-0.6, -1.4, 0.1), meio = new V(-0.8, -1.55, 1.7), ponta = new V(-0.75, -0.75, 2.85);
    ligar(this.osso(0.42, 0.33, pele, this.palma), base, meio);
    ligar(this.osso(0.33, 0.27, pele, this.palma), meio, ponta);
    esfera(0.33, this.palma).position.copy(meio);
    esfera(0.27, this.palma).position.copy(ponta);
    this.mao.add(this.palma);
    this.cena.add(this.mao);
  }

  /** Um triângulo de cantos redondos, em pé, com a ponta para baixo e a face virada para as cordas vizinhas. */
  private palheta() {
    const s = new THREE.Shape();
    s.moveTo(0, -0.42);
    s.quadraticCurveTo(0.12, -0.36, 0.36, 0.2); s.quadraticCurveTo(0.42, 0.42, 0, 0.42);
    s.quadraticCurveTo(-0.42, 0.42, -0.36, 0.2); s.quadraticCurveTo(-0.12, -0.36, 0, -0.42);
    return this.peca(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 12 }), this.fosco(0xffc24d, 0.35));
  }

  // ---------- Marcas ----------

  private anel(cor: string) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.2, 32), new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    return m;
  }

  private antesDaMao() { return this.pose.posicao <= 3 ? -0.62 : this.m.xDoTraste(this.pose.posicao - 1) - 0.45; }

  private porMarcas() {
    const { m, pose } = this;
    for (const o of [...this.marcas.children]) {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) { if (o instanceof THREE.Mesh) o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
      this.marcas.remove(o);
    }
    // Longe da pestana ela não aparece: a corda solta e a que não se toca são marcadas logo antes da mão.
    const antes = this.antesDaMao();
    for (const { corda, casa, texto } of pose.marcas) {
      const x = casa ? m.xDaCasa(casa) : antes;
      const o = texto ? this.placa(texto, COR_NOTA, 0.46) : this.anel(COR_NOTA);
      o.visible = true;
      o.position.set(x, texto ? 0.35 : 0.2, m.zDaCorda(corda, x));
      this.marcas.add(o);
    }
    for (const corda of pose.abafadas) {
      const o = this.placa('✕', COR_MUDA, 0.34);
      o.position.set(antes, 0.25, m.zDaCorda(corda, antes));
      this.marcas.add(o);
    }
  }

  // ---------- Toques ----------

  protected tocarEm(raio: THREE.Raycaster) {
    const ponto = raio.ray.intersectPlane(new THREE.Plane(CIMA, -ALTURA_APERTADA), new V());
    const onde = ponto && this.m.ondeTocou(ponto.x, ponto.z);
    if (!onde) return;
    this.toque = { ...onde, ate: performance.now() + TOQUE_MS };
    this.cordas[onde.corda - 1]!.ate = this.toque.ate;
    this.sujo = true;
    this.opcoes.aoTocar(onde.corda, onde.casa);
  }

  // ---------- Cada quadro ----------

  protected mover(passou: number, agora: number): boolean {
    if (this.toque && agora > this.toque.ate) this.toque = null;
    const andou = [this.moverDedos(passou), this.porCordas(agora), this.moverOutraMao(passou, agora), this.moverCamera(passou)];
    return !!this.toque || andou.some(Boolean);
  }

  private alvoDoDedo(numero: number): DedoNaCena {
    const meu = this.pose.dedos?.find((d) => d.dedo === numero);
    if (meu) return { casa: meu.casa, corda: meu.corda, altura: 0, deitado: meu.ate ? 1 : 0 };
    return { casa: this.pose.posicao + numero - 1, corda: Math.min(this.m.cordas, 3), altura: DESCANSO, deitado: 0 };
  }

  /** Dedos na mesma casa não cabem um em cima do outro: ficam em diagonal, como na mão de verdade. */
  private naDiagonal(numero: number): number {
    const meu = this.pose.dedos?.find((d) => d.dedo === numero);
    if (!meu) return 0;
    const juntos = this.pose.dedos!.filter((d) => d.casa === meu.casa).map((d) => d.dedo).sort();
    const cabe = Math.min(0.27, (this.m.xDoTraste(meu.casa) - this.m.xDoTraste(meu.casa - 1)) * 0.2);
    return (juntos.indexOf(numero) - (juntos.length - 1)) * cabe + (juntos.length > 2 ? cabe * 0.5 : 0);
  }

  /** Leva a mão até a posição pedida. Verdadeiro enquanto ainda anda. */
  private moverDedos(passou: number): boolean {
    const { m } = this;
    this.mao.visible = this.comMao && !!this.pose.dedos;
    const rapido = this.primeira ? 1 : 1 - Math.exp(-passou * 16);
    let andando = Math.abs(this.pose.posicao - this.posicao) > 0.01;
    this.posicao += (this.pose.posicao - this.posicao) * rapido;
    const centro = m.xDaCasa(this.posicao + 1) + 0.35;
    const beira = -m.meiaLargura(centro) - 1.05;
    this.palma.position.set(centro, 0, beira);
    this.dedos.forEach((d, k) => {
      const alvo = this.alvoDoDedo(k + 1);
      const longe = Math.abs(alvo.casa - d.casa) + Math.abs(alvo.corda - d.corda);
      // No meio do caminho o dedo levanta, e só aperta ao chegar.
      const altura = alvo.altura === 0 && longe > 0.25 ? NO_CAMINHO : alvo.altura;
      if (longe > 0.01 || Math.abs(altura - d.altura) > 0.01 || Math.abs(alvo.deitado - d.deitado) > 0.01) andando = true;
      d.casa += (alvo.casa - d.casa) * rapido;
      d.corda += (alvo.corda - d.corda) * rapido;
      d.altura += (altura - d.altura) * rapido;
      d.deitado += (alvo.deitado - d.deitado) * rapido;

      const inteira = Math.max(1, Math.floor(d.casa));
      const x = THREE.MathUtils.lerp(m.xDaCasa(inteira), m.xDaCasa(inteira + 1), d.casa - inteira) + this.naDiagonal(k + 1);
      const ponta = new V(x, ALTURA_APERTADA + PONTA + d.altura * 0.75, m.zDaCorda(d.corda, x));
      const base = new V(centro + (k - 1.5) * 0.66, -0.35 - Math.abs(k - 1.2) * 0.06, beira - 0.1);
      const falange = new V(x + (base.x - x) * 0.12, ponta.y + 0.72, ponta.z - 0.42);
      const pontos = [base, dobra(base, falange, 1.65, 1.35), falange, ponta];
      if (d.deitado > 0.01) {
        const y = ALTURA_DEITADO + d.altura * 0.75;
        const fim = ponta.z + 0.2, comeco = -m.meiaLargura(x) - 0.45;
        [new V(x, y - 0.15, comeco), new V(x, y, comeco + (fim - comeco) * 0.45), new V(x, y, fim)].forEach((p, j) => pontos[j + 1]!.lerp(p, d.deitado));
      }
      const { ossos, juntas, numero } = this.ossos[k]!;
      ossos.forEach((o, j) => ligar(o, pontos[j]!, pontos[j + 1]!));
      juntas.forEach((j, n) => j.position.copy(pontos[n]!));
      numero.visible = !!this.pose.dedos?.some((q) => q.dedo === k + 1);
      numero.position.copy(pontos[3]!).add(new V(0, 0.24, 0.08));
    });
    return andando;
  }

  private moverOutraMao(passou: number, agora: number): boolean {
    if (!this.outraMao) return false;
    this.outraMao.grupo.visible = this.comMao && !!this.poseDaOutra;
    return !!this.poseDaOutra && this.outraMao.mover(this.poseDaOutra, this.primeira ? 1 : 1 - Math.exp(-passou * 14), agora);
  }

  private porCordas(agora: number): boolean {
    const { m } = this;
    let vibrando = false;
    this.cordas.forEach((c, i) => {
      const corda = i + 1;
      const presa = this.pose.dedos?.filter((d) => corda <= d.corda && corda >= (d.ate ?? d.corda)).map((d) => d.casa) ?? [];
      const casa = this.toque?.corda === corda ? this.toque.casa : this.comMao ? Math.max(0, ...presa) : 0;
      const x = casa ? m.xDaCasa(casa) : 0;
      const aperto = new V(x, casa ? ALTURA_APERTADA : ALTURA_CORDA, m.zDaCorda(corda, x));
      const ponte = new V(m.escala, ALTURA_CORDA, m.zDaCorda(corda, m.escala));
      c.antes.visible = casa > 0;
      if (casa) ligar(c.antes, new V(0, ALTURA_CORDA, m.zDaCorda(corda, 0)), aperto);
      ligar(c.depois, aperto, ponte);
      const forca = Math.max(0, (c.ate - agora) / TOQUE_MS);
      c.borrao.visible = forca > 0.03;
      if (forca > 0) vibrando = true;
      if (!c.borrao.visible) return;
      c.borrao.position.addVectors(aperto, ponte).multiplyScalar(0.5);
      c.borrao.rotation.y = -Math.atan2(ponte.z - aperto.z, ponte.x - aperto.x);
      c.borrao.scale.set(ponte.x - aperto.x, 1, 0.13 * forca);
    });
    this.marcaToque.visible = !!this.toque;
    if (this.toque) { const x = m.xDaCasa(this.toque.casa); this.marcaToque.position.set(x, 0.2, m.zDaCorda(this.toque.corda, x)); }
    return vibrando;
  }

  /** Leva a câmera aos poucos para onde deve. Verdadeiro enquanto ainda anda. */
  private moverCamera(passou: number): boolean {
    const { m, pose } = this;
    // Do lado do braço do violão: de frente, os nós dos dedos escondem as pontas.
    if (this.naOutraMao && this.outraMao) return this.levarCamera(passou, new V(this.outraMao.x, 0.6, 0.4), 6.4, 5.2, 0.5, -0.6);
    const casas = pose.enquadra ?? [pose.posicao, pose.posicao + 2, ...(pose.dedos ?? []).map((d) => d.casa), ...pose.marcas.map((n) => n.casa).filter((c) => c > 0)];
    const comAntes = pose.marcas.some((n) => n.casa === 0) || pose.abafadas.length > 0 || pose.enquadra?.[0] === 1;
    const de = comAntes && !(pose.enquadra && pose.enquadra[0] > 1) ? this.antesDaMao() - 0.5 : m.xDoTraste(Math.min(...casas) - 1), ate = m.xDoTraste(Math.max(...casas));
    const largura = { perto: Math.max(7.4, ate - de + 1.6), cima: Math.max(7.4, ate - de + 1.6), inteira: m.escala + 20 }[this.vista];
    const mira = new V(this.vista === 'inteira' ? m.escala * 0.55 : (de + ate) / 2, 0, this.vista === 'perto' ? -0.35 : 0);
    return this.levarCamera(passou, mira, largura, this.vista === 'inteira' ? 17 : 5.2, { perto: 0.95, cima: 1.5, inteira: 1.05 }[this.vista]);
  }
}
