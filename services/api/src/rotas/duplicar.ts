import { CultoDuplicado, DuplicarCulto, Erro } from '@mgb/contratos';
import { asc, eq } from 'drizzle-orm';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { comContexto } from '../db/cliente.js';
import { cultos, ministerios, repertorioItens, repertorios, roteiroMomentos, tarefasCulto } from '../db/esquema/index.js';
import { exigirIgreja, PAPEIS_GESTAO } from '../servicos/acesso.js';
import { auditar } from '../servicos/auditoria.js';
import { escalarEmLote } from '../servicos/escalar-lote.js';
import { listarCultos } from '../servicos/ministerio.js';
import { aplicarTarefasPadrao } from '../servicos/tarefas.js';

/** "Ensaio para o culto de 28/12" ou "Ensaio para Culto da família (28/12)". */
export function tituloDoEnsaio(de: { tipo: string; titulo: string | null; data: Date }): string {
  const dia = de.data.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit' });
  const t = de.titulo ? `Ensaio para ${de.titulo} (${dia})` : `Ensaio para o ${de.tipo === 'culto' ? 'culto' : 'evento'} de ${dia}`;
  return t.slice(0, 80);
}

/** Repetir um encontro em outra data: mesmos dados, e (se quiser) escala, repertório, roteiro e tarefas. */
export const rotasDuplicar: FastifyPluginAsyncZod = async (app) => {
  app.addHook('onRequest', app.exigirLogin);

  app.post('/igrejas/:igrejaId/cultos/:cultoId/duplicar', {
    schema: {
      summary: 'Repetir um encontro em outra data, ou marcar o ensaio dele (liderança)',
      description: 'Cria um encontro novo com o mesmo tipo, nome, local, ministério, chegada e recado. Por padrão leva também a escala '
        + '(mesmas regras de "copiar escala": pula quem recusou, quem não pode na data, quem chegou no limite e quem está em outro encontro perto), '
        + 'o repertório com tons e quem canta, o roteiro e as tarefas (sem marcar como feitas). Com tipo "ensaio", vira o ensaio daquele encontro.',
      tags: ['ministério'], operationId: 'duplicarCulto', security: [{ bearer: [] }],
      params: z.object({ igrejaId: z.uuid(), cultoId: z.uuid() }), body: DuplicarCulto,
      response: { 201: CultoDuplicado, 401: Erro, 403: Erro, 404: Erro },
    },
  }, async (req, res) => {
    const ctx = await exigirIgreja(app.banco, req, res, req.params.igrejaId, PAPEIS_GESTAO);
    if (!ctx) return;
    const b = req.body;
    const r = await comContexto(app.banco, ctx, async (tx) => {
      const [de] = await tx.select().from(cultos).where(eq(cultos.id, req.params.cultoId));
      if (!de) return null;
      const tipo = b.tipo ?? de.tipo;
      const titulo = b.titulo !== undefined ? b.titulo : tipo === 'ensaio' && de.tipo !== 'ensaio' ? tituloDoEnsaio(de) : de.titulo;
      const [novo] = await tx.insert(cultos).values({
        igrejaId: ctx.igrejaId, data: new Date(b.data), local: de.local, ministerioId: de.ministerioId, tipo,
        titulo, chegadaMin: de.chegadaMin, observacao: de.observacao,
      }).returning();
      const c = novo!;
      await auditar(tx, ctx, 'criar', 'cultos', c.id, { data: b.data, duplicadoDe: de.id });

      // Tarefas: as do encontro de origem (sem "feita"); se não quiser, as padrão do ministério, como num encontro novo.
      let tarefas = 0;
      const deTarefas = b.tarefas ? await tx.select().from(tarefasCulto).where(eq(tarefasCulto.cultoId, de.id)).orderBy(asc(tarefasCulto.ordem)) : [];
      if (deTarefas.length) {
        await tx.insert(tarefasCulto).values(deTarefas.map((t) => ({ igrejaId: ctx.igrejaId, cultoId: c.id, texto: t.texto, ordem: t.ordem, responsavelId: t.responsavelId })));
        tarefas = deTarefas.length;
      } else if (c.ministerioId) {
        const [m] = await tx.select({ tarefas: ministerios.tarefas }).from(ministerios).where(eq(ministerios.id, c.ministerioId));
        tarefas = await aplicarTarefasPadrao(tx, ctx.igrejaId, c.id, m?.tarefas);
      }

      let musicas = 0;
      if (b.repertorio) {
        const [rep] = await tx.select().from(repertorios).where(eq(repertorios.cultoId, de.id)).limit(1);
        if (rep) {
          const itens = await tx.select().from(repertorioItens).where(eq(repertorioItens.repertorioId, rep.id)).orderBy(asc(repertorioItens.ordem));
          const [novoRep] = await tx.insert(repertorios).values({ igrejaId: ctx.igrejaId, cultoId: c.id, nome: rep.nome }).returning();
          if (itens.length) {
            await tx.insert(repertorioItens).values(itens.map((i) => ({
              igrejaId: ctx.igrejaId, repertorioId: novoRep!.id, musicaId: i.musicaId, versaoId: i.versaoId, ordem: i.ordem, tom: i.tom, cantaId: i.cantaId, recado: i.recado, arranjo: i.arranjo,
            })));
          }
          musicas = itens.length;
        }
      }

      let momentos = 0;
      if (b.roteiro) {
        const ms = await tx.select().from(roteiroMomentos).where(eq(roteiroMomentos.cultoId, de.id)).orderBy(asc(roteiroMomentos.ordem));
        if (ms.length) {
          await tx.insert(roteiroMomentos).values(ms.map((m) => ({
            igrejaId: ctx.igrejaId, cultoId: c.id, posicao: m.posicao, ordem: m.ordem, titulo: m.titulo, duracaoMin: m.duracaoMin, responsavel: m.responsavel, notas: m.notas, telao: m.telao,
          })));
        }
        momentos = ms.length;
      }

      let escalados = 0;
      let pulados: Awaited<ReturnType<typeof escalarEmLote>>['pulados'] = [];
      if (b.escala) {
        const origem = (await listarCultos(tx, de.data, de.data)).find((x) => x.id === de.id);
        const itens = (origem?.escala ?? []).flatMap((e) => (e.membroId && e.confirmacao !== 'recusado' ? [{ membroId: e.membroId, nome: e.nome, funcao: e.funcao }] : []));
        ({ escalados, pulados } = await escalarEmLote(tx, ctx, c, itens, { copiadoDe: de.id }, b.rascunho));
      }
      const culto = (await listarCultos(tx, c.data, c.data, { verContato: true })).find((x) => x.id === c.id)!;
      return { escalados, pulados, culto, copiado: { musicas, momentos, tarefas } };
    });
    if (!r) return res.code(404).send({ erro: 'nao_encontrado', mensagem: 'Encontro não encontrado.' });
    return res.code(201).send(r);
  });
};
