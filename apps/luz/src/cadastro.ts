import { isIPv4 } from 'node:net';
import { z } from 'zod';
import { erroNoRefletor, FIXOS, lerCanais, LETRAS, seBatem, tamanhoDe, TIPOS, universos, type Refletor, type Universo } from './artnet.js';
import { lerControlador } from './controlador.js';
import { gravarConfig, lerConfig, PASTA } from './guarda.js';
import { acharModelo } from './modelos.js';
import type { Motor } from './motor.js';
import { idDe, luzesDe, type Palco } from './palco.js';
import { procurar, type Conversor } from './rede.js';
import { Fita } from './wled.js';

/** Cadastro de luz pela página, com o programa ligado: cada mudança vai para o arquivo e para o palco na hora. */

const CorTeste = z.enum(['#FFFFFF', '#FF0000', '#00FF00', '#0000FF']);
const Dados = z.object({
  nome: z.string().trim().min(1).max(60), ip: z.string(), universo: z.number().int(), canal: z.number().int(),
  aparelho: z.union([
    z.object({ modelo: z.string(), modo: z.string() }),
    z.object({ canais: z.string().max(4000), tipo: z.enum(TIPOS), trechos: z.number().int().min(1).max(170).default(1) }),
  ]),
});
export const ComandoCadastro = z.discriminatedUnion('acao', [
  z.object({ acao: z.literal('acrescentar'), luz: Dados, quantos: z.number().int().min(1).max(64) }),
  z.object({ acao: z.literal('mudar'), id: z.string(), luz: Dados }),
  z.object({ acao: z.literal('tirar'), id: z.string() }),
  z.object({ acao: z.literal('testar'), id: z.string(), cor: CorTeste }),
  z.object({ acao: z.literal('terminar') }),
  z.object({ acao: z.literal('procurar') }),
  z.object({ acao: z.literal('controlador'), endereco: z.string().min(1).max(100) }),
  z.object({ acao: z.literal('fita'), endereco: z.string().min(1).max(100) }),
]);
export type ComandoCadastro = z.infer<typeof ComandoCadastro>;
type Dados = z.infer<typeof Dados>;

/** "192.168.0.50" vira "http://192.168.0.50". */
export function enderecoDaFita(texto: string): string {
  const inteiro = /^https?:\/\//.test(texto) ? texto : `http://${texto}`;
  if (!URL.canParse(inteiro)) throw new Error(`${texto} não é um endereço.`);
  return new URL(inteiro).origin;
}

export async function conferirFita(endereco: string): Promise<number> {
  return new Fita(endereco, 4000).conferir().catch(() => { throw new Error(`Não achei um WLED em ${endereco}. Confira o IP e se o computador está na mesma rede.`); });
}

/** Cadastrar o mesmo controlador de novo atualiza: vale a lista que ele contou agora. */
export function juntarControlador(antes: Refletor[], novos: Refletor[]): Refletor[] {
  const outros = antes.filter((r) => r.controlador !== novos[0]!.controlador);
  const batida = outros.find((o) => novos.some((r) => seBatem(o, r)));
  if (batida) throw new Error(`${batida.nome ?? 'Um refletor'} já usa esses canais em ${batida.ip}. Tire essa luz antes.`);
  return [...outros, ...novos];
}

/** O que cada canal faz, em palavras, para conferir com o manual. */
export const explicarCanais = (canais: string) => lerCanais(canais).map((c) => {
  if (c.letra === '-') return 'em zero';
  if (c.letra !== 'fixo') return LETRAS[c.letra as keyof typeof LETRAS];
  const uso = c.uso && FIXOS[c.uso as keyof typeof FIXOS];
  return uso ? `${uso} (${c.de})` : `fixo em ${c.de}`;
});

function montar({ nome, ip, universo, canal, aparelho }: Dados): Refletor {
  const onde = { nome, ip: ip.trim(), universo, canal };
  let r: Refletor;
  if ('modelo' in aparelho) {
    const m = acharModelo(aparelho.modelo);
    const modo = m?.modos.find((x) => x.nome === aparelho.modo);
    if (!m || !modo) throw new Error('Escolha o modelo e o modo na lista.');
    r = { ...onde, tipo: m.tipo, canais: modo.canais, trechos: modo.trechos, disco: modo.disco === undefined ? undefined : m.discos?.[modo.disco], modelo: { id: m.id, modo: modo.nome } };
  } else r = { ...onde, ...aparelho };
  if (!isIPv4(r.ip)) throw new Error('Escreva o endereço IP do conversor, como 192.168.0.60.');
  const erro = erroNoRefletor(r);
  if (erro) throw new Error(erro);
  return r;
}

const chave = (u: { ip: string; universo: number }) => `${u.ip}/${u.universo}`;

export class Cadastro {
  fitas: Fita[] = [];
  mesas: Universo[] = [];
  private refletores: Refletor[] = [];
  private achados: Conversor[] | null = null;
  /** Um pedido por vez: dois celulares cadastrando juntos não apagam um o trabalho do outro. */
  private fila: Promise<unknown> = Promise.resolve();

  constructor(private readonly motor: Motor, private readonly palco: Palco, private readonly pasta = PASTA, private readonly porta?: number) {}

  async abrir() {
    const { fitas, refletores } = await lerConfig(this.pasta);
    this.usar(fitas, refletores);
  }

  estado() {
    return {
      luzes: this.refletores.map((r) => {
        const m = r.modelo && acharModelo(r.modelo.id);
        return {
          id: idDe(r), nome: r.nome ?? `Refletor do canal ${r.canal}`, tipo: r.tipo ?? (r.trechos ? 'fita' : 'par'), ip: r.ip, universo: r.universo, canal: r.canal,
          tamanho: tamanhoDe(r), canais: r.canais, trechos: r.trechos ?? 1, explicado: explicarCanais(r.canais),
          modelo: m ? { ...r.modelo!, nome: `${m.marca} ${m.nome}` } : null, controlador: r.controlador ?? null,
        };
      }),
      fitas: this.fitas.map((f) => ({ id: f.endereco, nome: `Fita ${f.endereco.replace(/^https?:\/\//, '')}`, ligada: f.ligada })),
      achados: this.achados,
    };
  }

  /** Devolve o que está errado no pedido, ou null. */
  comandar(c: ComandoCadastro): Promise<string | null> {
    const vez = this.fila.then(() => this.fazer(c)).then(() => null, (e: Error) => e.message);
    this.fila = vez;
    return vez;
  }

  private async fazer(c: ComandoCadastro): Promise<void> {
    if (c.acao === 'terminar') return this.motor.refazer();
    if (c.acao === 'procurar') { this.achados = await procurar(); return; }
    if (c.acao === 'testar') {
      const l = luzesDe(this.fitas, this.mesas).find((x) => x.id === c.id);
      if (!l) throw new Error('Essa luz não está mais no cadastro.');
      return this.motor.identificar(l.aparelho, l.de, c.cor, l.de + l.trechos - 1);
    }
    if (c.acao === 'fita') {
      const endereco = enderecoDaFita(c.endereco);
      await conferirFita(endereco);
      return this.gravar([...new Set([...this.fitas.map((f) => f.endereco), endereco])], this.refletores);
    }
    if (c.acao === 'controlador') return this.gravar(null, juntarControlador(this.refletores, (await lerControlador(c.endereco.trim())).refletores));
    if (c.acao === 'acrescentar') {
      const lista = [...this.refletores];
      const base = montar(c.luz);
      for (let i = 0; i < c.quantos; i += 1) {
        const r = { ...base, nome: c.quantos > 1 ? `${base.nome} ${i + 1}` : base.nome!, canal: base.canal + i * tamanhoDe(base) };
        const erro = erroNoRefletor(r);
        if (erro) throw new Error(i ? `Só cabem ${i} a partir do canal ${base.canal}. Cadastre o resto em outro universo.` : erro);
        this.conferirLugar(r, lista);
        lista.push(r);
      }
      return this.gravar(null, lista);
    }
    const fita = c.acao === 'tirar' && this.fitas.find((f) => f.endereco === c.id);
    if (fita) return this.gravar(this.fitas.filter((f) => f !== fita).map((f) => f.endereco), this.refletores, { [`fita ${fita.endereco.replace(/^https?:\/\//, '')}`]: null });
    const alvo = this.refletores.find((r) => idDe(r) === c.id);
    if (!alvo) throw new Error('Essa luz não está mais no cadastro.');
    if (c.acao === 'tirar') {
      // O controlador conta as luzes dele juntas, e tirar uma só voltaria atrás na próxima leitura.
      const saem = alvo.controlador ? this.refletores.filter((r) => r.controlador === alvo.controlador) : [alvo];
      return this.gravar(null, this.refletores.filter((r) => !saem.includes(r)), Object.fromEntries(saem.map((r) => [idDe(r), null])));
    }
    if (alvo.controlador) throw new Error('Quem descreve essa luz é o controlador. Mude nele e cadastre de novo.');
    const novo = montar(c.luz);
    this.conferirLugar(novo, this.refletores.filter((r) => r !== alvo));
    return this.gravar(null, this.refletores.map((r) => (r === alvo ? novo : r)), { [idDe(alvo)]: idDe(novo) });
  }

  private conferirLugar(r: Refletor, outros: Refletor[]) {
    const dono = outros.find((o) => seBatem(o, r));
    if (dono) throw new Error(`Os canais ${r.canal} a ${r.canal + tamanhoDe(r) - 1} batem com ${dono.nome ?? 'outra luz'}, que usa do ${dono.canal} ao ${dono.canal + tamanhoDe(dono) - 1}.`);
  }

  private async gravar(fitas: string[] | null, refletores: Refletor[], mudou: Record<string, string | null> = {}) {
    const lista = fitas ?? this.fitas.map((f) => f.endereco);
    // Lê de novo: o resto do arquivo pode ter mudado pelo terminal.
    await gravarConfig({ ...(await lerConfig(this.pasta)), fitas: lista, refletores }, this.pasta);
    this.usar(lista, refletores, mudou);
    if (Object.keys(mudou).length) await this.palco.guardar();
  }

  /** Só refaz o que mudou: mexer numa luz não apaga as dos outros universos nem solta os movings deles. */
  private usar(fitas: string[], refletores: Refletor[], mudou: Record<string, string | null> = {}) {
    this.fitas = fitas.map((e) => this.fitas.find((f) => f.endereco === e) ?? new Fita(e));
    const velhas = new Map(this.mesas.map((m) => [chave(m), m]));
    this.mesas = [...Map.groupBy(refletores, chave)].map(([k, grupo]) => {
      const velha = velhas.get(k);
      if (velha && JSON.stringify(velha.refletores) === JSON.stringify(grupo)) { velhas.delete(k); return velha; }
      return universos(grupo, this.porta)[0]!;
    });
    this.refletores = refletores;
    this.palco.trocar(luzesDe(this.fitas, this.mesas), mudou);
    this.motor.trocar([...this.fitas, ...this.mesas]);
    const emUso = new Set(this.mesas.map(chave));
    // Universo que continua em outro objeto não se apaga: o novo já está mandando a luz dele.
    for (const [k, m] of velhas) if (emUso.has(k)) m.fechar(); else m.apagarEFechar();
  }
}
