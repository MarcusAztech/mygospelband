import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { aneisNoPalco, coresNoPalco, msDoPulso, PontoPalco } from '@mgb/contratos';
import { z } from 'zod';
import { ehMoving, type Refletor, type Universo } from './artnet.js';
import { gravarPalco, lerPalco, PASTA } from './guarda.js';
import type { Aparelho, Miras, Motor } from './motor.js';
import { TRECHOS, type Fita } from './wled.js';

/**
 * Palco pela foto: guarda onde cada luz aparece e dá esse lugar aos aparelhos.
 * A foto mostra a igreja e pode ter gente: fica só neste computador, nunca vai para o servidor.
 */

/** Uma luz do cadastro. Refletor é um ponto; fita tem vários trechos entre o começo e o fim. */
export interface Luz { id: string; nome: string; aparelho: Aparelho; de: number; trechos: number; moving?: boolean }

export const ComandoPalco = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('identificar'), luz: z.string(), ponta: z.union([z.literal(0), z.literal(1)]) }),
  z.object({ acao: z.literal('marcar'), luz: z.string(), marcas: z.array(PontoPalco).min(1).max(2) }),
  z.object({ acao: z.literal('desmarcar'), luz: z.string() }),
  /** Aponta o moving na hora e, com `guardar`, deixa o ponto salvo. */
  z.object({ acao: z.literal('mirar'), luz: z.string(), pan: z.number().min(0).max(1), tilt: z.number().min(0).max(1), guardar: z.enum(['palco', 'alto']).optional() }),
  z.object({ acao: z.literal('terminar') }),
]);
export type ComandoPalco = z.infer<typeof ComandoPalco>;

export const idDe = (r: Refletor) => `dmx ${r.ip}/${r.universo}/${r.canal}`;

/** O nome não entra no id: mudar o nome de uma luz não apaga o lugar dela. */
export function luzesDe(fitas: Fita[], mesas: Universo[]): Luz[] {
  const das = fitas.map((f): Luz => {
    const onde = f.endereco.replace(/^https?:\/\//, '');
    return { id: `fita ${onde}`, nome: `Fita ${onde}`, aparelho: f, de: 0, trechos: TRECHOS };
  });
  for (const m of mesas) {
    let de = 0;
    for (const r of m.refletores) {
      const trechos = r.trechos ?? 1;
      das.push({ id: idDe(r), nome: r.nome ?? `Refletor do canal ${r.canal}`, aparelho: m, de, trechos, moving: ehMoving(r) });
      de += trechos;
    }
  }
  return das;
}

const FOTO = 'palco.jpg';
const ehJpeg = (b: Buffer) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export class Palco {
  private marcas: Record<string, PontoPalco[]> = {};
  private miras: Record<string, Miras> = {};
  /** Muda a cada foto nova, para a página saber que precisa baixar de novo. */
  private foto: number | null = null;

  constructor(private luzes: Luz[], private readonly motor: Motor, private readonly pasta = PASTA) {}

  async abrir() {
    const { foto, marcas, miras } = await lerPalco(this.pasta);
    this.foto = foto;
    this.marcas = marcas;
    this.miras = miras;
    for (const l of this.luzes) this.posicionar(l);
  }

  /** Troca a lista de luzes. `mudou` diz que luz ganhou outro id, ou null se ela saiu: o lugar e a mira vão junto. */
  trocar(luzes: Luz[], mudou: Record<string, string | null> = {}) {
    const levar = <T>(x: Record<string, T>) => Object.fromEntries(Object.entries(x).flatMap(([id, v]) => (mudou[id] === null ? [] : [[mudou[id] ?? id, v]])));
    this.marcas = levar(this.marcas);
    this.miras = levar(this.miras);
    this.luzes = luzes;
    for (const l of luzes) this.posicionar(l);
  }

  estado() {
    const pontos = this.luzes.flatMap((l) => l.aparelho.pontos.slice(l.de, l.de + l.trechos));
    const { musicas, musica, parte, geral } = this.motor.estado();
    return {
      foto: this.foto,
      luzes: this.luzes.map((l) => ({ id: l.id, nome: l.nome, pontas: l.trechos > 1 ? 2 : 1, trechos: l.trechos, marcas: this.marcas[l.id] ?? [], miras: l.moving ? this.miras[l.id] ?? {} : null })),
      pontos, aneis: aneisNoPalco(pontos), musica, parte, geral,
      musicas: musicas.map((m) => ({
        titulo: m.titulo, pulso: msDoPulso(m.bpm),
        partes: m.partes.map(({ nome, cena }) => ({ nome, cores: coresNoPalco(cena, pontos), intensidade: cena.intensidade, movimento: cena.movimento, troca: cena.transicaoSegundos })),
      })),
    };
  }

  /** Devolve o que está errado no pedido, ou null. */
  async comandar(c: ComandoPalco): Promise<string | null> {
    if (c.acao === 'terminar') { this.motor.refazer(); return null; }
    const luz = this.luzes.find((l) => l.id === c.luz);
    if (!luz) return 'Essa luz não está mais no cadastro.';
    if (c.acao === 'identificar') { this.motor.identificar(luz.aparelho, luz.de + (c.ponta ? luz.trechos - 1 : 0)); return null; }
    if (c.acao === 'mirar') {
      if (!luz.moving) return 'Essa luz não se move.';
      const { pan, tilt } = c;
      this.motor.identificar(luz.aparelho, luz.de);
      luz.aparelho.mirar?.(luz.de, { pan, tilt });
      if (!c.guardar) return null;
      this.miras = { ...this.miras, [luz.id]: { ...this.miras[luz.id], [c.guardar]: { pan, tilt } } };
      this.posicionar(luz);
      await this.guardar();
      return null;
    }
    if (c.acao === 'marcar') {
      if (c.marcas.length !== (luz.trechos > 1 ? 2 : 1)) return 'A fita precisa do começo e do fim; o refletor, de um toque só.';
      this.marcas = { ...this.marcas, [luz.id]: c.marcas };
    } else this.marcas = Object.fromEntries(Object.entries(this.marcas).filter(([id]) => id !== luz.id));
    this.posicionar(luz);
    await this.guardar();
    return null;
  }

  lerFoto(): Promise<Buffer | null> { return readFile(join(this.pasta, FOTO)).catch(() => null); }

  /** Foto nova apaga as marcas: elas são lugares na foto antiga. */
  async trocarFoto(jpeg: Buffer): Promise<string | null> {
    if (!ehJpeg(jpeg)) return 'A foto precisa ser JPEG.';
    await mkdir(this.pasta, { recursive: true, mode: 0o700 });
    const destino = join(this.pasta, FOTO);
    await writeFile(`${destino}.nova`, jpeg, { mode: 0o600 });
    await rename(`${destino}.nova`, destino);
    await this.recomecar(Date.now());
    return null;
  }

  async apagarFoto() {
    await rm(join(this.pasta, FOTO), { force: true });
    await this.recomecar(null);
  }

  private async recomecar(foto: number | null) {
    this.foto = foto;
    this.marcas = {};
    for (const l of this.luzes) this.posicionar(l);
    await this.guardar();
    this.motor.refazer();
  }

  guardar() { return gravarPalco({ foto: this.foto, marcas: this.marcas, miras: this.miras }, this.pasta); }

  private posicionar({ id, aparelho, de, trechos, moving }: Luz) {
    if (moving && aparelho.miras) aparelho.miras = aparelho.miras.map((m, i) => (i === de ? this.miras[id] ?? {} : m));
    // Um refletor que virou barra tem uma marca só, e ela vale para a barra toda até a pessoa marcar de novo.
    const [a, b = a] = this.marcas[id] ?? [];
    for (let i = 0; i < trechos; i += 1) {
      const t = trechos > 1 ? i / (trechos - 1) : 0;
      aparelho.pontos[de + i] = a && b ? { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } : null;
    }
  }
}
