import { z } from 'zod';
import { descreverDiaFixo } from './dias-fixos.js';

const ddmm = (d: Date | string) => {
  const b = new Date(new Date(d).getTime() - 3 * 3600_000);
  return `${String(b.getUTCDate()).padStart(2, '0')}/${String(b.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** "Todo domingo, de manhã" para dia fixo; "24/12 a 02/01" (ou "24/12") para período. Horário de Brasília. */
export function descreverIndisponibilidade(i: { inicio: Date | string; fim: Date | string; recorrencia: string | null }): string {
  if (i.recorrencia) return descreverDiaFixo({ ...i, recorrencia: i.recorrencia });
  const a = ddmm(i.inicio); const b = ddmm(i.fim);
  return a === b ? a : `${a} a ${b}`;
}

/** Quanto a pessoa aparece quando é escalada: veio / (veio + faltou), em %, ou null sem chamada feita. */
export function taxaDePresenca(h: { veio: number; faltou: number }): number | null {
  const total = h.veio + h.faltou;
  return total ? Math.round((h.veio / total) * 100) : null;
}

const ProximaEscala = z.object({
  cultoId: z.uuid(),
  data: z.iso.datetime({ offset: true }),
  tipo: z.enum(['culto', 'ensaio', 'evento']),
  titulo: z.string().nullable(),
  funcoes: z.array(z.string()),
  confirmacao: z.enum(['pendente', 'confirmado', 'recusado']),
});

/** Ficha de uma pessoa para a liderança: próximas escalas, dias em que não pode e o histórico. */
export const FichaMembro = z.object({
  membroId: z.uuid(),
  proximas: z.array(ProximaEscala),
  /** Marcações que ainda valem (dias fixos e períodos que não acabaram), já em frase. */
  naoPode: z.array(z.string()),
  /** "Vamos juntos" nos dois sentidos: quem a pessoa marcou e quem marcou a pessoa (família, carona). */
  vaiJuntoCom: z.array(z.object({ membroId: z.uuid(), nome: z.string() })),
  /** Escala fixa da pessoa, já em frase: "Teclado · Louvor: todo 1º domingo do mês". */
  lugaresFixos: z.array(z.string()).default([]),
  /** Ministérios de que a pessoa participa, já em frase: "Louvor (Voz, Violão) · há 1 ano e 2 meses". */
  ministerios: z.array(z.string()).default([]),
  /** Quantos "obrigado" a pessoa recebeu nos últimos 60 dias (nos ministérios que quem pede vê). */
  obrigadosRecebidos: z.number().int().default(0),
});
export type FichaMembro = z.infer<typeof FichaMembro>;

/** Nota da liderança sobre uma pessoa. A própria pessoa não vê as notas sobre ela. */
export const NotaMembro = z.object({
  id: z.uuid(), texto: z.string(), autor: z.string().nullable(), minha: z.boolean(), criadoEm: z.string(),
});
export type NotaMembro = z.infer<typeof NotaMembro>;
export const ListaNotasMembro = z.object({ itens: z.array(NotaMembro) });
export type ListaNotasMembro = z.infer<typeof ListaNotasMembro>;
export const CriarNotaMembro = z.object({ texto: z.string().trim().min(1).max(1000) });
export type CriarNotaMembro = z.infer<typeof CriarNotaMembro>;
