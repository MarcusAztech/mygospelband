import type { Solo } from '@mgb/contratos';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { type Dedo, notaEm, posicoesDaMao, quadroDaMao } from './mao';
import { CASAS, ESCALA, meiaLargura, ondeTocou, xDaCasa, xDoTraste, zDaCorda } from './medidas';

/*
 * A guitarra em 3D, só com formas nossas: nenhum modelo pronto nem marca de fábrica. Quem manda no tempo é o som:
 * a cada quadro a cena pergunta em que pulso o solo está e põe os dedos no lugar.
 */

export type Vista = 'perto' | 'cima' | 'inteira';
export interface Instante { pulso: number; andando: boolean; segundosPorPulso: number }
export interface OpcoesDaCena {
  solo: Solo;
  cor: string;
  instante: () => Instante;
  aoTocar: (corda: number, casa: number) => void;
}

const V = THREE.Vector3;
const ALTURA_CORDA = 0.17;
const ALTURA_APERTADA = 0.08;
const PONTA = 0.21;
/** Semitom de bend, em quanto a corda anda de lado. */
const PASSO_DO_BEND = 0.17;
const PALHETA_X = 21.8;
const FUTURAS = 3;
const TOQUE_MS = 900;
const COR_AGORA = 0xffc24d;
const COR_TOQUE = 0x5fd0ff;

/** Peça que liga dois pontos: osso, corda. A geometria tem altura 1 e é esticada. */
const CIMA = new V(0, 1, 0);
const direcao = new V();
function ligar(peca: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  direcao.subVectors(b, a);
  const n = direcao.length() || 1e-4;
  peca.position.addVectors(a, b).multiplyScalar(0.5);
  peca.quaternion.setFromUnitVectors(CIMA, direcao.divideScalar(n));
  peca.scale.set(1, n, 1);
}

/** O cotovelo de dois ossos que vão de `a` até `b`, dobrado para cima. */
function dobra(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number): THREE.Vector3 {
  const reta = new V().subVectors(b, a);
  const d = Math.min(reta.length(), (l1 + l2) * 0.999);
  reta.normalize();
  const ao = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const alto = Math.sqrt(Math.max(0, l1 * l1 - ao * ao));
  const lado = new V(0, 1, -0.25);
  lado.addScaledVector(reta, -lado.dot(reta)).normalize();
  return new V().copy(a).addScaledVector(reta, ao).addScaledVector(lado, alto);
}

function numeroDoDedo(n: number): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const p = c.getContext('2d')!;
  p.fillStyle = '#17162B';
  p.beginPath(); p.arc(48, 48, 44, 0, Math.PI * 2); p.fill();
  p.fillStyle = '#FFC24D';
  p.font = 'bold 62px Fredoka_700Bold, sans-serif';
  p.textAlign = 'center'; p.textBaseline = 'middle';
  p.fillText(n ? String(n) : 'T', 48, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Cena {
  private readonly cena = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  private readonly desenhista: THREE.WebGLRenderer;
  private readonly posicoes: number[];
  private readonly cordas: { antes: THREE.Mesh; depois: THREE.Mesh; borrao: THREE.Mesh }[] = [];
  private readonly esquerda = new THREE.Group();
  private readonly dedos: { ossos: THREE.Mesh[]; juntas: THREE.Mesh[] }[] = [];
  private readonly palma = new THREE.Group();
  private readonly direita = new THREE.Group();
  private readonly tapping = new THREE.Group();
  private readonly marca: THREE.Mesh;
  private readonly marcaToque: THREE.Mesh;
  private readonly futuras: THREE.Mesh[] = [];
  private readonly etiqueta: THREE.Sprite;
  private readonly numeros = [0, 1, 2, 3, 4].map(numeroDoDedo);
  private readonly tamanho: ResizeObserver;
  private vista: Vista = 'perto';
  private giro = { lado: 0, alto: 0 };
  private readonly olho = new V();
  private readonly mira = new V();
  private comMaos = true;
  private primeira = true;
  private sujo = true;
  private toque: { corda: number; casa: number; ate: number } | null = null;
  private quadro = 0;
  private antes = 0;
  private ultimoPulso = NaN;

  constructor(private readonly caixa: HTMLElement, private readonly opcoes: OpcoesDaCena) {
    this.posicoes = posicoesDaMao(opcoes.solo.notas);
    this.desenhista = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.desenhista.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.desenhista.toneMapping = THREE.ACESFilmicToneMapping;
    this.desenhista.shadowMap.enabled = true;
    this.desenhista.shadowMap.type = THREE.PCFSoftShadowMap;
    const tela = this.desenhista.domElement;
    // Arrastar de lado gira a guitarra; para cima e para baixo a página continua rolando.
    tela.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
    tela.setAttribute('aria-hidden', 'true');
    caixa.appendChild(tela);

    this.iluminar();
    this.montarGuitarra();
    this.montarMaos();

    const anel = (cor: number, dentro: number) => {
      const m = new THREE.Mesh(new THREE.RingGeometry(dentro, 0.27, 32), new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.visible = false;
      this.cena.add(m);
      return m;
    };
    this.marca = anel(COR_AGORA, 0);
    this.marcaToque = anel(COR_TOQUE, 0);
    for (let i = 0; i < FUTURAS; i++) this.futuras.push(anel(COR_AGORA, 0.2));
    this.etiqueta = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.numeros[1]!, depthTest: false, transparent: true }));
    this.etiqueta.scale.setScalar(0.5);
    this.etiqueta.renderOrder = 5;
    this.cena.add(this.etiqueta);

    this.ouvirToques(tela);
    this.tamanho = new ResizeObserver(() => this.ajustarTamanho());
    this.tamanho.observe(caixa);
    this.ajustarTamanho();
    this.quadro = requestAnimationFrame(this.desenhar);
  }

  mudarVista(vista: Vista) { this.vista = vista; this.giro = { lado: 0, alto: 0 }; this.sujo = true; }
  mostrarMaos(sim: boolean) { this.esquerda.visible = this.comMaos = sim; this.sujo = true; }

  fechar() {
    cancelAnimationFrame(this.quadro);
    this.tamanho.disconnect();
    this.cena.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) (m as THREE.Material).dispose();
    });
    this.numeros.forEach((t) => t.dispose());
    this.cena.environment?.dispose();
    this.desenhista.dispose();
    this.desenhista.forceContextLoss();
    this.desenhista.domElement.remove();
  }

  // ---------- Montagem ----------

  private iluminar() {
    const gerador = new THREE.PMREMGenerator(this.desenhista);
    const sala = new RoomEnvironment();
    this.cena.environment = gerador.fromScene(sala, 0.04).texture;
    this.cena.environmentIntensity = 0.55;
    sala.dispose();
    gerador.dispose();
    const sol = new THREE.DirectionalLight(0xfff0dc, 2.4);
    sol.position.set(8, 18, 10);
    sol.target.position.set(15, 0, 0);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 1024);
    Object.assign(sol.shadow.camera, { left: -20, right: 22, top: 10, bottom: -10, near: 1, far: 50 });
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.02;
    this.cena.add(sol, sol.target);
  }

  private peca(geometria: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, pai: THREE.Object3D = this.cena) {
    const m = new THREE.Mesh(geometria, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }

  /** Uma forma recortada, deitada: o contorno em (x, -z) e `grossura` para baixo de `topo`. */
  private chapa(contorno: THREE.Shape, material: THREE.Material, topo: number, grossura: number, canto = 0) {
    const g = new THREE.ExtrudeGeometry(contorno, { depth: grossura - canto * 2, bevelEnabled: canto > 0, bevelSize: canto, bevelThickness: canto, bevelSegments: 5, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    // Sem isto cada pedaço da curva reflete a luz sozinho e a borda parece vidro lapidado.
    return this.peca(toCreasedNormals(g, 0.9), material, 0, topo - grossura + canto, 0);
  }

  private montarGuitarra() {
    const pintura = new THREE.MeshPhysicalMaterial({ color: this.opcoes.cor, roughness: 0.35, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
    const escuro = new THREE.MeshStandardMaterial({ color: 0x3a2318, roughness: 0.62 });
    const claro = new THREE.MeshStandardMaterial({ color: 0xc99a62, roughness: 0.5 });
    const metal = new THREE.MeshStandardMaterial({ color: 0xd9dbe2, roughness: 0.22, metalness: 1 });
    const preto = new THREE.MeshStandardMaterial({ color: 0x15141c, roughness: 0.45 });
    const osso = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.4 });

    const fim = xDoTraste(CASAS) + 0.35;
    const borda = 0.16;
    const trapezio = (de: number, ate: number, folga: number) => {
      const s = new THREE.Shape();
      s.moveTo(de, -meiaLargura(de) - folga); s.lineTo(ate, -meiaLargura(ate) - folga);
      s.lineTo(ate, meiaLargura(ate) + folga); s.lineTo(de, meiaLargura(de) + folga); s.closePath();
      return s;
    };
    this.chapa(trapezio(0, fim, borda), escuro, 0, 0.24);
    this.chapa(trapezio(-0.2, fim - 0.6, borda - 0.12), claro, -0.24, 0.8, 0.16);
    for (let i = 1; i <= CASAS; i++) {
      const x = xDoTraste(i);
      const g = new THREE.CapsuleGeometry(0.045, meiaLargura(x) * 2 + borda * 1.6, 4, 8);
      g.rotateX(Math.PI / 2);
      this.peca(g, metal, x, 0.012, 0);
    }
    this.peca(new THREE.BoxGeometry(0.2, 0.34, meiaLargura(0) * 2 + borda * 2), osso, -0.08, 0, 0);
    const bolinha = new THREE.CylinderGeometry(0.13, 0.13, 0.02, 24);
    for (const casa of [3, 5, 7, 9, 12, 15, 17, 19, 21]) {
      const x = (xDoTraste(casa - 1) + xDoTraste(casa)) / 2;
      for (const z of casa === 12 ? [-0.48, 0.48] : [0]) this.peca(bolinha, osso, x, 0.001, z);
    }

    // Mão da guitarra, com as seis tarraxas do lado de cá.
    const cabeca = new THREE.Shape();
    cabeca.moveTo(0, -0.95); cabeca.bezierCurveTo(-1.2, -1, -1.4, -1.9, -2.4, -1.9); cabeca.lineTo(-6.6, -1.25);
    cabeca.bezierCurveTo(-7.6, -1, -7.5, 0.4, -6.6, 0.6); cabeca.bezierCurveTo(-4, 1, -2, 1.1, 0, 0.95); cabeca.closePath();
    this.chapa(cabeca, pintura, -0.12, 0.6, 0.06);
    const fuste = new THREE.CylinderGeometry(0.1, 0.13, 0.4, 16), botao = new THREE.SphereGeometry(0.28, 16, 12);
    const tarraxa = (corda: number) => ({ x: -1.5 - (6 - corda) * 0.95, z: 0.95 - (6 - corda) * 0.13 });
    for (let corda = 1; corda <= 6; corda++) {
      const { x, z } = tarraxa(corda);
      this.peca(fuste, metal, x, 0.05, z);
      this.peca(botao, metal, x, -0.4, z + 1.2).scale.set(1, 0.5, 1.2);
    }

    const corpo = new THREE.Shape(new THREE.CatmullRomCurve3([
      [18.2, -1.5], [16.6, -3.1], [14.4, -4.3], [15, -5.8], [18.4, -6], [21.8, -5.2], [25.6, -5.9], [30.6, -6.8], [34.2, -4.3], [35, 0],
      [34.2, 4.4], [30.4, 7], [25.2, 6.1], [21.9, 5.1], [19.3, 5.7], [16.9, 5.4], [16.7, 3.9], [18.2, 1.9],
    ].map(([x, y]) => new V(x, y, 0)), true).getPoints(160).map((p) => new THREE.Vector2(p.x, p.y)));
    this.chapa(corpo, pintura, -0.3, 1.7, 0.3);

    for (const x of [19.7, 23.4]) {
      this.peca(new THREE.BoxGeometry(1.35, 0.36, 2.9), preto, x, -0.2, 0);
      for (let corda = 1; corda <= 6; corda++) for (const lado of [-0.3, 0.3]) {
        this.peca(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), metal, x + lado, -0.01, zDaCorda(corda, x));
      }
    }
    this.peca(new THREE.BoxGeometry(1.5, 0.22, 3), metal, ESCALA + 0.5, -0.2, 0);
    for (let corda = 1; corda <= 6; corda++) this.peca(new THREE.BoxGeometry(0.8, 0.24, 0.32), metal, ESCALA + 0.3, 0, zDaCorda(corda, ESCALA));
    for (const [x, z] of [[27.6, -3.7], [29.8, -4.4]] as const) {
      this.peca(new THREE.CylinderGeometry(0.42, 0.48, 0.5, 28), preto, x, -0.05, z);
      this.peca(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 28), metal, x, 0.21, z);
    }

    const lente = new THREE.Shape();
    lente.moveTo(-0.5, 0);
    for (let i = 1; i <= 24; i++) lente.lineTo(-0.5 + i / 24, Math.sin((Math.PI * i) / 24));
    for (let i = 23; i >= 1; i--) lente.lineTo(-0.5 + i / 24, -Math.sin((Math.PI * i) / 24));
    for (let corda = 1; corda <= 6; corda++) {
      const raio = 0.016 + corda * 0.0045;
      const fio = () => this.peca(new THREE.CylinderGeometry(raio, raio, 1, 8), corda > 3 ? new THREE.MeshStandardMaterial({ color: 0xb9a27e, roughness: 0.35, metalness: 1 }) : metal);
      const forma = new THREE.ShapeGeometry(lente);
      forma.rotateX(-Math.PI / 2);
      const borrao = new THREE.Mesh(forma, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }));
      this.cena.add(borrao);
      this.cordas.push({ antes: fio(), depois: fio(), borrao });
      const { x, z } = tarraxa(corda);
      ligar(fio(), new V(x, 0.15, z), new V(-0.05, ALTURA_CORDA, zDaCorda(corda, 0)));
    }
  }

  private osso(raioA: number, raioB: number, material: THREE.Material, pai: THREE.Object3D) {
    return this.peca(new THREE.CylinderGeometry(raioB, raioA, 1, 16), material, 0, 0, 0, pai);
  }

  private montarMaos() {
    const pele = new THREE.MeshPhysicalMaterial({ color: 0xb98362, roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0xffb890) });
    const manga = new THREE.MeshStandardMaterial({ color: 0x2b2947, roughness: 0.9 });
    const esfera = (r: number, pai: THREE.Object3D) => this.peca(new THREE.SphereGeometry(r, 32, 24), pele, 0, 0, 0, pai);

    for (let d = 0; d < 4; d++) {
      const k = d === 3 ? 0.88 : 1;
      this.dedos.push({
        ossos: [this.osso(0.31 * k, 0.27 * k, pele, this.esquerda), this.osso(0.27 * k, 0.24 * k, pele, this.esquerda), this.osso(0.24 * k, PONTA * k, pele, this.esquerda)],
        juntas: [0.31, 0.27, 0.24, PONTA].map((r) => esfera(r * k, this.esquerda)),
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
    this.esquerda.add(this.palma);

    // Mão direita: a palheta entre o polegar e o indicador, com o punho apoiado do lado de cá da ponte.
    const forma = new THREE.Shape();
    forma.moveTo(0, -0.42); forma.quadraticCurveTo(0.42, 0.1, 0.34, 0.36); forma.quadraticCurveTo(0, 0.5, -0.34, 0.36); forma.quadraticCurveTo(-0.42, 0.1, 0, -0.42);
    const palheta = this.peca(new THREE.ExtrudeGeometry(forma, { depth: 0.04, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: COR_AGORA, roughness: 0.4 }), 0, 0.42, 0, this.direita);
    palheta.rotation.y = Math.PI / 2 - 0.25;
    const par = (de: THREE.Vector3, no: THREE.Vector3, ate: THREE.Vector3, r: number) => {
      ligar(this.osso(r, r * 0.92, pele, this.direita), no, de);
      ligar(this.osso(r * 1.15, r, pele, this.direita), ate, no);
      esfera(r * 0.92, this.direita).position.copy(de);
      esfera(r, this.direita).position.copy(no);
    };
    par(new V(0.1, 0.72, 0.12), new V(0.55, 1.15, 0.95), new V(2, 0.75, 1.7), 0.29);
    par(new V(0.05, 0.75, -0.18), new V(1.1, 1.5, -0.2), new V(2.4, 1.05, 0.9), 0.28);
    for (let d = 0; d < 3; d++) par(new V(1.3 + d * 0.2, 0.35, -0.3 + d * 0.5), new V(1.75 + d * 0.15, 1.15, -0.35 + d * 0.5), new V(2.8, 0.95, 0.9 + d * 0.3), 0.27);
    const punho = esfera(1, this.direita);
    punho.scale.set(1.35, 0.72, 1.2);
    punho.position.set(3, 0.7, 1.5);
    ligar(this.osso(0.8, 0.75, pele, this.direita), new V(6, 1.1, 3.6), new V(3.6, 0.75, 1.9));
    ligar(this.osso(1.25, 1, manga, this.direita), new V(10.5, 1.6, 7), new V(5.6, 1.05, 3.3));

    // O dedo do tapping vem de cima, do lado do corpo.
    const topo = new V(0.5, 1.05, 0.25), alto = new V(1.5, 1.7, 0.9);
    ligar(this.osso(0.26, PONTA, pele, this.tapping), topo, new V(0, PONTA, 0));
    ligar(this.osso(0.31, 0.26, pele, this.tapping), alto, topo);
    esfera(PONTA, this.tapping).position.set(0, PONTA, 0);
    esfera(0.26, this.tapping).position.copy(topo);
    for (const [i, x] of [1.6, 2, 2.4].entries()) {
      ligar(this.osso(0.29, 0.27, pele, this.tapping), new V(x + 0.8, 1.6, 1.1 + i * 0.3), new V(x, 1.15, 0.3 + i * 0.35));
      esfera(0.27, this.tapping).position.set(x, 1.15, 0.3 + i * 0.35);
    }
    const costas = esfera(1, this.tapping);
    costas.scale.set(1.25, 0.65, 1.05);
    costas.position.set(2.7, 1.7, 1.5);
    ligar(this.osso(0.8, 0.72, pele, this.tapping), new V(5.4, 2.4, 3.9), new V(3.2, 1.8, 1.9));
    ligar(this.osso(1.25, 1, manga, this.tapping), new V(9.6, 3.2, 8), new V(5, 2.3, 3.5));
    this.cena.add(this.esquerda, this.direita, this.tapping);
  }

  // ---------- Toques ----------

  private ouvirToques(tela: HTMLCanvasElement) {
    let de: { x: number; y: number; id: number; giro: { lado: number; alto: number }; andou: boolean } | null = null;
    tela.addEventListener('pointerdown', (e) => {
      de = { x: e.clientX, y: e.clientY, id: e.pointerId, giro: { ...this.giro }, andou: false };
    });
    tela.addEventListener('pointermove', (e) => {
      if (!de || e.pointerId !== de.id) return;
      const dx = e.clientX - de.x, dy = e.clientY - de.y;
      if (!de.andou && Math.hypot(dx, dy) > 6) { de.andou = true; tela.setPointerCapture(e.pointerId); tela.style.cursor = 'grabbing'; }
      if (!de.andou) return;
      const prender = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      this.giro = { lado: prender(de.giro.lado - dx * 0.006, 1.1), alto: prender(de.giro.alto + (e.pointerType === 'mouse' ? dy * 0.005 : 0), 0.5) };
      this.sujo = true;
    });
    const soltar = (e: PointerEvent) => {
      if (de && !de.andou && e.type === 'pointerup') this.tocarEm(e, tela);
      de = null;
      tela.style.cursor = 'grab';
    };
    tela.addEventListener('pointerup', soltar);
    tela.addEventListener('pointercancel', soltar);
  }

  private tocarEm(e: PointerEvent, tela: HTMLCanvasElement) {
    const r = tela.getBoundingClientRect();
    const raio = new THREE.Raycaster();
    raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    const ponto = raio.ray.intersectPlane(new THREE.Plane(CIMA, -ALTURA_APERTADA), new V());
    const onde = ponto && ondeTocou(ponto.x, ponto.z);
    if (!onde) return;
    this.toque = { ...onde, ate: performance.now() + TOQUE_MS };
    this.opcoes.aoTocar(onde.corda, onde.casa);
  }

  // ---------- Cada quadro ----------

  private ajustarTamanho() {
    const { clientWidth: l, clientHeight: a } = this.caixa;
    if (!l || !a) return;
    this.desenhista.setSize(l, a, false);
    this.camera.aspect = l / a;
    this.camera.updateProjectionMatrix();
    this.sujo = true;
  }

  private readonly desenhar = (agora: number) => {
    this.quadro = requestAnimationFrame(this.desenhar);
    const passou = Math.min(0.1, (agora - this.antes) / 1000);
    this.antes = agora;
    const instante = this.opcoes.instante();
    if (this.toque && agora > this.toque.ate) { this.toque = null; this.sujo = true; }
    const parado = instante.pulso === this.ultimoPulso && !instante.andando && !this.toque;
    // Parada, a cena não gasta bateria.
    if (parado && !this.sujo) return;
    this.ultimoPulso = instante.pulso;
    this.sujo = false;
    this.porMaos(instante, agora);
    if (this.moverCamera(passou, instante)) this.sujo = true;
    this.desenhista.render(this.cena, this.camera);
  };

  private porMaos({ pulso, andando, segundosPorPulso }: Instante, agora: number) {
    const { notas } = this.opcoes.solo;
    const q = quadroDaMao(notas, this.posicoes, pulso, segundosPorPulso);
    const nota = q.nota >= 0 ? notas[q.nota]! : null;
    const s = nota ? (pulso - nota.em) * segundosPorPulso : 0;
    // Cordas agudas são empurradas para o lado das graves, e as graves são puxadas.
    const desvio = nota ? q.esticada * PASSO_DO_BEND * (nota.corda <= 3 ? 1 : -1) : 0;

    this.cordas.forEach((c, i) => {
      const corda = i + 1;
      const meuToque = this.toque?.corda === corda ? this.toque : null;
      const soa = nota?.corda === corda ? nota : null;
      const casa = meuToque?.casa ?? soa?.casa ?? 0;
      const x = casa ? xDaCasa(casa) : 0;
      const lado = !meuToque && soa ? desvio : 0;
      const aperto = new V(x, casa ? ALTURA_APERTADA : ALTURA_CORDA, zDaCorda(corda, x) + lado);
      const ponte = new V(ESCALA, ALTURA_CORDA, zDaCorda(corda, ESCALA));
      c.antes.visible = casa > 0;
      if (casa) ligar(c.antes, new V(0, ALTURA_CORDA, zDaCorda(corda, 0)), aperto);
      ligar(c.depois, aperto, ponte);
      const forca = meuToque ? (meuToque.ate - agora) / TOQUE_MS : soa && andando ? Math.exp(-1.6 * s) : 0;
      c.borrao.visible = forca > 0.03;
      if (c.borrao.visible) {
        c.borrao.position.addVectors(aperto, ponte).multiplyScalar(0.5);
        c.borrao.rotation.y = -Math.atan2(ponte.z - aperto.z, ponte.x - aperto.x);
        c.borrao.scale.set(ponte.x - aperto.x, 1, 0.13 * forca);
      }
    });

    const ponta = (d: Dedo, comDesvio: boolean) => {
      const x = xDaCasa(Math.max(1, Math.floor(d.casa))) + (xDaCasa(Math.max(1, Math.floor(d.casa)) + 1) - xDaCasa(Math.max(1, Math.floor(d.casa)))) * (d.casa - Math.floor(d.casa));
      return new V(x, ALTURA_APERTADA + d.altura * 0.75, zDaCorda(d.corda, x) + (comDesvio ? desvio : 0));
    };
    const centro = xDaCasa(q.posicao + 1) + 0.35;
    const beira = -meiaLargura(centro) - 1.05;
    this.palma.position.set(centro, 0, beira);
    q.dedos.forEach((d, k) => {
      const t = ponta(d, nota?.dedo === k + 1).setY(ALTURA_APERTADA + PONTA + d.altura * 0.75);
      const base = new V(centro + (k - 1.5) * 0.66, -0.35 - Math.abs(k - 1.2) * 0.06, beira - 0.1);
      const falange = new V(t.x + (base.x - t.x) * 0.12, t.y + 0.72, t.z - 0.42);
      const no = dobra(base, falange, 1.65, 1.35);
      const pontos = [base, no, falange, t];
      const { ossos, juntas } = this.dedos[k]!;
      ossos.forEach((o, j) => ligar(o, pontos[j]!, pontos[j + 1]!));
      juntas.forEach((j, n) => j.position.copy(pontos[n]!));
    });

    const daPalheta = nota ?? notas[Math.max(0, notaEm(notas, pulso))]!;
    const zPalheta = zDaCorda(daPalheta.corda, PALHETA_X);
    this.direita.position.set(PALHETA_X, 0, zPalheta + (andando ? 0.32 * q.golpe - 0.16 : 0.12));

    const t = ponta(q.tapping, false);
    // É a mesma mão direita: ou palheta, ou bate no braço.
    this.tapping.visible = this.comMaos && q.tapping.altura < 0.98;
    this.direita.visible = this.comMaos && !this.tapping.visible;
    this.tapping.position.set(t.x, ALTURA_APERTADA + q.tapping.altura * 1.3, t.z);

    const por = (m: THREE.Mesh, corda: number, casa: number) => { const x = xDaCasa(casa); m.position.set(x, 0.05, zDaCorda(corda, x)); };
    this.marca.visible = !!nota;
    this.etiqueta.visible = !!nota && (nota.dedo > 0 || nota.tecnica === 'tapping');
    if (nota) {
      por(this.marca, nota.corda, nota.casa);
      this.marca.position.z += desvio;
      this.etiqueta.material.map = this.numeros[nota.dedo]!;
      this.etiqueta.position.set(this.marca.position.x, nota.tecnica === 'tapping' ? 1.1 : 1.35, this.marca.position.z - 0.1);
    }
    this.marcaToque.visible = !!this.toque;
    if (this.toque) por(this.marcaToque, this.toque.corda, this.toque.casa);
    const proxima = notaEm(notas, pulso) + 1;
    this.futuras.forEach((m, k) => {
      const n = notas[proxima + k];
      // A mesma casa de novo não precisa de outro anel.
      m.visible = !!n && !(nota && n.corda === nota.corda && n.casa === nota.casa);
      if (!m.visible) return;
      por(m, n!.corda, n!.casa);
      (m.material as THREE.MeshBasicMaterial).opacity = [0.85, 0.45, 0.22][k]!;
    });
  }

  /** Leva a câmera aos poucos para onde deve. Verdadeiro enquanto ainda anda. */
  private moverCamera(passou: number, { pulso, segundosPorPulso }: Instante): boolean {
    const { posicao } = quadroDaMao(this.opcoes.solo.notas, this.posicoes, pulso, segundosPorPulso);
    const mao = xDaCasa(posicao + 1) + 0.7;
    const largura = { perto: 8.4, cima: 9.5, inteira: 45 }[this.vista];
    const { lado, alto } = this.giro;
    const elevacao = Math.min(1.5, Math.max(0.12, { perto: 0.86, cima: 1.5, inteira: 1.05 }[this.vista] + alto));
    const meiaAltura = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // Cabe na largura; em tela muito larga, também não deixa a guitarra escapar por cima.
    const longe = Math.max(largura / (2 * meiaAltura * this.camera.aspect), (this.vista === 'inteira' ? 16 : 5.6) / (2 * meiaAltura));
    const mira = new V(this.vista === 'inteira' ? 14 : mao, 0, this.vista === 'perto' ? -0.35 : 0);
    const olho = new V(Math.sin(lado) * Math.cos(elevacao), Math.sin(elevacao), Math.cos(lado) * Math.cos(elevacao)).multiplyScalar(longe).add(mira);
    const passo = this.primeira ? 1 : 1 - Math.exp(-passou * 5);
    if (this.primeira) { this.mira.copy(mira); this.olho.copy(olho); }
    this.primeira = false;
    this.mira.lerp(mira, passo);
    this.olho.lerp(olho, passo);
    this.camera.position.copy(this.olho);
    this.camera.lookAt(this.mira);
    return this.olho.distanceTo(olho) > 0.01 || this.mira.distanceTo(mira) > 0.01;
  }
}
