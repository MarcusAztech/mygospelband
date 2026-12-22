import { z } from 'zod';

/** Uma tela do telão: o título da música, algumas linhas de letra ou o texto de um momento do culto. */
export const TelaTelao = z.object({
  /** Ordem da música no repertório. Zero = não é música (aviso, versículo). */
  musica: z.number().int(),
  titulo: z.string().max(200),
  parte: z.string().max(200).nullable(),
  linhas: z.array(z.string().max(1000)).min(1).max(8),
  abertura: z.boolean(),
  /** Lugar da tela no culto: separa o refrão repetido para quem acompanha a cifra. Conta só as telas de música. */
  indice: z.number().int().min(0).max(5000).optional(),
  /** Cor de fundo (#RRGGBB). Sem ela, preto. A letra é sempre branca. */
  fundo: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  maiusculas: z.boolean().optional(),
  /** Imagem da igreja atrás da letra. Quem projeta baixa o arquivo pelo id. */
  imagem: z.uuid().optional(),
});
export type TelaTelao = z.infer<typeof TelaTelao>;

/** Quem controla manda o que vai ao projetor. `tela` nula apaga; `ativo` falso devolve o projetor ao computador. */
export const ComandarTelao = z.object({ ativo: z.boolean(), tela: TelaTelao.nullable() });
export type ComandarTelao = z.infer<typeof ComandarTelao>;

/** `versao` muda a cada comando: o projetor manda a última que viu e espera a próxima. */
export const EstadoTelao = ComandarTelao.extend({ versao: z.string() });
export type EstadoTelao = z.infer<typeof EstadoTelao>;

export const TAMANHO_MAXIMO_IMAGEM_TELAO = 1.5 * 1024 * 1024;
export const IMAGENS_TELAO_POR_IGREJA = 12;

export const EnviarImagemTelao = z.object({
  nome: z.string().trim().min(2).max(80),
  /** PNG ou JPG em base64. O tipo é lido do próprio arquivo. */
  arquivo: z.base64().min(1).max(Math.ceil(TAMANHO_MAXIMO_IMAGEM_TELAO / 3) * 4),
  /** JPG pequeno em base64, para a lista não baixar as imagens inteiras. */
  miniatura: z.base64().min(1).max(20_000),
});
export type EnviarImagemTelao = z.infer<typeof EnviarImagemTelao>;

export const ImagemTelao = z.object({ id: z.uuid(), nome: z.string(), tamanho: z.number().int(), miniatura: z.string() });
export type ImagemTelao = z.infer<typeof ImagemTelao>;
export const ListaImagensTelao = z.object({ itens: z.array(ImagemTelao) });
export type ListaImagensTelao = z.infer<typeof ListaImagensTelao>;
