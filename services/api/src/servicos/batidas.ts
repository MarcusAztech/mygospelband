import { type CompassoBatida, compassoDaBatida, InstrumentoBatida, type VerBatidas } from '@mgb/contratos';
import { BATIDAS, BPM_COMUM } from '../conteudo/batidas.js';
import type { Banco } from '../db/cliente.js';
import { buscarEu } from './consultas.js';
import { musicasComAndamento } from './musicas-dos-cultos.js';

/** As batidas de um instrumento num compasso; sem pedido, no instrumento da pessoa e no compasso da primeira música dos cultos. */
export async function verBatidas(banco: Banco, usuarioId: string, { instrumento, compasso }: { instrumento?: InstrumentoBatida; compasso?: CompassoBatida } = {}): Promise<VerBatidas> {
  const [{ igrejas }, comBpm] = await Promise.all([buscarEu(banco, usuarioId), musicasComAndamento(banco, usuarioId)]);
  const musicas = comBpm.flatMap((m) => {
    const c = compassoDaBatida(m.compasso);
    return c ? [{ titulo: m.titulo, compasso: c, bpm: m.bpm }] : [];
  });
  const dela = igrejas.flatMap((i) => i.instrumentos).map((i) => InstrumentoBatida.safeParse(i).data).find((i) => i);
  const qual = instrumento ?? dela ?? 'violao';
  const c = compasso ?? musicas[0]?.compasso ?? '4/4';
  return {
    instrumento: qual, compasso: c, bpm: musicas.find((m) => m.compasso === c)?.bpm ?? BPM_COMUM[c],
    itens: BATIDAS.filter((b) => b.compasso === c && b.instrumentos.includes(qual)), musicas,
  };
}
