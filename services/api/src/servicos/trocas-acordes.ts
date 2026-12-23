import { META_DE_TROCAS, type ListaParesDeAcordes, type MusicaDoTreinoRapido, type RegistrarTrocas, type TrocasFeitas } from '@mgb/contratos';
import { eq, sql } from 'drizzle-orm';
import { chaveDoPar, type MusicaComAcordes, paresDeAcordes } from '../conteudo/trocas-acordes.js';
import { acordesNoTom } from '../conteudo/treino.js';
import { comContexto, type Banco } from '../db/cliente.js';
import { trocasAcordes } from '../db/esquema/index.js';
import { praticaDoEnvio } from './envio.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';
import { registrarPraticaLivre } from './pratica-livre.js';

/** Os pares para treinar agora, com o recorde da pessoa em cada um. */
export async function verTrocas(banco: Banco, usuarioId: string, comecar?: MusicaDoTreinoRapido): Promise<ListaParesDeAcordes> {
  const [musicas, minhas] = await Promise.all([
    musicasDosCultos(banco, usuarioId, (m): MusicaComAcordes | null => {
      const acordes = m.letra && acordesNoTom(m.letra, m.tom);
      return acordes?.length ? { titulo: m.titulo, acordes, pedida: m.pedida } : null;
    }, comecar),
    comContexto(banco, { usuarioId }, (tx) => tx.select().from(trocasAcordes).where(eq(trocasAcordes.usuarioId, usuarioId))),
  ]);
  const porPar = new Map(minhas.map((t) => [`${t.de},${t.para}`, t]));
  return {
    itens: paresDeAcordes(musicas).map((p) => {
      const minha = porPar.get(chaveDoPar(p.de.nome, p.para.nome).join());
      return { ...p, recorde: minha?.recorde ?? null, ultima: minha?.ultima ?? null, vezes: minha?.vezes ?? 0 };
    }),
  };
}

export async function registrarTrocas(banco: Banco, usuarioId: string, { de, para, trocas, envioId, feitoEm }: RegistrarTrocas): Promise<TrocasFeitas> {
  const [a, b] = chaveDoPar(de, para);
  const { antes, agora } = await comContexto(banco, { usuarioId }, async (tx) => {
    const [linhaAntes] = await tx.select({ recorde: trocasAcordes.recorde }).from(trocasAcordes)
      .where(sql`${trocasAcordes.usuarioId} = ${usuarioId} and ${trocasAcordes.de} = ${a} and ${trocasAcordes.para} = ${b}`).for('update');
    if (linhaAntes && await praticaDoEnvio(tx, usuarioId, envioId)) return { antes: undefined, agora: linhaAntes.recorde };
    const [linha] = await tx.insert(trocasAcordes).values({ usuarioId, de: a, para: b, recorde: trocas, ultima: trocas, vezes: 1 })
      .onConflictDoUpdate({
        target: [trocasAcordes.usuarioId, trocasAcordes.de, trocasAcordes.para],
        set: { recorde: sql`greatest(${trocasAcordes.recorde}, excluded.recorde)`, ultima: sql`excluded.ultima`, vezes: sql`${trocasAcordes.vezes} + 1` },
      }).returning();
    return { antes: linhaAntes?.recorde, agora: linha!.recorde };
  });
  const nota = Math.min(100, Math.round((trocas / META_DE_TROCAS) * 100));
  const { minutos } = await registrarPraticaLivre(banco, usuarioId, { tipo: 'trocas', nota, envioId, feitoEm });
  return { nota, minutos, recorde: agora, bateuRecorde: antes !== undefined && trocas > antes };
}
