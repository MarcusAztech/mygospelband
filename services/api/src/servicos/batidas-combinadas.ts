import { InstrumentoBatida, type BatidasCombinadas, type CombinarBatida } from '@mgb/contratos';
import { and, asc, eq, gte, inArray, isNull, lte, ne, sql } from 'drizzle-orm';
import { BATIDAS } from '../conteudo/batidas.js';
import type { Transacao } from '../db/cliente.js';
import { batidasCombinadas, cultos, escalas, membros, musicas, repertorioItens, repertorios } from '../db/esquema/index.js';
import { auditar } from './auditoria.js';
import type { CargaPush } from './push.js';
import { INSTRUMENTO_DA_FUNCAO } from './treino-do-dia.js';

const achar = (id: string, instrumento: InstrumentoBatida) => BATIDAS.find((b) => b.id === id && b.instrumentos.includes(instrumento));

/** O que a igreja combinou para a música, por instrumento. Nulo se a igreja não enxerga a música. Roda dentro de comContexto. */
export async function batidasDaIgreja(tx: Transacao, igrejaId: string, musicaId: string): Promise<BatidasCombinadas | null> {
  if (!(await tituloDaMusica(tx, musicaId))) return null;
  const linhas = await tx.select({ instrumento: batidasCombinadas.instrumento, batidaId: batidasCombinadas.batidaId }).from(batidasCombinadas)
    .where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, musicaId))).orderBy(asc(batidasCombinadas.instrumento));
  // Batida que saiu da biblioteca não aparece mais.
  return { itens: linhas.flatMap((l) => {
    const instrumento = InstrumentoBatida.parse(l.instrumento);
    const b = achar(l.batidaId, instrumento);
    return b ? [{ instrumento, batida: { id: b.id, nome: b.nome } }] : [];
  }) };
}

/** Culto mais longe que isto ainda pode mudar de repertório: não vale o aviso. */
const DIAS_DE_AVISO = 14;

/** Quem mais está na escala deste instrumento num culto próximo com a música, cada pessoa com o culto dela que vem primeiro. */
async function quemTocaEmBreve(tx: Transacao, quemMudou: string, musicaId: string, instrumento: InstrumentoBatida) {
  const agora = new Date();
  const funcoes = Object.keys(INSTRUMENTO_DA_FUNCAO).filter((f) => INSTRUMENTO_DA_FUNCAO[f] === instrumento);
  const linhas = await tx.select({ usuarioId: membros.usuarioId, cultoId: cultos.id, data: cultos.data }).from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .innerJoin(repertorios, eq(repertorios.cultoId, cultos.id))
    .innerJoin(repertorioItens, eq(repertorioItens.repertorioId, repertorios.id))
    .where(and(eq(repertorioItens.musicaId, musicaId), inArray(escalas.funcao, funcoes), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'),
      ne(membros.usuarioId, quemMudou), gte(cultos.data, agora), lte(cultos.data, new Date(agora.getTime() + DIAS_DE_AVISO * 86_400_000))))
    .orderBy(asc(cultos.data));
  return linhas.filter((l, i) => linhas.findIndex((x) => x.usuarioId === l.usuarioId) === i);
}

export interface AvisoDaBatida { para: string; carga: CargaPush }

/** Combina ou, com `batidaId` nulo, desfaz. Só a liderança. */
export async function combinarBatida(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string, { instrumento, batidaId }: CombinarBatida):
  Promise<{ combinadas: BatidasCombinadas; avisos: AvisoDaBatida[] } | 'sem_musica' | 'sem_batida'> {
  const titulo = await tituloDaMusica(tx, musicaId);
  if (!titulo) return 'sem_musica';
  const batida = batidaId === null ? null : achar(batidaId, instrumento);
  if (batida === undefined) return 'sem_batida';
  const { igrejaId } = ctx;
  const antes = (await batidasDaIgreja(tx, igrejaId, musicaId))!.itens.find((i) => i.instrumento === instrumento)?.batida.id ?? null;
  if (batida) {
    await tx.insert(batidasCombinadas).values({ igrejaId, musicaId, instrumento, batidaId: batida.id })
      .onConflictDoUpdate({ target: [batidasCombinadas.igrejaId, batidasCombinadas.musicaId, batidasCombinadas.instrumento], set: { batidaId: batida.id } });
  } else {
    await tx.delete(batidasCombinadas).where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, musicaId), eq(batidasCombinadas.instrumento, instrumento)));
  }
  await auditar(tx, ctx, 'combinar_batida', 'musicas', musicaId, { titulo, instrumento, batida: batida?.nome ?? null });
  const combinadas = (await batidasDaIgreja(tx, igrejaId, musicaId))!;
  if (antes === (batida?.id ?? null)) return { combinadas, avisos: [] };
  const nome = instrumento === 'bateria' ? 'Levada' : 'Batida';
  const avisos = (await quemTocaEmBreve(tx, ctx.usuarioId, musicaId, instrumento)).map(({ usuarioId, cultoId, data }): AvisoDaBatida => {
    const dia = data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
    return { para: usuarioId, carga: {
      titulo: batida ? `${nome} nova em “${titulo}”` : `${nome} de “${titulo}” voltou à comum`,
      corpo: `${batida ? `A liderança combinou “${batida.nome}” para o encontro de ${dia}.` : `Vale para o encontro de ${dia}.`} Toque para treinar.`,
      url: `/treino/${musicaId}?igrejaId=${igrejaId}&cultoId=${cultoId}`, etiqueta: `batida-${musicaId}-${instrumento}`,
    } };
  });
  return { combinadas, avisos };
}

/** Ao juntar músicas repetidas, passa para a que fica o que ela ainda não tem combinado. */
export async function passarBatidas(tx: Transacao, igrejaId: string, ficaId: string, repetidaId: string): Promise<void> {
  await tx.update(batidasCombinadas).set({ musicaId: ficaId }).where(and(eq(batidasCombinadas.igrejaId, igrejaId), eq(batidasCombinadas.musicaId, repetidaId),
    sql`${batidasCombinadas.instrumento} not in (select b.instrumento from batidas_combinadas b where b.igreja_id = ${igrejaId} and b.musica_id = ${ficaId})`));
}

async function tituloDaMusica(tx: Transacao, musicaId: string): Promise<string | undefined> {
  const [m] = await tx.select({ titulo: musicas.titulo }).from(musicas).where(and(eq(musicas.id, musicaId), isNull(musicas.retiradaEm)));
  return m?.titulo;
}
