import type { MesDePratica } from '@mgb/contratos';
import { and, eq, gte, lt, min, sql } from 'drizzle-orm';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** O mês `n` meses depois (ou antes) de AAAA-MM. */
const somarMeses = (mes: string, n: number): string => {
  const [ano, m] = mes.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(ano, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const somar = (linhas: { minutos: number }[]) => linhas.reduce((s, l) => s + l.minutos, 0);

/** Dias, minutos e o que foi treinado no mês. O mês em curso se compara com o anterior até o mesmo dia, para a conta ser justa. */
export async function mesDePratica(banco: Banco, usuarioId: string, mes: string, hoje: string): Promise<MesDePratica> {
  const anterior = somarMeses(mes, -1);
  const [linhas, [primeira]] = await comContexto(banco, { usuarioId }, async (tx) => [
    await tx.select({
      dia: praticas.dia, minutos: sql<number>`sum(${praticas.minutos})::int`,
      // Treino de música não tem aula; treino rápido é gravado com o instrumento "outro".
      tipo: sql<keyof MesDePratica['minutos']>`case when ${praticas.aulaId} is null then 'musicas' when ${praticas.instrumento} = 'outro' then 'rapidos' else 'aulas' end`.as('tipo'),
    }).from(praticas)
      .where(and(eq(praticas.usuarioId, usuarioId), gte(praticas.dia, `${anterior}-01`), lt(praticas.dia, `${somarMeses(mes, 1)}-01`)))
      .groupBy(praticas.dia, sql`tipo`).orderBy(praticas.dia),
    await tx.select({ dia: min(praticas.dia) }).from(praticas).where(eq(praticas.usuarioId, usuarioId)),
  ] as const);
  const doMes = linhas.filter((l) => l.dia.startsWith(mes));
  const ate = hoje.startsWith(mes) ? hoje.slice(8) : '31';
  const antes = linhas.filter((l) => l.dia.startsWith(anterior) && l.dia.slice(8) <= ate);
  const dias = (de: typeof linhas) => [...new Set(de.map((l) => l.dia))];
  const doTipo = (tipo: keyof MesDePratica['minutos']) => somar(doMes.filter((l) => l.tipo === tipo));
  return {
    mes, dias: dias(doMes).map((dia) => ({ dia, minutos: somar(doMes.filter((l) => l.dia === dia)) })),
    minutos: { aulas: doTipo('aulas'), musicas: doTipo('musicas'), rapidos: doTipo('rapidos') },
    antes: { dias: dias(antes).length, minutos: somar(antes) }, primeiroMes: primeira?.dia?.slice(0, 7) ?? null,
  };
}
