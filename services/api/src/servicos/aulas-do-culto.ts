import { InstrumentoEnsino, type AulasDoCulto } from '@mgb/contratos';
import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { aulasDaMusica } from '../conteudo/aulas-da-musica.js';
import type { Transacao } from '../db/cliente.js';
import { aulasIndicadas, cultos, escalas, membros, usuarios } from '../db/esquema/index.js';
import { itensPorCulto } from './repertorios.js';
import { INSTRUMENTO_DA_FUNCAO } from './treino-do-dia.js';
import { lerMusica } from './treino.js';

/** Quem já toca no culto não precisa que lhe indiquem os primeiros acordes: só entra aula do módulo 3 em diante. */
const DO_MODULO = 3;

/**
 * Por aula, as músicas do culto que pedem e quem está na escala com aquele instrumento. A aula pedida por mais músicas vem antes.
 * Não consulta o progresso das pessoas, que é só delas. Nulo se o culto não é da igreja. Roda dentro de comContexto.
 */
export async function aulasDoCulto(tx: Transacao, igrejaId: string, cultoId: string): Promise<AulasDoCulto | null> {
  const [culto] = await tx.select({ id: cultos.id }).from(cultos).where(and(eq(cultos.id, cultoId), eq(cultos.igrejaId, igrejaId)));
  if (!culto) return null;
  const naEscala = await tx.select({ membroId: membros.id, nome: usuarios.nome, funcao: escalas.funcao }).from(escalas)
    .innerJoin(membros, eq(membros.id, escalas.membroId)).innerJoin(usuarios, eq(usuarios.id, membros.usuarioId))
    // Escala em rascunho ainda pode mudar, e a pessoa nem sabe dela.
    .where(and(eq(escalas.cultoId, cultoId), eq(escalas.rascunho, false), ne(escalas.confirmacao, 'recusado'))).orderBy(asc(usuarios.nome));
  const porInstrumento = Map.groupBy(naEscala.filter((e) => INSTRUMENTO_DA_FUNCAO[e.funcao]), (e) => INSTRUMENTO_DA_FUNCAO[e.funcao]!);

  type Pedido = Omit<AulasDoCulto['itens'][number], 'pessoas'>;
  const pedidos = new Map<string, Pedido>();
  const semCifra: string[] = [];
  const unicas = new Map(((await itensPorCulto(tx, [cultoId])).get(cultoId) ?? []).map((i) => [i.musicaId, i]));
  for (const item of unicas.values()) {
    const { dados, cifra } = await lerMusica(tx, item);
    if (!cifra) semCifra.push(item.titulo);
    for (const instrumento of porInstrumento.keys()) {
      for (const { motivo, ...aula } of aulasDaMusica(instrumento, { ...dados, cifra: cifra?.flatMap((p) => p.acordes) }, { nivel: DO_MODULO, concluidas: [] })) {
        const pedido = pedidos.get(aula.aulaId) ?? { ...aula, instrumento, musicas: [] };
        pedido.musicas.push({ titulo: item.titulo, motivo });
        pedidos.set(aula.aulaId, pedido);
      }
    }
  }
  if (!pedidos.size) return { itens: [], semCifra };

  const indicadas = await tx.select({ aulaId: aulasIndicadas.aulaId, membroId: aulasIndicadas.membroId, feitaEm: aulasIndicadas.feitaEm }).from(aulasIndicadas)
    .where(and(eq(aulasIndicadas.igrejaId, igrejaId), inArray(aulasIndicadas.aulaId, [...pedidos.keys()]))).orderBy(desc(aulasIndicadas.criadoEm));
  const situacao = (aulaId: string, membroId: string): AulasDoCulto['itens'][number]['pessoas'][number]['situacao'] => {
    // O pedido mais novo é o que vale.
    const ultima = indicadas.find((i) => i.aulaId === aulaId && i.membroId === membroId);
    return ultima ? (ultima.feitaEm ? 'feita' : 'indicada') : null;
  };
  const ordem = InstrumentoEnsino.options;
  const itens = [...pedidos.values()]
    .sort((a, b) => ordem.indexOf(a.instrumento) - ordem.indexOf(b.instrumento) || b.musicas.length - a.musicas.length || a.aulaId.localeCompare(b.aulaId))
    .map((p) => ({ ...p, pessoas: [...new Map(porInstrumento.get(p.instrumento)!.map((e) => [e.membroId, { membroId: e.membroId, nome: e.nome, situacao: situacao(p.aulaId, e.membroId) }])).values()] }));
  return { itens, semCifra };
}
