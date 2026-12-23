import { z } from 'zod';

/** Pedido de oração do ministério. Pode falar de saúde e fé: só quem é do ministério (ou só a liderança) vê. */
export const PedidoOracao = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  texto: z.string(),
  autor: z.object({ id: z.uuid(), nome: z.string() }),
  meu: z.boolean(),
  soLideranca: z.boolean(),
  respondidoEm: z.string().nullable(),
  criadoEm: z.string(),
  /** Quantas pessoas marcaram "Orei". */
  oraram: z.number().int(),
  eu: z.boolean(),
});
export type PedidoOracao = z.infer<typeof PedidoOracao>;

export const ListaPedidosOracao = z.object({
  /** Quem pediu é da liderança (vê os "só a liderança" e pode apagar qualquer um). */
  lideranca: z.boolean(),
  itens: z.array(PedidoOracao),
});
export type ListaPedidosOracao = z.infer<typeof ListaPedidosOracao>;

export const PedirOracao = z.object({
  texto: z.string().trim().min(3).max(500),
  soLideranca: z.boolean().default(false),
});
export type PedirOracao = z.infer<typeof PedirOracao>;

export const MarcarPedidoOracao = z.object({ respondido: z.boolean() });
export type MarcarPedidoOracao = z.infer<typeof MarcarPedidoOracao>;

export const Orei = z.object({ eu: z.boolean(), oraram: z.number().int() });
export type Orei = z.infer<typeof Orei>;

/** Pedidos com mais de tantos dias saem da lista (quem pediu pode pedir de novo). */
export const DIAS_PEDIDO_ORACAO = 30;

/** Para o Hoje: pedidos recentes (3 dias) dos meus ministérios que ainda esperam e em que não marquei "Orei". */
export const OracoesParaMim = z.object({
  itens: z.array(PedidoOracao.extend({ ministerio: z.string() })),
});
export type OracoesParaMim = z.infer<typeof OracoesParaMim>;
