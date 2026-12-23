import { InstrumentoEnsino, type DiaDePratica, type PraticaDoDia } from '@mgb/contratos';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { buscarAula } from '../conteudo/trilhas.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { musicas, praticas, treinosMusica } from '../db/esquema/index.js';
import { buscarEu } from './consultas.js';
import { treinoDoNome } from './pratica-livre.js';

/** O nome fica em treinos_musica, que é de cada igreja; os dois registros nascem com a mesma hora. */
async function titulosDasMusicas(banco: Banco, usuarioId: string, horas: Date[]): Promise<Map<number, string>> {
  const titulos = new Map<number, string>();
  if (!horas.length) return titulos;
  const { igrejas } = await buscarEu(banco, usuarioId);
  for (const { id: igrejaId } of igrejas) {
    const achados = await comContexto(banco, { usuarioId, igrejaId }, (tx) => tx.select({ quando: treinosMusica.criadoEm, titulo: musicas.titulo }).from(treinosMusica)
      .innerJoin(musicas, eq(musicas.id, treinosMusica.musicaId))
      .where(and(eq(treinosMusica.usuarioId, usuarioId), eq(treinosMusica.igrejaId, igrejaId), inArray(treinosMusica.criadoEm, horas))));
    for (const { quando, titulo } of achados) titulos.set(quando.getTime(), titulo);
  }
  return titulos;
}

/** O que a pessoa praticou no dia, na ordem em que fez. */
export async function diaDePratica(banco: Banco, usuarioId: string, dia: string): Promise<DiaDePratica> {
  const feitas = await comContexto(banco, { usuarioId }, (tx) => tx.select({
    aulaId: praticas.aulaId, instrumento: praticas.instrumento, inteira: praticas.inteira, nota: praticas.nota, minutos: praticas.minutos, quando: praticas.criadoEm,
  }).from(praticas).where(and(eq(praticas.usuarioId, usuarioId), eq(praticas.dia, dia))).orderBy(asc(praticas.criadoEm), asc(praticas.id)));
  const titulos = await titulosDasMusicas(banco, usuarioId, feitas.filter((f) => !f.aulaId).map((f) => f.quando));
  const itens = feitas.flatMap(({ aulaId, instrumento, inteira, nota, minutos, quando }): PraticaDoDia[] => {
    const rapido = aulaId && treinoDoNome(aulaId);
    if (rapido) return [{ tipo: 'rapido', ...rapido, nota, minutos }];
    const doInstrumento = { instrumento: InstrumentoEnsino.parse(instrumento), nota, minutos };
    if (!aulaId) return [{ tipo: 'musica', titulo: titulos.get(quando.getTime()) ?? null, inteira, ...doInstrumento }];
    const aula = buscarAula(aulaId);
    return aula ? [{ tipo: 'aula', aulaId, titulo: aula.titulo, ...doInstrumento }] : [];
  });
  return { dia, itens };
}
