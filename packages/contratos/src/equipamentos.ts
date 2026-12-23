import { z } from 'zod';

export const EstadoEquipamento = z.enum(['ok', 'defeito', 'conserto', 'emprestado']);
export type EstadoEquipamento = z.infer<typeof EstadoEquipamento>;

/** Equipamento do ministério (microfone, cabo, pedestal…). */
export const Equipamento = z.object({
  id: z.uuid(),
  ministerioId: z.uuid(),
  nome: z.string(),
  quantidade: z.number().int(),
  estado: EstadoEquipamento,
  /** O que aconteceu (defeito/conserto) ou com quem está (emprestado). */
  nota: z.string().nullable(),
  /** Emprestado: dia (AAAA-MM-DD) combinado para voltar, se houver. */
  devolverAte: z.string().nullable(),
  /** Revisão periódica: de quantos em quantos meses (nulo = não tem). */
  revisarCadaMeses: z.number().int().nullable(),
  /** Última revisão (AAAA-MM-DD). */
  revisadoEm: z.string().nullable(),
  /** Próxima revisão (AAAA-MM-DD), ou nulo se não tem revisão. */
  revisarEm: z.string().nullable(),
  /** Quem mexeu por último e quando. */
  alteradoPor: z.string().nullable(),
  alteradoEm: z.string(),
});
export type Equipamento = z.infer<typeof Equipamento>;

export const ListaEquipamentos = z.object({
  lideranca: z.boolean(),
  /** Quantos não estão ok (defeito ou conserto). */
  comProblema: z.number().int(),
  /** Quantos emprestados já deviam ter voltado. */
  atrasados: z.number().int(),
  /** Quantos estão com a revisão vencida. */
  revisaoVencida: z.number().int(),
  itens: z.array(Equipamento),
});
export type ListaEquipamentos = z.infer<typeof ListaEquipamentos>;

const Nome = z.string().trim().min(2).max(80);
const Nota = z.string().trim().max(200).nullable();

export const CadastrarEquipamento = z.object({
  nome: Nome,
  quantidade: z.number().int().min(1).max(999).default(1),
});
export type CadastrarEquipamento = z.infer<typeof CadastrarEquipamento>;

/** A liderança muda o que vier. Voltar para "ok" limpa a nota se ela não vier. */
export const MudarEquipamento = z.object({
  nome: Nome.optional(),
  quantidade: z.number().int().min(1).max(999).optional(),
  estado: EstadoEquipamento.optional(),
  nota: Nota.optional(),
  /** Só vale com "emprestado"; em outro estado fica vazio. */
  devolverAte: z.iso.date().nullable().optional(),
  /** Revisar de quantos em quantos meses (1 a 24); nulo desliga. Ligar sem revisão anterior começa a contar de hoje. */
  revisarCadaMeses: z.number().int().min(1).max(24).nullable().optional(),
});
export type MudarEquipamento = z.infer<typeof MudarEquipamento>;

/** Qualquer pessoa do ministério avisa que algo quebrou. */
export const AvisarDefeito = z.object({ nota: z.string().trim().min(3).max(200) });
export type AvisarDefeito = z.infer<typeof AvisarDefeito>;

/** Dia (AAAA-MM-DD) da próxima revisão: a última mais N meses (no fim do mês quando o dia não existe). */
export function proximaRevisao(revisadoEm: string | null, cadaMeses: number | null): string | null {
  if (!revisadoEm || !cadaMeses) return null;
  const [a, m, d] = revisadoEm.slice(0, 10).split('-').map(Number) as [number, number, number];
  const total = a * 12 + (m - 1) + cadaMeses;
  const ano = Math.floor(total / 12), mes = total % 12;
  const ultimo = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
  return `${ano}-${String(mes + 1).padStart(2, '0')}-${String(Math.min(d, ultimo)).padStart(2, '0')}`;
}

export const MAX_EQUIPAMENTOS_MINISTERIO = 100;

/** Na lista de ministérios: o que pede atenção em cada um (só o que quem pede pode ver). */
export const AtencaoDosMinisterios = z.object({
  itens: z.array(z.object({
    ministerioId: z.uuid(),
    /** Sugestões não lidas na caixinha (só para quem lidera o ministério). */
    sugestoesNaoLidas: z.number().int(),
    /** Equipamentos com defeito ou em conserto. */
    equipamentosComProblema: z.number().int(),
    /** Pedidos de compra esperando decisão (só para quem lidera o ministério). */
    comprasEsperando: z.number().int(),
  })),
});
export type AtencaoDosMinisterios = z.infer<typeof AtencaoDosMinisterios>;
