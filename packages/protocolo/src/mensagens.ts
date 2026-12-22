import { z } from 'zod';

export const VERSAO = 1;
/** Sem sinal de vida do app por este tempo, o módulo apaga as luzes de aula. */
export const SILENCIO_MS = 2000;
export const VIDA_MS = 500;
/** Pulsos do relógio por tempo (semínima). */
export const PULSOS_POR_TEMPO = 24;

export type Origem =
  | { instrumento: 'teclado' }
  | { instrumento: 'bateria' }
  /** 1 é a corda mais aguda. */
  | { instrumento: 'corda'; corda: number };

export const ALVOS = ['mao-direita', 'mao-esquerda', 'caixinha'] as const;
export type Alvo = (typeof ALVOS)[number];

const nota = z.number().int().min(0).max(127);
const forca = z.number().int().min(1).max(127);
const corda = z.number().int().min(1).max(6);

/** Tempo e duração em semínimas, contados do início da música. */
export const EventoRoteiro = z.object({ tempo: z.number().min(0), alvo: z.enum(ALVOS), nota, forca, duracao: z.number().positive() });
export type EventoRoteiro = z.infer<typeof EventoRoteiro>;

export const COMANDOS = {
  ola: z.object({ papel: z.enum(['app', 'modulo']), versao: z.number().int(), serie: z.string().optional(), firmware: z.string().optional() }),
  placas: z.object({ placas: z.array(z.object({ id: z.number().int(), tipo: z.enum(['captador', 'caixinha', 'fita', 'midi']), nome: z.string() })) }),
  estado: z.object({ placa: z.number().int(), ok: z.boolean(), erro: z.string().optional() }),
  vida: z.object({}),
  /** O app manda `pedido` com a hora dele; o módulo devolve junto a hora em que recebeu. Tudo em ms. */
  relogio: z.object({ pedido: z.number(), modulo: z.number().optional() }),
  'calibrar-tecla': z.object({ nota, led: z.number().int().min(0) }),
  'calibrar-batida': z.object({ nota, sensibilidade: z.number().min(0).max(1), limite: z.number().min(0).max(1) }),
  'calibrar-corda': z.object({ corda, afinacao: nota, volume: z.number().min(0).max(1) }),
  andamento: z.object({ bpm: z.number().min(20).max(300), tempos: z.number().int().min(1).max(12), clique: z.number().min(0).max(1), tocar: z.boolean() }),
  /** Luzes da música inteira, mandadas antes. Músicas longas vão em partes, na ordem, a partir de 1. */
  roteiro: z.object({ parte: z.number().int().min(1), partes: z.number().int().min(1), eventos: z.array(EventoRoteiro) }),
} as const;
export type NomeComando = keyof typeof COMANDOS;
export type Comando = { [N in NomeComando]: { tipo: 'comando'; nome: N; dados: z.infer<(typeof COMANDOS)[N]> } }[NomeComando];

export type Mensagem =
  | { tipo: 'toca'; origem: Origem; nota: number; forca: number }
  | { tipo: 'solta'; origem: Origem; nota: number }
  | { tipo: 'bend'; corda: number; semitons: number }
  | { tipo: 'relogio'; acao: 'pulso' | 'inicio' | 'continua' | 'parada' }
  | { tipo: 'posicao'; semicolcheias: number }
  | { tipo: 'acende'; alvo: Alvo; nota: number; forca: number }
  | { tipo: 'apaga'; alvo: Alvo; nota: number }
  | { tipo: 'apaga-tudo'; alvo: Alvo }
  | Comando;

const EVENTOS_POR_PARTE = 40;

/** Divide as luzes de uma música em comandos pequenos. Sem luz nenhuma, manda um roteiro vazio, que limpa o anterior. */
export function dividirRoteiro(eventos: EventoRoteiro[]): Comando[] {
  const partes = Math.max(1, Math.ceil(eventos.length / EVENTOS_POR_PARTE));
  return Array.from({ length: partes }, (_, i) => ({
    tipo: 'comando', nome: 'roteiro',
    dados: { parte: i + 1, partes, eventos: eventos.slice(i * EVENTOS_POR_PARTE, (i + 1) * EVENTOS_POR_PARTE) },
  }));
}
