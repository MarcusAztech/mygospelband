import { z } from 'zod';

/** Planos de quem toca junto: a igreja ou o grupo assina. */
export const IdPlanoIgreja = z.enum(['grupo', 'essencial', 'plus', 'premium', 'enterprise']);
export type IdPlanoIgreja = z.infer<typeof IdPlanoIgreja>;
export const IdPlano = z.enum(['individual', ...IdPlanoIgreja.options]);
export type IdPlano = z.infer<typeof IdPlano>;

/** Plano cobrado por mês. Limite nulo = sem limite. */
export const Plano = z.object({
  id: IdPlano,
  nome: z.string(),
  /** Preço por mês, em centavos. */
  centavos: z.number().int(),
  maxPessoas: z.number().int().nullable(),
  maxMinisterios: z.number().int().nullable(),
  /** Só dá para assinar o que já está pronto: os outros aparecem como "em breve". */
  aberto: z.boolean(),
});
export type Plano = z.infer<typeof Plano>;

/**
 * Preços e limites decididos em 20/12/2026. Mudar o preço aqui vale para quem assinar depois;
 * quem já assina continua no preço antigo até trocar de plano.
 */
export const PLANOS: readonly (Plano & { id: IdPlanoIgreja })[] = [
  { id: 'grupo', nome: 'Grupo', centavos: 80_00, maxPessoas: 8, maxMinisterios: 1, aberto: true },
  { id: 'essencial', nome: 'Igreja Essencial', centavos: 150_00, maxPessoas: 20, maxMinisterios: 1, aberto: true },
  { id: 'plus', nome: 'Igreja Plus', centavos: 300_00, maxPessoas: 50, maxMinisterios: 3, aberto: false },
  { id: 'premium', nome: 'Igreja Premium', centavos: 600_00, maxPessoas: 150, maxMinisterios: null, aberto: false },
  { id: 'enterprise', nome: 'Igreja Enterprise', centavos: 1_050_00, maxPessoas: null, maxMinisterios: null, aberto: false },
];

/** Para o músico que estuda por conta própria. Quem está numa igreja que assina não precisa dele. */
export const PLANO_INDIVIDUAL: Plano = { id: 'individual', nome: 'Individual', centavos: 20_00, maxPessoas: 1, maxMinisterios: null, aberto: true };

export const buscarPlano = (id: string): Plano | undefined => [PLANO_INDIVIDUAL, ...PLANOS].find((p) => p.id === id);

/** "R$ 1.050" ou "R$ 80,50". */
export function reais(centavos: number): string {
  const inteiro = String(Math.trunc(centavos / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  const resto = centavos % 100;
  return `R$ ${inteiro}${resto ? `,${String(resto).padStart(2, '0')}` : ''}`;
}

export const UsoDaIgreja = z.object({ pessoas: z.number().int(), ministerios: z.number().int() });
export type UsoDaIgreja = z.infer<typeof UsoDaIgreja>;

/** O que a igreja já tem além do plano, em uma frase; nulo quando cabe. */
export function passaDoPlano(plano: Plano, uso: UsoDaIgreja): string | null {
  const partes: string[] = [];
  if (plano.maxPessoas !== null && uso.pessoas > plano.maxPessoas) partes.push(`${uso.pessoas} pessoas (o plano vai até ${plano.maxPessoas})`);
  if (plano.maxMinisterios !== null && uso.ministerios > plano.maxMinisterios) partes.push(`${uso.ministerios} ministérios (o plano vai até ${plano.maxMinisterios})`);
  return partes.length ? `A igreja tem ${partes.join(' e ')}.` : null;
}

/** "Até 20 pessoas · 1 ministério". */
export function limitesDoPlano(p: Plano): string {
  if (p.maxPessoas === 1) return '1 pessoa';
  const pessoas = p.maxPessoas === null ? 'Pessoas sem limite' : `Até ${p.maxPessoas} pessoas`;
  const ministerios = p.maxMinisterios === null ? 'ministérios sem limite' : p.maxMinisterios === 1 ? '1 ministério' : `até ${p.maxMinisterios} ministérios`;
  return `${pessoas} · ${ministerios}`;
}

export const SituacaoAssinatura = z.enum(['processando', 'ativa', 'atrasada', 'encerrada']);
export type SituacaoAssinatura = z.infer<typeof SituacaoAssinatura>;

export const Assinatura = z.object({
  plano: IdPlano,
  /** O que a igreja paga por mês (pode ser diferente do preço de hoje). */
  centavos: z.number().int(),
  situacao: SituacaoAssinatura,
  proximaCobranca: z.string().nullable(),
  /** Cancelada, mas vale até a data de `proximaCobranca`. */
  cancelaNoFim: z.boolean(),
});
export type Assinatura = z.infer<typeof Assinatura>;

export const PlanoDaIgreja = z.object({
  /** Falso = este servidor não cobra: nada para assinar. */
  ligada: z.boolean(),
  /** Modo de teste do Stripe: só cartões de teste, nenhum valor é cobrado. */
  teste: z.boolean(),
  planos: z.array(Plano.extend({ id: IdPlanoIgreja })),
  uso: UsoDaIgreja,
  assinatura: Assinatura.nullable(),
});
export type PlanoDaIgreja = z.infer<typeof PlanoDaIgreja>;

export const MeuPlano = z.object({
  /** Falso = este servidor não cobra: nada para assinar. */
  ligada: z.boolean(),
  teste: z.boolean(),
  plano: Plano,
  /** Uma igreja da pessoa que assina um plano: ela já usa tudo, sem assinatura própria. */
  igrejaQueCobre: z.string().nullable(),
  assinatura: Assinatura.nullable(),
});
export type MeuPlano = z.infer<typeof MeuPlano>;

export const AssinarPlano = z.object({ plano: IdPlanoIgreja });
export type AssinarPlano = z.infer<typeof AssinarPlano>;

/** `gerenciar` abre a página do Stripe com faturas, troca de plano e forma de pagamento; `cancelar` vai direto ao cancelamento. */
export const AbrirPortal = z.object({ acao: z.enum(['gerenciar', 'cancelar']).default('gerenciar') });
export type AbrirPortal = z.infer<typeof AbrirPortal>;

export const PaginaDePagamento = z.object({ url: z.url() });
export type PaginaDePagamento = z.infer<typeof PaginaDePagamento>;
