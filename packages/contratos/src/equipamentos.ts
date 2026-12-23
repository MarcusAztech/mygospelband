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
});
export type MudarEquipamento = z.infer<typeof MudarEquipamento>;

/** Qualquer pessoa do ministério avisa que algo quebrou. */
export const AvisarDefeito = z.object({ nota: z.string().trim().min(3).max(200) });
export type AvisarDefeito = z.infer<typeof AvisarDefeito>;

export const MAX_EQUIPAMENTOS_MINISTERIO = 100;

/** Na lista de ministérios: o que pede atenção em cada um (só o que quem pede pode ver). */
export const AtencaoDosMinisterios = z.object({
  itens: z.array(z.object({
    ministerioId: z.uuid(),
    /** Sugestões não lidas na caixinha (só para quem lidera o ministério). */
    sugestoesNaoLidas: z.number().int(),
    /** Equipamentos com defeito ou em conserto. */
    equipamentosComProblema: z.number().int(),
  })),
});
export type AtencaoDosMinisterios = z.infer<typeof AtencaoDosMinisterios>;
