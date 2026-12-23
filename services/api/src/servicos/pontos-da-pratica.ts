import { InstrumentoEnsino, type PontosDaPratica } from '@mgb/contratos';
import { and, eq, gte, inArray } from 'drizzle-orm';
import { somarDias } from '../conteudo/dia.js';
import { DIAS_DOS_PONTOS, resumirPontos } from '../conteudo/pontos-da-pratica.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { praticas } from '../db/esquema/index.js';

/** Como a própria pessoa anda no tempo, nas notas, nos acordes e no canto, pelos exercícios de aulas e músicas. */
export async function pontosDaPratica(banco: Banco, usuarioId: string, hoje: string): Promise<PontosDaPratica> {
  const linhas = await comContexto(banco, { usuarioId }, (tx) => tx
    .select({ dia: praticas.dia, instrumento: praticas.instrumento, avaliacoes: praticas.avaliacoes }).from(praticas)
    // Treino rápido é gravado com o instrumento "outro" e não tem exercícios.
    .where(and(eq(praticas.usuarioId, usuarioId), gte(praticas.dia, somarDias(hoje, 1 - 2 * DIAS_DOS_PONTOS)), inArray(praticas.instrumento, InstrumentoEnsino.options))));
  return { itens: resumirPontos(linhas.flatMap((l) => { const i = InstrumentoEnsino.safeParse(l.instrumento); return i.success ? [{ ...l, instrumento: i.data }] : []; }), hoje) };
}
