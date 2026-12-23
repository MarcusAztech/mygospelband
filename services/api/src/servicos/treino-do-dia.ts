import { InstrumentoEnsino, motivoDaIndicacao, NOTA_PARA_CONCLUIR, type AulaIndicada, type Conquista, type LembretePratica, type MetaPratica, type PassarRepertorio, type TreinoDoDia } from '@mgb/contratos';
import { and, asc, desc, eq, gte, inArray, isNotNull, lte, max, ne, notInArray, sql, sum } from 'drizzle-orm';
import { conquistas, diaLocal, montarDia, ordemDasMusicas, sequencia, somarDias, voltouDePausa, type MusicaDoDia } from '../conteudo/dia.js';
import { TRILHAS } from '../conteudo/trilhas.js';
import { comContexto, type Banco, type Transacao } from '../db/cliente.js';
import { cultos, escalas, membros, metasPratica, praticas, progressoAulas, treinosMusica } from '../db/esquema/index.js';
import { buscarEu } from './consultas.js';
import { buscarProgresso } from './ensino.js';
import { itensPorCulto } from './repertorios.js';
import { indicadasDoMembro } from './aulas-indicadas.js';
import { PRATICAS_LIVRES } from './pratica-livre.js';
import { treinoDaMusica } from './treino.js';

const META_PADRAO = 10;
/** Só o culto que está chegando interessa ao treino de hoje. */
const DIAS_DE_CULTO = 14;
/** Instrumento parado há mais tempo que isto não é cobrado na revisão. */
const DIAS_RECENTE = 30;
const MUSICAS_NO_DIA = 2;
/** Passar o repertório é coisa da véspera e do dia; uma música só já está no plano. */
const DIAS_PARA_PASSAR = 1;
const MUSICAS_PARA_PASSAR = 2;

/** Função da escala que tem trilha, no nome que o app usa. */
export const INSTRUMENTO_DA_FUNCAO: Record<string, InstrumentoEnsino> = {
  Teclado: 'teclado', Voz: 'voz', Violão: 'violao', Guitarra: 'guitarra', Baixo: 'baixo', Bateria: 'bateria',
};

const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

/** Quantas músicas dá para tocar inteiras e quantas a pessoa já tocou hoje, do começo ao fim. */
async function convitePassar(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, culto: { cultoId: string; instrumento: InstrumentoEnsino; dias: number },
  musicaIds: string[], hoje: string): Promise<PassarRepertorio | null> {
  if (culto.dias > DIAS_PARA_PASSAR || musicaIds.length < MUSICAS_PARA_PASSAR) return null;
  const inteiras: string[] = [];
  for (const id of musicaIds) if ((await treinoDaMusica(tx, ctx, culto.cultoId, id, culto.instrumento))?.musicaInteira) inteiras.push(id);
  if (inteiras.length < MUSICAS_PARA_PASSAR) return null;
  const feitas = await tx.select({ musicaId: treinosMusica.musicaId, ultima: max(treinosMusica.criadoEm) }).from(treinosMusica)
    .where(and(eq(treinosMusica.usuarioId, ctx.usuarioId), eq(treinosMusica.instrumento, culto.instrumento), eq(treinosMusica.inteira, true),
      inArray(treinosMusica.musicaId, inteiras))).groupBy(treinosMusica.musicaId);
  return { igrejaId: ctx.igrejaId, ...culto, musicas: inteiras.length, passadasHoje: feitas.filter((f) => f.ultima && diaLocal(f.ultima) === hoje).length };
}

/**
 * Do próximo culto em que a pessoa está na escala desta igreja: as músicas treinadas hoje, até duas para treinar (na ordem de `ordemDasMusicas`)
 * e, perto do dia, o convite para passar o repertório.
 */
async function doProximoCulto(tx: Transacao, ctx: { igrejaId: string; usuarioId: string }, hoje: string): Promise<{ musicas: MusicaDoDia[]; passar: PassarRepertorio | null }> {
  const agora = new Date();
  const naEscala = await tx.select({ cultoId: cultos.id, data: cultos.data, funcao: escalas.funcao }).from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId))
    .innerJoin(cultos, eq(cultos.id, escalas.cultoId))
    .where(and(eq(membros.usuarioId, ctx.usuarioId), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'),
      gte(cultos.data, agora), lte(cultos.data, new Date(agora.getTime() + DIAS_DE_CULTO * 86_400_000))))
    .orderBy(asc(cultos.data), asc(escalas.criadoEm));
  const proximo = naEscala.find((e) => INSTRUMENTO_DA_FUNCAO[e.funcao]);
  if (!proximo) return { musicas: [], passar: null };
  const { cultoId } = proximo;
  const instrumento = INSTRUMENTO_DA_FUNCAO[proximo.funcao]!;
  const dias = diasEntre(hoje, diaLocal(proximo.data));

  const ultimos = await tx.selectDistinctOn([treinosMusica.musicaId], { musicaId: treinosMusica.musicaId, nota: treinosMusica.nota, criadoEm: treinosMusica.criadoEm }).from(treinosMusica)
    .where(and(eq(treinosMusica.usuarioId, ctx.usuarioId), eq(treinosMusica.instrumento, instrumento))).orderBy(treinosMusica.musicaId, desc(treinosMusica.criadoEm));
  const ultimoTreino = new Map(ultimos.map((t) => [t.musicaId, { nota: t.nota, dias: diasEntre(diaLocal(t.criadoEm), hoje) }]));
  const itens = (await itensPorCulto(tx, [cultoId])).get(cultoId) ?? [];
  const unicas = itens.filter((i, n) => itens.findIndex((x) => x.musicaId === i.musicaId) === n);
  const naOrdem = ordemDasMusicas(unicas.map(({ musicaId, titulo }) => ({ musicaId, titulo, ultima: ultimoTreino.get(musicaId) ?? null })), dias);

  const lista: MusicaDoDia[] = [];
  for (const { musicaId, titulo, ultima } of naOrdem) {
    const treinadaHoje = ultima?.dias === 0;
    if (!treinadaHoje && lista.filter((m) => !m.treinadaHoje).length >= MUSICAS_NO_DIA) continue;
    const treino = await treinoDaMusica(tx, ctx, cultoId, musicaId, instrumento);
    // Sem tom e sem BPM não há o que treinar.
    if (!treinadaHoje && !treino?.exercicios.length) continue;
    let nota: number | null = null;
    if (treinadaHoje) {
      const feitos = await tx.select({ nota: treinosMusica.nota, criadoEm: treinosMusica.criadoEm }).from(treinosMusica)
        .where(and(eq(treinosMusica.usuarioId, ctx.usuarioId), eq(treinosMusica.musicaId, musicaId), eq(treinosMusica.instrumento, instrumento)))
        .orderBy(desc(treinosMusica.criadoEm)).limit(50);
      nota = Math.max(...feitos.filter((f) => diaLocal(f.criadoEm) === hoje).map((f) => f.nota));
    }
    lista.push({ igrejaId: ctx.igrejaId, cultoId, musicaId, titulo, instrumento, diasAteOCulto: dias, treinadaHoje, nota, ultima, aulas: treino?.aulas });
  }
  return { musicas: lista, passar: await convitePassar(tx, ctx, { cultoId, instrumento, dias }, unicas.map((i) => i.musicaId), hoje) };
}

/** O treino de hoje da própria pessoa, juntando as igrejas dela. */
export async function treinoDoDia(banco: Banco, usuarioId: string): Promise<TreinoDoDia> {
  const hoje = diaLocal(new Date());
  const { niveis } = await buscarProgresso(banco, usuarioId);
  const { igrejas } = await buscarEu(banco, usuarioId);
  const musicas: MusicaDoDia[] = [];
  const indicadas: AulaIndicada[] = [];
  let passar: PassarRepertorio | null = null;
  for (const { id: igrejaId } of igrejas) {
    const ctx = { igrejaId, usuarioId };
    await comContexto(banco, ctx, async (tx) => {
      const culto = await doProximoCulto(tx, ctx, hoje);
      musicas.push(...culto.musicas);
      if (culto.passar && (!passar || culto.passar.dias < passar.dias)) passar = culto.passar;
      indicadas.push(...await indicadasDoMembro(tx, { usuarioId, soAbertas: true }));
    });
  }

  return comContexto(banco, { usuarioId }, async (tx) => {
    const minhas = eq(praticas.usuarioId, usuarioId);
    const porDia = await tx.select({ dia: praticas.dia, minutos: sum(praticas.minutos).mapWith(Number) }).from(praticas).where(minhas).groupBy(praticas.dia);
    const porInstrumento = await tx.select({ instrumento: praticas.instrumento, ultima: max(praticas.criadoEm), dia: max(praticas.dia) })
      .from(praticas).where(minhas).groupBy(praticas.instrumento).orderBy(desc(max(praticas.criadoEm)));
    const deHoje = await tx.select({ aulaId: praticas.aulaId, nota: praticas.nota, revisao: praticas.revisao })
      .from(praticas).where(and(minhas, eq(praticas.dia, hoje))).orderBy(asc(praticas.criadoEm));
    const progresso = await tx.select({
      aulaId: progressoAulas.aulaId, concluida: progressoAulas.concluida, tentativas: progressoAulas.tentativas,
      melhorNota: progressoAulas.melhorNota, revisarEm: progressoAulas.revisarEm,
    }).from(progressoAulas).where(eq(progressoAulas.usuarioId, usuarioId)).orderBy(asc(progressoAulas.aulaId));
    const [metaSalva] = await tx.select({ minutos: metasPratica.minutos, lembreteHora: metasPratica.lembreteHora }).from(metasPratica).where(eq(metasPratica.usuarioId, usuarioId));

    const meta = metaSalva?.minutos ?? META_PADRAO;
    const praticados = porInstrumento.flatMap((p) => {
      const lido = InstrumentoEnsino.safeParse(p.instrumento);
      return lido.success ? [{ instrumento: lido.data, dia: p.dia! }] : [];
    });
    const foco = praticados[0]?.instrumento ?? niveis[0]?.instrumento ?? musicas[0]?.instrumento ?? indicadas[0]?.instrumento ?? null;
    const minutosDoDia = new Map(porDia.map((d) => [d.dia, d.minutos]));
    const minutosFeitos = minutosDoDia.get(hoje) ?? 0;
    const antes = porDia.map((d) => d.dia).filter((dia) => dia < hoje).sort().at(-1);
    const parado = antes ? diasEntre(antes, hoje) : null;
    return {
      dia: hoje, metaMinutos: meta, minutosFeitos,
      sequencia: sequencia(porDia.map((d) => d.dia), hoje),
      semana: Array.from({ length: 7 }, (_, i) => somarDias(hoje, i - 6)).map((dia) => ({ dia, minutos: minutosDoDia.get(dia) ?? 0 })),
      precisaNivelar: foco === null,
      lembreteHora: metaSalva?.lembreteHora ?? null,
      passar, paradoHa: voltouDePausa(parado) ? parado : null,
      itens: montarDia({
        parado, hoje, meta, minutosFeitos, trilhas: TRILHAS, foco,
        recentes: praticados.filter((p) => p.dia >= somarDias(hoje, -DIAS_RECENTE)).map((p) => p.instrumento),
        niveis: Object.fromEntries(niveis.map((n) => [n.instrumento, n.nivel])), progresso, musicas,
        indicadas: indicadas.map((i) => ({ aulaId: i.aulaId, motivo: motivoDaIndicacao(i) })),
        praticasHoje: deHoje.flatMap((p) => (p.aulaId ? [{ ...p, aulaId: p.aulaId }] : [])),
      }),
    };
  });
}

export async function definirMeta(banco: Banco, usuarioId: string, { minutos }: MetaPratica): Promise<MetaPratica> {
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(metasPratica).values({ usuarioId, minutos })
    .onConflictDoUpdate({ target: metasPratica.usuarioId, set: { minutos } }));
  return { minutos };
}

export async function definirLembrete(banco: Banco, usuarioId: string, { hora }: LembretePratica): Promise<LembretePratica> {
  await comContexto(banco, { usuarioId }, (tx) => tx.insert(metasPratica).values({ usuarioId, minutos: META_PADRAO, lembreteHora: hora })
    .onConflictDoUpdate({ target: metasPratica.usuarioId, set: { lembreteHora: hora } }));
  return { hora };
}

export async function conquistasDaPessoa(banco: Banco, usuarioId: string): Promise<Conquista[]> {
  return comContexto(banco, { usuarioId }, async (tx) => {
    const minhas = eq(praticas.usuarioId, usuarioId);
    const contar = (filtro: ReturnType<typeof sql>) => sql<number>`count(*) filter (where ${filtro})`.mapWith(Number);
    const [numeros] = await tx.select({
      notasCem: contar(sql`${praticas.nota} = 100 and (${praticas.aulaId} is null or ${notInArray(praticas.aulaId, PRATICAS_LIVRES)})`),
      musicasInteiras: contar(sql`${praticas.inteira} and ${praticas.nota} >= ${NOTA_PARA_CONCLUIR}`),
      revisoes: contar(sql`${praticas.revisao} and ${praticas.nota} >= ${NOTA_PARA_CONCLUIR}`),
    }).from(praticas).where(minhas);
    const dias = await tx.selectDistinct({ dia: praticas.dia }).from(praticas).where(minhas);
    const progresso = await tx.select({ aulaId: progressoAulas.aulaId, concluida: progressoAulas.concluida }).from(progressoAulas)
      .where(and(eq(progressoAulas.usuarioId, usuarioId), isNotNull(progressoAulas.concluidaEm)));
    return conquistas({ ...numeros!, progresso, trilhas: TRILHAS, melhorSequencia: sequencia(dias.map((d) => d.dia), diaLocal(new Date())).melhor });
  });
}
