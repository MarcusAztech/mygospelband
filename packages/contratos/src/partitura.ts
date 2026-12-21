import { z } from 'zod';
import { OrigemLetra } from './letra.js';

/**
 * Partitura que a igreja anexa à versão da música, em PDF ou foto. Vale a mesma regra da letra:
 * só a igreja vê, quem anexa diz de onde veio e o arquivo sai se quem tem o direito pedir.
 */

export const TipoPartitura = z.enum(['application/pdf', 'image/png', 'image/jpeg']);
export type TipoPartitura = z.infer<typeof TipoPartitura>;

export const TAMANHO_MAXIMO_PARTITURA = 5 * 1024 * 1024;
export const PARTITURAS_POR_VERSAO = 10;
/** Espaço de cada igreja, somando todas as partituras. */
export const ESPACO_PARTITURAS_IGREJA = 200 * 1024 * 1024;

export const AnexarPartitura = z.object({
  /** Como a banda reconhece: "Piano", "Sax alto", "Grade". */
  nome: z.string().trim().min(2).max(80),
  /** O arquivo em base64. O tipo (PDF, PNG ou JPG) é lido do próprio arquivo. */
  arquivo: z.string().min(1).max(Math.ceil(TAMANHO_MAXIMO_PARTITURA / 3) * 4),
  origem: OrigemLetra,
  detalheOrigem: z.string().trim().min(3).max(300),
  /** Quem anexa declara que a igreja pode usar esta partitura. */
  declaro: z.literal(true),
});
export type AnexarPartitura = z.infer<typeof AnexarPartitura>;

export const Partitura = z.object({
  id: z.uuid(),
  versaoId: z.uuid(),
  nome: z.string(),
  tipo: TipoPartitura,
  tamanho: z.number().int(),
  origem: OrigemLetra,
  detalheOrigem: z.string(),
  /** Retirada a pedido de quem tem o direito: o arquivo foi apagado e a versão não aceita outro. */
  retirada: z.object({ em: z.string(), motivo: z.string() }).nullable(),
});
export type Partitura = z.infer<typeof Partitura>;
export const ListaPartituras = z.object({ itens: z.array(Partitura) });
export type ListaPartituras = z.infer<typeof ListaPartituras>;
