/**
 * Aniversário de quem quis contar: só dia e mês ("03-12" = 12 de março), nunca o ano.
 * A pessoa marca no perfil; a igreja vê quem faz aniversário nos próximos dias.
 */
import { z } from 'zod';
import { nomeDoMes } from './dias-fixos.js';

const FUSO_MS = 3 * 60 * 60 * 1000;
const DIAS_NO_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const DIA_MS = 24 * 60 * 60 * 1000;

export function aniversarioValido(mmdd: string): boolean {
  const m = /^(\d{2})-(\d{2})$/.exec(mmdd);
  if (!m) return false;
  const mes = Number(m[1]);
  const dia = Number(m[2]);
  return mes >= 1 && mes <= 12 && dia >= 1 && dia <= DIAS_NO_MES[mes - 1]!;
}

export const Aniversario = z.string().refine(aniversarioValido, 'Use MM-DD, ex.: 03-12 para 12 de março');

const bissexto = (ano: number) => (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;

/** Dias até o próximo aniversário, contando no dia de Brasília: 0 = hoje. Quem nasceu em 29/02 comemora em 28/02 nos anos comuns. */
export function diasAteAniversario(mmdd: string, agora: Date): number {
  const l = new Date(agora.getTime() - FUSO_MS);
  const hoje = Date.UTC(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate());
  const mes = Number(mmdd.slice(0, 2)) - 1;
  const dia = Number(mmdd.slice(3, 5));
  const no = (ano: number) => Date.UTC(ano, mes, mes === 1 && dia === 29 && !bissexto(ano) ? 28 : dia);
  let alvo = no(l.getUTCFullYear());
  if (alvo < hoje) alvo = no(l.getUTCFullYear() + 1);
  return Math.round((alvo - hoje) / DIA_MS);
}

/** "12 de março". */
export function descreverAniversario(mmdd: string): string {
  return `${Number(mmdd.slice(3, 5))} de ${nomeDoMes(`2000-${mmdd.slice(0, 2)}`)}`;
}

/** "Hoje", "Amanhã" ou "em 5 dias". */
export function quandoFazAniversario(emDias: number): string {
  if (emDias === 0) return 'Hoje';
  if (emDias === 1) return 'Amanhã';
  return `Em ${emDias} dias`;
}

export const DefinirAniversario = z.object({ aniversario: Aniversario.nullable() });
export type DefinirAniversario = z.infer<typeof DefinirAniversario>;

export const Aniversariante = z.object({
  usuarioId: z.uuid(),
  nome: z.string(),
  avatar: z.string().nullable(),
  aniversario: z.string(),
  emDias: z.number().int(),
});
export type Aniversariante = z.infer<typeof Aniversariante>;

export const ListaAniversariantes = z.object({ dias: z.number().int(), itens: z.array(Aniversariante) });
export type ListaAniversariantes = z.infer<typeof ListaAniversariantes>;

/** Para o resumo da semana: "Ana faz aniversário hoje", "Bia, amanhã", "Caio, em 3 dias (12 de março)". */
export function aniversariosDaSemana(lista: { nome: string; aniversario: string; emDias: number }[], dias = 7): string[] {
  return lista.filter((a) => a.emDias <= dias).map((a) => {
    const nome = a.nome.split(' ')[0] ?? a.nome;
    if (a.emDias === 0) return `${nome} faz aniversário hoje`;
    if (a.emDias === 1) return `${nome} faz aniversário amanhã`;
    return `${nome} faz aniversário em ${a.emDias} dias (${descreverAniversario(a.aniversario)})`;
  });
}
