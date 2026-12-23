import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* O que toda cena em 3D tem em comum: luz, câmera, materiais, etiquetas, girar arrastando e tocar. */

export type Vista = 'perto' | 'cima' | 'inteira';
const V = THREE.Vector3;
export const COR_DEDO = '#FFC24D';
export const COR_NOTA = '#5FD0FF';

/** Peça que liga dois pontos: osso, corda. A geometria tem altura 1 e é esticada. */
export const CIMA = new V(0, 1, 0);
const direcao = new V();
export function ligar(peca: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3) {
  direcao.subVectors(b, a);
  const n = direcao.length() || 1e-4;
  peca.position.addVectors(a, b).multiplyScalar(0.5);
  peca.quaternion.setFromUnitVectors(CIMA, direcao.divideScalar(n));
  peca.scale.set(1, n, 1);
}

/** O cotovelo de dois ossos que vão de `a` até `b`, dobrado para cima. */
export function dobra(a: THREE.Vector3, b: THREE.Vector3, l1: number, l2: number): THREE.Vector3 {
  const reta = new V().subVectors(b, a);
  const d = Math.min(reta.length(), (l1 + l2) * 0.999);
  reta.normalize();
  const ao = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const alto = Math.sqrt(Math.max(0, l1 * l1 - ao * ao));
  const lado = new V(0, 1, -0.25);
  lado.addScaledVector(reta, -lado.dot(reta)).normalize();
  return new V().copy(a).addScaledVector(reta, ao).addScaledVector(lado, alto);
}

/** Texto comprido não cabe no círculo: a etiqueta estica. */
const LARGA = 4;
/** Uma etiqueta redonda. No espelho do canhoto, a letra é escrita ao contrário para sair certa. */
function etiqueta(texto: string, cor: string, espelho: boolean): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = texto.length > LARGA ? 320 : 128;
  c.height = 128;
  const p = c.getContext('2d')!;
  if (espelho) { p.translate(c.width, 0); p.scale(-1, 1); }
  p.fillStyle = '#17162B';
  p.beginPath(); p.roundRect(4, 4, c.width - 8, 120, 60); p.fill();
  p.fillStyle = cor;
  p.font = `bold ${texto.length > LARGA ? 62 : texto.length > 1 ? (texto.length > 3 ? 40 : 52) : 84}px Fredoka_700Bold, sans-serif`;
  p.textAlign = 'center'; p.textBaseline = 'middle';
  p.fillText(texto, c.width / 2, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export abstract class Palco3D {
  protected readonly cena = new THREE.Scene();
  protected readonly camera = new THREE.PerspectiveCamera(30, 1, 0.5, 200);
  private readonly desenhista: THREE.WebGLRenderer;
  private readonly texturas = new Map<string, THREE.Texture>();
  private readonly tamanho: ResizeObserver;
  protected vista: Vista = 'perto';
  private giro = { lado: 0, alto: 0 };
  private readonly olho = new V();
  private readonly mira = new V();
  protected primeira = true;
  protected sujo = true;
  private quadro = 0;
  private antes = 0;

  /** `espelhado` vira a tela ao contrário, como a pessoa canhota vê o próprio braço. */
  constructor(private readonly caixa: HTMLElement, private readonly espelhado = false) {
    this.desenhista = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    this.desenhista.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.desenhista.toneMapping = THREE.ACESFilmicToneMapping;
    this.desenhista.shadowMap.enabled = true;
    this.desenhista.shadowMap.type = THREE.PCFSoftShadowMap;
    const tela = this.desenhista.domElement;
    // Arrastar de lado gira o instrumento; para cima e para baixo a página continua rolando.
    tela.style.cssText = `display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab${espelhado ? ';transform:scaleX(-1)' : ''}`;
    tela.setAttribute('aria-hidden', 'true');
    caixa.appendChild(tela);
    this.ouvirToques(tela);
    this.tamanho = new ResizeObserver(() => this.ajustarTamanho());
  }

  /** Um passo da animação. Verdadeiro enquanto algo ainda anda. */
  protected abstract mover(passou: number, agora: number): boolean;
  /** A pessoa tocou na cena, sem arrastar. */
  protected abstract tocarEm(raio: THREE.Raycaster): void;

  /** Quem monta a cena chama isto por último. */
  protected comecar() {
    this.tamanho.observe(this.caixa);
    this.ajustarTamanho();
    this.quadro = requestAnimationFrame(this.desenhar);
  }

  mudarVista(vista: Vista) { this.vista = vista; this.giro = { lado: 0, alto: 0 }; this.sujo = true; }

  fechar() {
    cancelAnimationFrame(this.quadro);
    this.tamanho.disconnect();
    this.cena.traverse((o) => {
      if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) (m as THREE.Material).dispose();
    });
    this.texturas.forEach((t) => t.dispose());
    this.cena.environment?.dispose();
    this.desenhista.dispose();
    this.desenhista.forceContextLoss();
    this.desenhista.domElement.remove();
  }

  protected iluminar(meio = 15) {
    const gerador = new THREE.PMREMGenerator(this.desenhista);
    const sala = new RoomEnvironment();
    this.cena.environment = gerador.fromScene(sala, 0.04).texture;
    this.cena.environmentIntensity = 0.55;
    sala.dispose();
    gerador.dispose();
    const sol = new THREE.DirectionalLight(0xfff0dc, 2.4);
    sol.position.set(meio - 7, 18, 10);
    sol.target.position.set(meio, 0, 0);
    sol.castShadow = true;
    sol.shadow.mapSize.set(2048, 1024);
    Object.assign(sol.shadow.camera, { left: -20, right: 22, top: 10, bottom: -10, near: 1, far: 50 });
    sol.shadow.bias = -0.0006;
    sol.shadow.normalBias = 0.02;
    this.cena.add(sol, sol.target);
  }

  protected peca(geometria: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0, pai: THREE.Object3D = this.cena) {
    const m = new THREE.Mesh(geometria, material);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  }

  /** Uma forma recortada, deitada: o contorno em (x, -z) e `grossura` para baixo de `topo`. */
  protected chapa(contorno: THREE.Shape, material: THREE.Material, topo: number, grossura: number, canto = 0) {
    const g = new THREE.ExtrudeGeometry(contorno, { depth: grossura - canto * 2, bevelEnabled: canto > 0, bevelSize: canto, bevelThickness: canto, bevelSegments: 5, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    // Sem isto cada pedaço da curva reflete a luz sozinho e a borda parece vidro lapidado.
    return this.peca(toCreasedNormals(g, 0.9), material, 0, topo - grossura + canto, 0);
  }

  protected readonly metal = new THREE.MeshStandardMaterial({ color: 0xd9dbe2, roughness: 0.22, metalness: 1 });
  protected readonly preto = new THREE.MeshStandardMaterial({ color: 0x15141c, roughness: 0.45 });
  protected readonly marfim = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.4 });
  protected readonly pele = new THREE.MeshPhysicalMaterial({ color: 0xb98362, roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color(0xffb890) });
  protected readonly manga = new THREE.MeshStandardMaterial({ color: 0x2b2947, roughness: 0.9 });
  protected fosco(cor: number, aspereza = 0.6) { return new THREE.MeshStandardMaterial({ color: cor, roughness: aspereza }); }
  protected verniz(cor: THREE.ColorRepresentation) { return new THREE.MeshPhysicalMaterial({ color: cor, roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.08 }); }

  protected osso(raioA: number, raioB: number, material: THREE.Material, pai: THREE.Object3D) {
    return this.peca(new THREE.CylinderGeometry(raioB, raioA, 1, 16), material, 0, 0, 0, pai);
  }

  protected placa(texto: string, cor: string, tamanho: number) {
    const chave = `${cor}${texto}`;
    if (!this.texturas.has(chave)) this.texturas.set(chave, etiqueta(texto, cor, this.espelhado));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.texturas.get(chave)!, depthTest: false, transparent: true }));
    s.scale.set(texto.length > LARGA ? tamanho * 2.5 : tamanho, tamanho, 1);
    s.renderOrder = 5;
    return s;
  }

  private ouvirToques(tela: HTMLCanvasElement) {
    let de: { x: number; y: number; id: number; giro: { lado: number; alto: number }; andou: boolean } | null = null;
    const espelho = this.espelhado ? -1 : 1;
    tela.addEventListener('pointerdown', (e) => {
      de = { x: e.clientX, y: e.clientY, id: e.pointerId, giro: { ...this.giro }, andou: false };
    });
    tela.addEventListener('pointermove', (e) => {
      if (!de || e.pointerId !== de.id) return;
      const dx = (e.clientX - de.x) * espelho, dy = e.clientY - de.y;
      if (!de.andou && Math.hypot(dx, dy) > 6) { de.andou = true; tela.setPointerCapture(e.pointerId); tela.style.cursor = 'grabbing'; }
      if (!de.andou) return;
      const prender = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      this.giro = { lado: prender(de.giro.lado - dx * 0.006, 1.1), alto: prender(de.giro.alto + (e.pointerType === 'mouse' ? dy * 0.005 : 0), 0.5) };
      this.sujo = true;
    });
    const soltar = (e: PointerEvent) => {
      if (de && !de.andou && e.type === 'pointerup') this.mirar(e, tela, espelho);
      de = null;
      tela.style.cursor = 'grab';
    };
    tela.addEventListener('pointerup', soltar);
    tela.addEventListener('pointercancel', soltar);
  }

  private mirar(e: PointerEvent, tela: HTMLCanvasElement, espelho: number) {
    const r = tela.getBoundingClientRect();
    const raio = new THREE.Raycaster();
    raio.setFromCamera(new THREE.Vector2((((e.clientX - r.left) / r.width) * 2 - 1) * espelho, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera);
    this.tocarEm(raio);
  }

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
    // Parada, a cena não gasta bateria.
    if (!this.sujo) return;
    this.sujo = this.mover(passou, agora);
    this.desenhista.render(this.cena, this.camera);
    this.primeira = false;
  };

  /** Leva a câmera aos poucos para mostrar `largura` por `altura` em volta de `mira`, de frente ou já virada de `deLado`. Verdadeiro enquanto ainda anda. */
  protected levarCamera(passou: number, mira: THREE.Vector3, largura: number, altura: number, inclinacao: number, deLado = 0): boolean {
    const { alto } = this.giro, lado = this.giro.lado + deLado;
    const elevacao = Math.min(1.5, Math.max(0.12, inclinacao + alto));
    const meiaAltura = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    // Cabe na largura; em tela muito larga, também não deixa o instrumento escapar por cima.
    const longe = Math.max(largura / (2 * meiaAltura * this.camera.aspect), altura / (2 * meiaAltura));
    const olho = new V(Math.sin(lado) * Math.cos(elevacao), Math.sin(elevacao), Math.cos(lado) * Math.cos(elevacao)).multiplyScalar(longe).add(mira);
    const passo = this.primeira ? 1 : 1 - Math.exp(-passou * 5);
    this.mira.lerp(mira, passo);
    this.olho.lerp(olho, passo);
    this.camera.position.copy(this.olho);
    this.camera.lookAt(this.mira);
    return this.olho.distanceTo(olho) > 0.01 || this.mira.distanceTo(mira) > 0.01;
  }
}
