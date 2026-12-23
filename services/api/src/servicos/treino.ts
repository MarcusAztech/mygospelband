import { BATIDA_COMUM, InstrumentoEnsino, type ItemRepertorio, type RegistrarTreino, type Treino, type TreinoFeito } from '@mgb/contratos';
import { and, desc, eq } from 'drizzle-orm';
import { diaLocal, MINUTOS_MUSICA } from '../conteudo/dia.js';
import { aulasDaMusica } from '../conteudo/aulas-da-musica.js';
import { rapidosDaMusica } from '../conteudo/rapidos-da-musica.js';
import { batidaQueServe } from '../conteudo/batidas.js';
import { montarMusica, montarTreino, partesNoTom } from '../conteudo/treino.js';
import type { Transacao } from '../db/cliente.js';
import { musicas, perfisMusicais, praticas, progressoAulas, treinosMusica } from '../db/esquema/index.js';
import { batidasDaIgreja } from './batidas-combinadas.js';
import { praticaDoEnvio, quandoFoi } from './envio.js';
import { buscarLetra } from './letras.js';
import { itensPorCulto } from './repertorios.js';

/**
 * Treino de uma música do repertório do culto, usado pela rota REST e pelo MCP. Vale o tom do culto; sem ele, o da versão.
 * `batidaId` é a batida ou levada que a pessoa escolheu na biblioteca; sem ela, vale a que a liderança combinou. Nulo se a música não está no repertório que a igreja enxerga. Precisa rodar dentro de comContexto.
 */
export async function treinoDaMusica(tx: Transacao, { usuarioId, igrejaId }: { usuarioId: string; igrejaId: string }, cultoId: string, musicaId: string, instrumento: InstrumentoEnsino,
  batidaId?: string): Promise<Treino | null> {
  const item = (await itensPorCulto(tx, [cultoId])).get(cultoId)?.find((i) => i.musicaId === musicaId);
  if (!item) return null;
  const { dados, letra, cifra } = await lerMusica(tx, item);
  const combinada = (await batidasDaIgreja(tx, igrejaId, musicaId))?.itens.find((i) => i.instrumento === instrumento)?.batida.id;
  const daIgreja = combinada ? batidaQueServe(combinada, instrumento, dados) : null;
  const emUso = !batidaId ? daIgreja : batidaId === BATIDA_COMUM ? null : batidaQueServe(batidaId, instrumento, dados);
  const batida = emUso && { ...emUso, combinada: emUso.id === daIgreja?.id };
  const { exercicios, avisos } = montarTreino(instrumento, { ...dados, batida, cifra: cifra?.flatMap((p) => p.acordes) });
  if (!batidaId && combinada && !daIgreja) avisos.push('A batida que a liderança combinou não serve para o compasso e o andamento de agora, então usei a comum.');
  if (batidaId && batidaId !== BATIDA_COMUM && !batida) avisos.push('A batida escolhida não serve para o compasso e o andamento de agora, então usei a comum.');
  if (letra?.conteudo && !cifra && instrumento !== 'bateria' && instrumento !== 'voz') {
    avisos.push(letra.tom ? `A cifra está em ${letra.tom} e o culto em ${dados.tom}, por isso não usei os acordes dela.`
      : 'A cifra salva não diz em que tom foi escrita. Com o tom, o treino usa os acordes dela.');
  }
  const inteira = montarMusica(instrumento, { ...dados, batida, mapa: item.versao?.mapa ?? [], cifra });
  const aulas = aulasDaMusica(instrumento, { ...dados, cifra: cifra?.flatMap((p) => p.acordes) }, await naTrilha(tx, usuarioId, instrumento));
  return { musicaId, titulo: item.titulo, instrumento, ...dados, batida: resumo(batida), batidaDaIgreja: resumo(daIgreja), exercicios, avisos: [...avisos, ...inteira.avisos], musicaInteira: inteira.musicaInteira, aulas,
    rapidos: rapidosDaMusica(instrumento, { ...dados, titulo: item.titulo, letra }) };
}

/** O que se sabe de uma música do repertório: tom do culto (ou da versão), andamento, compasso e a cifra já nesse tom. */
export async function lerMusica(tx: Transacao, item: ItemRepertorio) {
  const dados = { tom: item.tom ?? item.versao?.tom ?? null, bpm: item.versao?.bpm ?? null, compasso: item.versao?.compasso ?? null };
  const letra = item.versao && dados.tom ? await buscarLetra(tx, item.musicaId, item.versao.id) : null;
  return { dados, letra, cifra: letra && partesNoTom(letra, dados.tom!) };
}

const resumo = (b: { id: string; nome: string } | null) => b && { id: b.id, nome: b.nome };

/** Onde a pessoa está na trilha do instrumento. */
async function naTrilha(tx: Transacao, usuarioId: string, instrumento: InstrumentoEnsino) {
  const [perfil] = await tx.select({ nivel: perfisMusicais.nivel }).from(perfisMusicais)
    .where(and(eq(perfisMusicais.usuarioId, usuarioId), eq(perfisMusicais.instrumento, instrumento)));
  const feitas = await tx.select({ aulaId: progressoAulas.aulaId }).from(progressoAulas)
    .where(and(eq(progressoAulas.usuarioId, usuarioId), eq(progressoAulas.concluida, true)));
  return { nivel: perfil?.nivel ?? 1, concluidas: feitas.map((f) => f.aulaId) };
}

function paraContrato(l: typeof treinosMusica.$inferSelect): TreinoFeito {
  return { id: l.id, instrumento: InstrumentoEnsino.parse(l.instrumento), inteira: l.inteira, nota: l.nota, bpm: l.bpm, partes: l.partes,
    feitoEm: l.criadoEm.toISOString() };
}

/** Guarda um treino terminado pela própria pessoa. Nulo se a igreja não enxerga a música. */
export async function registrarTreino(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string,
  { partes = [], avaliacoes = [], envioId, feitoEm, ...feito }: RegistrarTreino): Promise<TreinoFeito | null> {
  const [musica] = await tx.select({ id: musicas.id }).from(musicas).where(eq(musicas.id, musicaId));
  if (!musica) return null;
  const ja = await praticaDoEnvio(tx, ctx.usuarioId, envioId);
  if (ja) {
    // Os dois registros nascem juntos, com a mesma hora.
    const [guardado] = await tx.select().from(treinosMusica).where(and(eq(treinosMusica.igrejaId, ctx.igrejaId), eq(treinosMusica.usuarioId, ctx.usuarioId),
      eq(treinosMusica.musicaId, musicaId), eq(treinosMusica.criadoEm, ja.criadoEm)));
    return guardado ? paraContrato(guardado) : null;
  }
  const quando = quandoFoi(feitoEm);
  const [linha] = await tx.insert(treinosMusica).values({ ...ctx, musicaId, ...feito, partes, criadoEm: quando }).returning();
  await tx.insert(praticas).values({
    usuarioId: ctx.usuarioId, envioId, criadoEm: quando, dia: diaLocal(quando), instrumento: feito.instrumento, inteira: feito.inteira, nota: feito.nota, minutos: MINUTOS_MUSICA, avaliacoes,
  });
  return paraContrato(linha!);
}

/** Últimos treinos da própria pessoa numa música, do mais novo para o mais antigo. */
export async function treinosDaPessoa(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, musicaId: string): Promise<TreinoFeito[]> {
  const linhas = await tx.select().from(treinosMusica)
    .where(and(eq(treinosMusica.igrejaId, ctx.igrejaId), eq(treinosMusica.usuarioId, ctx.usuarioId), eq(treinosMusica.musicaId, musicaId)))
    .orderBy(desc(treinosMusica.criadoEm), desc(treinosMusica.id)).limit(100);
  return linhas.map(paraContrato);
}
