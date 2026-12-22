import { type EscalaDoTom, InstrumentoEscala, type MusicaDoTreinoRapido, type TipoEscala } from '@mgb/contratos';
import { escalaDoTom } from '../conteudo/escalas.js';
import type { Banco } from '../db/cliente.js';
import { buscarEu } from './consultas.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** A escala pedida; sem pedido, no tom da primeira música dos cultos e no instrumento que a pessoa toca. Nulo se o tom não existe. */
export async function verEscala(banco: Banco, usuarioId: string, { tom, tipo = 'completa', instrumento, ...comecar }: { tom?: string; tipo?: TipoEscala; instrumento?: InstrumentoEscala } & MusicaDoTreinoRapido = {}): Promise<EscalaDoTom | null> {
  const [{ igrejas }, musicas] = await Promise.all([
    buscarEu(banco, usuarioId),
    musicasDosCultos(banco, usuarioId, (m) => (escalaDoTom(m.tom, 'completa', 'teclado') ? { titulo: m.titulo, tom: m.tom } : null), comecar),
  ]);
  const dela = igrejas.flatMap((i) => i.instrumentos).map((i) => InstrumentoEscala.safeParse(i).data).find((i) => i);
  const escala = escalaDoTom(tom ?? musicas[0]?.tom ?? 'G', tipo, instrumento ?? dela ?? 'violao');
  return escala && { ...escala, musicas };
}
