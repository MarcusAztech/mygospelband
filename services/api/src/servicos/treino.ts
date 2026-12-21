import type { InstrumentoEnsino, Treino } from '@mgb/contratos';
import { montarMusica, montarTreino } from '../conteudo/treino.js';
import type { Transacao } from '../db/cliente.js';
import { itensPorCulto } from './repertorios.js';

/**
 * Treino de uma música do repertório do culto, usado pela rota REST e pelo MCP. Vale o tom do culto; sem ele, o da versão.
 * Nulo se a música não está no repertório que a igreja enxerga. Precisa rodar dentro de comContexto.
 */
export async function treinoDaMusica(tx: Transacao, cultoId: string, musicaId: string, instrumento: InstrumentoEnsino): Promise<Treino | null> {
  const item = (await itensPorCulto(tx, [cultoId])).get(cultoId)?.find((i) => i.musicaId === musicaId);
  if (!item) return null;
  const dados = { tom: item.tom ?? item.versao?.tom ?? null, bpm: item.versao?.bpm ?? null, compasso: item.versao?.compasso ?? null };
  const { exercicios, avisos } = montarTreino(instrumento, dados);
  const inteira = montarMusica(instrumento, { ...dados, mapa: item.versao?.mapa ?? [] });
  return { musicaId, titulo: item.titulo, instrumento, ...dados, exercicios, avisos: [...avisos, ...inteira.avisos], musicaInteira: inteira.musicaInteira };
}
