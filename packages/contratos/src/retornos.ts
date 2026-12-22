import { z } from 'zod';

/** Nota do encontro: 1 = dá para melhorar, 2 = foi bem, 3 = foi demais. */
export const NotaEncontro = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type NotaEncontro = z.infer<typeof NotaEncontro>;
export const NOMES_NOTA: Record<NotaEncontro, string> = { 1: 'Dá para melhorar', 2: 'Foi bem', 3: 'Foi demais' };

/** Dias depois do encontro em que ainda dá para contar como foi. */
export const DIAS_PARA_CONTAR = 14;

export const DarRetorno = z.object({
  nota: NotaEncontro,
  funcionou: z.string().trim().max(500).nullish(),
  melhorar: z.string().trim().max(500).nullish(),
});
export type DarRetorno = z.infer<typeof DarRetorno>;

export const Retorno = z.object({
  nota: NotaEncontro,
  funcionou: z.string().nullable(),
  melhorar: z.string().nullable(),
  alteradoEm: z.string(),
});
export type Retorno = z.infer<typeof Retorno>;

/** O meu retorno de um encontro e se ainda posso dar/mudar. */
export const MeuRetorno = z.object({ podeContar: z.boolean(), motivo: z.string().nullable(), retorno: Retorno.nullable() });
export type MeuRetorno = z.infer<typeof MeuRetorno>;

export const RetornoDeAlguem = Retorno.extend({ pessoa: z.object({ id: z.uuid(), nome: z.string(), avatar: z.string().nullable() }) });
export const RetornosDoEncontro = z.object({
  itens: z.array(RetornoDeAlguem),
  resumo: z.object({ responderam: z.number().int(), naEscala: z.number().int(), media: z.number().nullable(), contagem: z.record(z.string(), z.number().int()) }),
});
export type RetornosDoEncontro = z.infer<typeof RetornosDoEncontro>;

/** Encontros recentes em que toquei e ainda não contei como foi. */
export const EncontroSemRetorno = z.object({ cultoId: z.uuid(), data: z.string(), titulo: z.string().nullable(), tipo: z.string() });
export const ListaSemRetorno = z.object({ itens: z.array(EncontroSemRetorno) });
export type ListaSemRetorno = z.infer<typeof ListaSemRetorno>;

/** Pode contar como foi? Só depois que o encontro começou e até DIAS_PARA_CONTAR dias. */
export function janelaDeRetorno(data: string | Date, agora = new Date()): 'cedo' | 'aberta' | 'fechada' {
  const t = new Date(data).getTime();
  if (agora.getTime() < t) return 'cedo';
  return agora.getTime() - t <= DIAS_PARA_CONTAR * 86_400_000 ? 'aberta' : 'fechada';
}

/** Resumo das notas: média com uma casa e contagem por nota. */
export function resumirNotas(notas: number[]): { media: number | null; contagem: Record<string, number> } {
  const contagem: Record<string, number> = { 1: 0, 2: 0, 3: 0 };
  for (const n of notas) contagem[n] = (contagem[n] ?? 0) + 1;
  const media = notas.length ? Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10 : null;
  return { media, contagem };
}

/** Um encontro no relatório "como foram os encontros". */
export const NotaDoEncontro = z.object({
  cultoId: z.uuid(), data: z.string(), tipo: z.string(), titulo: z.string().nullable(), ministerioId: z.uuid().nullable(),
  responderam: z.number().int(), naEscala: z.number().int(), media: z.number().nullable(), melhorar: z.array(z.string()),
});
export type NotaDoEncontro = z.infer<typeof NotaDoEncontro>;

export const RelatorioEncontros = z.object({
  geral: z.object({ media: z.number().nullable(), taxaResposta: z.number().nullable(), comNota: z.number().int(), semNota: z.number().int() }),
  porMes: z.array(z.object({ mes: z.string(), media: z.number().nullable(), encontros: z.number().int() })),
  encontros: z.array(NotaDoEncontro),
});
export type RelatorioEncontros = z.infer<typeof RelatorioEncontros>;

const umaCasa = (n: number) => Math.round(n * 10) / 10;

/**
 * Junta os encontros do período: média geral (cada encontro pesa pelo número de respostas), quantos da escala
 * responderam e a média de cada mês (fuso de Brasília). Mais recentes primeiro na lista.
 */
export function montarRelatorioEncontros(itens: NotaDoEncontro[], fuso = 'America/Sao_Paulo'): RelatorioEncontros {
  const comNota = itens.filter((i) => i.responderam > 0 && i.media !== null);
  const respostas = comNota.reduce((a, i) => a + i.responderam, 0);
  const soma = comNota.reduce((a, i) => a + i.media! * i.responderam, 0);
  const naEscala = itens.reduce((a, i) => a + i.naEscala, 0);
  const mesDe = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit' }).format(new Date(iso));
  const meses = new Map<string, { soma: number; respostas: number; encontros: number }>();
  for (const i of itens) {
    const m = meses.get(mesDe(i.data)) ?? { soma: 0, respostas: 0, encontros: 0 };
    m.encontros++;
    if (i.media !== null && i.responderam > 0) { m.soma += i.media * i.responderam; m.respostas += i.responderam; }
    meses.set(mesDe(i.data), m);
  }
  return {
    geral: {
      media: respostas ? umaCasa(soma / respostas) : null,
      taxaResposta: naEscala ? Math.round((itens.reduce((a, i) => a + Math.min(i.responderam, i.naEscala), 0) / naEscala) * 100) / 100 : null,
      comNota: comNota.length, semNota: itens.length - comNota.length,
    },
    porMes: [...meses.entries()].sort(([a], [b]) => a.localeCompare(b))
      .map(([mes, m]) => ({ mes, media: m.respostas ? umaCasa(m.soma / m.respostas) : null, encontros: m.encontros })),
    encontros: [...itens].sort((a, b) => b.data.localeCompare(a.data)),
  };
}
