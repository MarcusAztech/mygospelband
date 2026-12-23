import { z } from 'zod';

export const EstadoCompra = z.enum(['pedido', 'aprovado', 'comprado', 'recusado']);
export type EstadoCompra = z.infer<typeof EstadoCompra>;

/** Item da lista de compras do ministério (cordas, pilhas, cabos…). */
export const CompraMinisterio = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  item: z.string(),
  quantidade: z.number().int(),
  /** Valor estimado (total), em centavos. */
  valorCentavos: z.number().int().nullable(),
  motivo: z.string().nullable(),
  estado: EstadoCompra,
  /** Primeiro nome de quem pediu (nulo se a conta foi apagada). */
  pedidoPor: z.string().nullable(),
  /** Se foi a própria pessoa que pediu (pode apagar enquanto ninguém decidiu). */
  meu: z.boolean(),
  /** Primeiro nome de quem aprovou, recusou ou comprou. */
  decididoPor: z.string().nullable(),
  /** Dia (AAAA-MM-DD) em que foi comprado. */
  compradoEm: z.string().nullable(),
  criadoEm: z.string(),
});
export type CompraMinisterio = z.infer<typeof CompraMinisterio>;

export const ListaComprasMinisterio = z.object({
  lideranca: z.boolean(),
  /** Pedidos esperando a liderança decidir. */
  esperando: z.number().int(),
  /** Soma estimada do que está aprovado e ainda não foi comprado, em centavos. */
  aprovadoCentavos: z.number().int(),
  /** Soma do que foi comprado neste mês, em centavos. */
  compradoNoMesCentavos: z.number().int(),
  /** Pedidos e aprovados primeiro; comprados e recusados dos últimos 90 dias depois. */
  itens: z.array(CompraMinisterio),
});
export type ListaComprasMinisterio = z.infer<typeof ListaComprasMinisterio>;

const Item = z.string().trim().min(2).max(80);
const Valor = z.number().int().min(0).max(100_000_000).nullable();
const Motivo = z.string().trim().max(200).nullable();

export const PedirCompra = z.object({
  item: Item,
  quantidade: z.number().int().min(1).max(999).default(1),
  valorCentavos: Valor.optional(),
  motivo: Motivo.optional(),
});
export type PedirCompra = z.infer<typeof PedirCompra>;

/** A liderança muda o que vier; mudar o estado registra quem decidiu, e "comprado" guarda o dia. */
export const MudarCompra = z.object({
  item: Item.optional(),
  quantidade: z.number().int().min(1).max(999).optional(),
  valorCentavos: Valor.optional(),
  motivo: Motivo.optional(),
  estado: EstadoCompra.optional(),
});
export type MudarCompra = z.infer<typeof MudarCompra>;

export const MAX_COMPRAS_ABERTAS = 50;

/** Lê "12,50", "12.5", "R$ 1.200,00" como centavos; nulo se vazio ou inválido. */
export function centavosDoTexto(texto: string): number | null {
  const t = texto.replace(/[R$\s]/g, '');
  if (!t) return null;
  const normal = t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t;
  if (!/^\d+(\.\d{1,2})?$/.test(normal)) return null;
  return Math.round(Number(normal) * 100);
}

/** Para o Hoje da liderança: ministérios que a pessoa lidera com pedidos de compra esperando. */
export const ComprasEsperando = z.object({
  itens: z.array(z.object({
    ministerioId: z.uuid(), ministerio: z.string(), esperando: z.number().int(),
    /** Os primeiros itens pedidos (até 3). */
    primeiros: z.array(z.string()),
  })),
});
export type ComprasEsperando = z.infer<typeof ComprasEsperando>;
