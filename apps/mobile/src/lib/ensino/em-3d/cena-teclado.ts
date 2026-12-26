import * as THREE from 'three';
import { ehPreta } from '../teclas';
import { CIMA, COR_DEDO, COR_NOTA, dobra, ligar, Palco3D } from './palco-3d';
import { type Mao, type MaoNoTeclado, notaEm, type PoseNoTeclado, TECLA, xDaTecla, xDosDedos } from './pose-no-teclado';

/* O teclado em 3D, com as mãos de quem toca. Medidas em larguras de tecla branca; o tampo das brancas fica em y = 0. */

const V = THREE.Vector3;
const ALTURA_DA_PRETA = 0.5;
/** Quanto a frente da tecla desce. */
const CURSO = 0.42;
const PONTA = 0.27;
const TOQUE_MS = 350;
const COR_CERTA = '#4FC98A', COR_ERRADA = '#FF8A80';
/** Onde a ponta do dedo cai: o polegar mais na beira, e nas pretas a mão entra. */
const Z = { branca: 4.9, polegar: 5.6, preta: 3.1, polegarNaPreta: 3.4 };
/** Quanto o dedo espera acima da tecla: quem ainda vai tocar fica mais perto. */
const ESPERA = 0.22, DESCANSO = 0.45;

interface DedoNaCena { x: number; z: number; y: number }
interface MaoNaCena { grupo: THREE.Group; ossos: THREE.Mesh[][]; juntas: THREE.Mesh[][]; dorso: THREE.Mesh; metacarpos: THREE.Mesh[]; pulso: THREE.Mesh; braco: THREE.Mesh; numeros: THREE.Sprite[]; dedos: DedoNaCena[]; nova: boolean }

export interface OpcoesDoTeclado { de: number; ate: number; cor: string; pose: PoseNoTeclado; nome: (nota: number) => string; aoTocar: (nota: number) => void }

export class CenaDoTeclado extends Palco3D {
  private readonly teclas = new Map<number, { eixo: THREE.Group; material: THREE.MeshPhysicalMaterial; desce: number }>();
  private readonly maos: Partial<Record<Mao, MaoNaCena>> = {};
  private readonly nomes = new THREE.Group();
  private readonly inicio: number;
  private readonly fim: number;
  private pose: PoseNoTeclado;
  private comMao = true;
  private toque: { nota: number; ate: number } | null = null;

  constructor(caixa: HTMLElement, private readonly opcoes: OpcoesDoTeclado) {
    super(caixa);
    this.pose = opcoes.pose;
    this.inicio = xDaTecla(opcoes.de) - 0.5;
    this.fim = xDaTecla(opcoes.ate) + 0.5;
    this.iluminar((this.inicio + this.fim) / 2);
    this.montarTeclado();
    this.cena.add(this.nomes);
    this.porNomes();
    this.comecar();
  }

  mudarPose(pose: PoseNoTeclado) { this.pose = pose; this.porNomes(); this.sujo = true; }
  mostrarMao(sim: boolean) { this.comMao = sim; this.sujo = true; }

  // ---------- Montagem ----------

  private montarTeclado() {
    const { inicio, fim } = this;
    const meio = (inicio + fim) / 2, largo = fim - inicio;
    const caixa = this.verniz('#0e0e12');
    const feltro = new THREE.MeshPhysicalMaterial({ color: 0x8e1b2a, roughness: 0.9 });
    this.peca(new THREE.BoxGeometry(largo + 1.6, 1.5, 2.6), caixa, meio, -0.25, -1.4);
    this.peca(new THREE.BoxGeometry(largo + 1.6, 0.5, TECLA.branca + 2.8), this.preto, meio, -1.6, 1.8);
    this.peca(new THREE.BoxGeometry(largo, 0.12, 0.3), feltro, meio, 0.46, -0.16);
    for (const x of [inicio - 0.42, fim + 0.42]) this.peca(new THREE.BoxGeometry(0.76, 1.5, TECLA.branca + 0.4), caixa, x, -0.65, TECLA.branca / 2);
    for (let n = this.opcoes.de; n <= this.opcoes.ate; n++) {
      const preta = ehPreta(n);
      const largura = preta ? TECLA.larguraDaPreta : 0.96, fundo = preta ? TECLA.preta : TECLA.branca, alta = preta ? ALTURA_DA_PRETA + 0.4 : 0.8;
      const material = new THREE.MeshPhysicalMaterial({ color: preta ? 0x15141c : 0xf7f4ec, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.2 });
      // A tecla gira na ponta de trás, como a de verdade.
      const eixo = new THREE.Group();
      eixo.position.set(xDaTecla(n), 0, 0);
      const forma = new THREE.Shape();
      const m = largura / 2, r = 0.06;
      forma.moveTo(-m + r, 0); forma.lineTo(m - r, 0); forma.lineTo(m, -r); forma.lineTo(m, -fundo + r); forma.lineTo(m - r, -fundo);
      forma.lineTo(-m + r, -fundo); forma.lineTo(-m, -fundo + r); forma.lineTo(-m, -r); forma.closePath();
      const tecla = this.chapa(forma, material, preta ? ALTURA_DA_PRETA : 0, alta, 0.04);
      eixo.add(tecla);
      this.cena.add(eixo);
      this.teclas.set(n, { eixo, material, desce: 0 });
    }
  }

  private novaMao(): MaoNaCena {
    const grupo = new THREE.Group();
    const { pele, manga } = this;
    const esfera = (r: number) => this.peca(new THREE.SphereGeometry(r, 28, 20), pele, 0, 0, 0, grupo);
    const grossura = [[0.42, 0.36, 0.3], [0.37, 0.33, 0.3, PONTA], [0.38, 0.34, 0.3, PONTA], [0.37, 0.33, 0.3, PONTA], [0.33, 0.29, 0.26, 0.24]];
    const ossos = grossura.map((g) => g.slice(1).map((r, i) => this.osso(g[i]!, r, pele, grupo)));
    const juntas = grossura.map((g) => g.map(esfera));
    const numeros = [1, 2, 3, 4, 5].map((d) => { const s = this.placa(String(d), COR_DEDO, 0.62); this.cena.add(s); return s; });
    const dorso = esfera(1);
    dorso.scale.set(1.62, 0.55, 1.75);
    this.cena.add(grupo);
    return { grupo, ossos, juntas, dorso, metacarpos: [0, 1, 2, 3].map(() => this.osso(0.44, 0.6, pele, grupo)), pulso: this.osso(0.95, 0.82, pele, grupo), braco: this.osso(1.25, 1.08, manga, grupo), numeros, dedos: [], nova: true };
  }

  // ---------- Marcas ----------

  private porNomes() {
    for (const o of [...this.nomes.children]) { ((o as THREE.Sprite).material).dispose(); this.nomes.remove(o); }
    const notas = new Set([...this.pose.apertadas, ...this.pose.maos.flatMap((m) => Object.values(m.dedos) as number[])]);
    for (const n of notas) {
      const s = this.placa(this.opcoes.nome(n), this.pose.apertadas.includes(n) ? COR_DEDO : COR_NOTA, 0.85);
      s.position.set(xDaTecla(n), 0.85, -0.6);
      this.nomes.add(s);
    }
  }

  // ---------- Toques ----------

  protected tocarEm(raio: THREE.Raycaster) {
    const na = (altura: number) => {
      const p = raio.ray.intersectPlane(new THREE.Plane(CIMA, -altura), new V());
      const n = p && notaEm(p.x, p.z);
      return n !== null && this.teclas.has(n) ? n : null;
    };
    // As pretas ficam mais altas: quem mira nelas acerta antes do tampo das brancas.
    const alta = na(ALTURA_DA_PRETA);
    const nota = alta !== null && ehPreta(alta) ? alta : na(0);
    if (nota === null) return;
    this.toque = { nota, ate: performance.now() + TOQUE_MS };
    this.sujo = true;
    this.opcoes.aoTocar(nota);
  }

  // ---------- Cada quadro ----------

  protected mover(passou: number, agora: number): boolean {
    if (this.toque && agora > this.toque.ate) this.toque = null;
    const andou = [this.moverTeclas(passou), ...(['esquerda', 'direita'] as const).map((m) => this.moverMao(m, passou)), this.moverCamera(passou)];
    return !!this.toque || andou.some(Boolean);
  }

  private moverTeclas(passou: number): boolean {
    const rapido = this.primeira ? 1 : 1 - Math.exp(-passou * 24);
    let andando = false;
    this.teclas.forEach((t, n) => {
      const daVez = this.pose.apertadas.includes(n), alvo = daVez || this.toque?.nota === n ? 1 : 0;
      if (Math.abs(alvo - t.desce) > 0.01) andando = true;
      t.desce += (alvo - t.desce) * rapido;
      t.eixo.rotation.x = Math.atan2(CURSO * t.desce, TECLA.branca);
      t.material.color.set(this.corDaTecla(n, daVez));
    });
    return andando;
  }

  private corDaTecla(n: number, daVez: boolean): THREE.ColorRepresentation {
    if (this.pose.errada === n) return COR_ERRADA;
    if (this.pose.certas?.includes(n)) return COR_CERTA;
    return daVez ? COR_DEDO : ehPreta(n) ? 0x15141c : 0xf7f4ec;
  }

  /** A altura do tampo da tecla neste ponto, já com o quanto ela desceu. */
  private tampo(nota: number | undefined, z: number) {
    const t = nota === undefined ? undefined : this.teclas.get(nota);
    return (nota !== undefined && ehPreta(nota) ? ALTURA_DA_PRETA : 0) - (t ? (CURSO * t.desce * z) / TECLA.branca : 0);
  }

  private moverMao(qual: Mao, passou: number): boolean {
    const alvo = this.pose.maos.find((m) => m.mao === qual);
    const antes = this.maos[qual];
    if (!alvo) {
      if (antes) { antes.grupo.visible = false; antes.numeros.forEach((n) => { n.visible = false; }); antes.nova = true; }
      return false;
    }
    const mao = (this.maos[qual] ??= this.novaMao());
    const andando = this.moverDedos(mao, alvo, passou);
    this.porOssos(mao, alvo);
    mao.nova = false;
    return andando;
  }

  private moverDedos(mao: MaoNaCena, pose: MaoNoTeclado, passou: number): boolean {
    const lugares = xDosDedos(pose);
    const rapido = this.primeira || mao.nova ? 1 : 1 - Math.exp(-passou * 14);
    // Com alguém numa preta, a mão inteira entra um pouco no teclado.
    const entra = Object.values(pose.dedos).some((n) => ehPreta(n!)) ? 0.7 : 0;
    let andando = false;
    for (let d = 1; d <= 5; d++) {
      const nota = pose.dedos[d];
      const preta = nota !== undefined && ehPreta(nota);
      const z = preta ? (d === 1 ? Z.polegarNaPreta : Z.preta) : (d === 1 ? Z.polegar : Z.branca + (d === 5 ? 0.35 : d === 2 ? 0.12 : 0)) - entra;
      const aperta = nota !== undefined && this.pose.apertadas.includes(nota);
      const y = this.tampo(nota, z) + PONTA + (aperta ? 0 : nota === undefined ? DESCANSO + entra * 0.6 : ESPERA);
      const agora = (mao.dedos[d - 1] ??= { x: lugares[d]!, y, z });
      const longe = Math.abs(lugares[d]! - agora.x) + Math.abs(z - agora.z);
      if (longe > 0.01 || Math.abs(y - agora.y) > 0.01) andando = true;
      agora.x += (lugares[d]! - agora.x) * rapido;
      agora.z += (z - agora.z) * rapido;
      // No caminho para outra tecla o dedo passa por cima das pretas.
      agora.y += (y + (longe > 0.4 && rapido < 1 ? 0.7 : 0) - agora.y) * Math.min(1, rapido * 1.6);
    }
    return andando;
  }

  private porOssos(mao: MaoNaCena, pose: MaoNoTeclado) {
    const lado = pose.mao === 'direita' ? 1 : -1;
    const { dedos } = mao;
    const meio = dedos.slice(1).reduce((s, d) => s + d.x, 0) / 4 * 0.8 + dedos[0]!.x * 0.2 + lado * 0.25;
    const fundo = dedos.slice(1).reduce((s, d) => s + d.z, 0) / 4 + 2.45;
    const pulso = new V(meio - lado * 0.1, 1.55, fundo + 3.5);
    dedos.forEach((d, i) => {
      const ponta = new V(d.x, d.y, d.z);
      let pontos: THREE.Vector3[];
      if (i === 0) {
        const base = new V(meio - lado * 1.35, 1.15, fundo + 1.5);
        const junta = new V().lerpVectors(base, ponta, 0.55).add(new V(-lado * 0.3, 0.22, 0));
        pontos = [base, junta, ponta];
      } else {
        const base = new V(meio + lado * (i - 2.5) * 0.84, 1.95 - Math.abs(i - 2.2) * 0.12, fundo + (i === 4 ? 0.35 : i === 1 ? 0.1 : 0));
        const falange = new V(d.x + (base.x - d.x) * 0.16, d.y + 0.82, d.z + 0.5);
        pontos = [base, dobra(base, falange, i === 4 ? 1.35 : 1.6, i === 4 ? 0.95 : 1.15), falange, ponta];
        ligar(mao.metacarpos[i - 1]!, base, new V(pulso.x + lado * (i - 2.5) * 0.35, pulso.y, pulso.z));
      }
      mao.ossos[i]!.forEach((o, j) => ligar(o, pontos[j]!, pontos[j + 1]!));
      mao.juntas[i]!.forEach((j, n) => j.position.copy(pontos[n]!));
      const numero = mao.numeros[i]!;
      numero.visible = pose.dedos[i + 1] !== undefined;
      numero.position.copy(ponta).add(new V(0, 0.4, 0));
    });
    mao.dorso.position.set(meio, 1.5, fundo + 1.7);
    const cotovelo = new V(meio + lado * 0.5, 1.5, fundo + 7);
    ligar(mao.pulso, cotovelo, pulso);
    ligar(mao.braco, new V(meio + lado * 1.4, 1.2, fundo + 14), cotovelo);
    mao.grupo.visible = this.comMao;
  }

  private moverCamera(passou: number): boolean {
    const xs = (this.pose.enquadra ?? [...this.pose.apertadas, ...this.pose.maos.flatMap((m) => Object.values(m.dedos) as number[])]).map(xDaTecla);
    const inteira = this.vista === 'inteira' || !xs.length;
    const de = inteira ? this.inicio : Math.min(...xs) - 1, ate = inteira ? this.fim : Math.max(...xs) + 1;
    // De cima, os nomes atrás das teclas também precisam caber.
    const mira = new V((de + ate) / 2, 0, this.vista === 'cima' ? 2.9 : inteira ? 3.6 : 3.9);
    return this.levarCamera(passou, mira, Math.max(9, ate - de + 1.6), this.vista === 'cima' ? 9.4 : inteira ? 9 : 8.6, { perto: 0.88, cima: 1.45, inteira: 0.95 }[this.vista]);
  }
}
