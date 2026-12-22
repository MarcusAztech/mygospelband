import type { MusicaDoTreinoRapido, TeoriaEmGraus } from '@mgb/contratos';
import { grausDoTom, musicaEmGraus } from '../conteudo/graus.js';
import type { Banco } from '../db/cliente.js';
import { musicasDosCultos } from './musicas-dos-cultos.js';

/** Os graus do tom pedido, ou do tom da primeira música com cifra. Nulo se o tom não existe. */
export async function teoriaEmGraus(banco: Banco, usuarioId: string, { tom, ...comecar }: { tom?: string } & MusicaDoTreinoRapido = {}): Promise<TeoriaEmGraus | null> {
  if (tom && !grausDoTom(tom)) return null;
  const musicas = await musicasDosCultos(banco, usuarioId, (m) => (m.letra ? musicaEmGraus(m.titulo, m.tom, m.letra, tom ?? m.tom) : null), comecar);
  return { ...grausDoTom(tom ?? musicas[0]?.tom ?? 'G')!, musicas };
}
